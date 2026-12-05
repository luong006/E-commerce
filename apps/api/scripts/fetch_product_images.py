#!/usr/bin/env python3
"""Fetch real product photos for the demo catalog.

Primary source: Pexels search pages (free-to-use Pexels License, no API key).
Fallback source: Wikimedia Commons (CC0 / public domain / CC BY / CC BY-SA).

The script writes:

- apps/web/public/images/products/*.jpg
- apps/web/public/images/products/manifest.json
- apps/web/public/images/products/credits.json
- apps/web/public/images/products/credits.html
- apps/api/scripts/product_image_manifest.json

Run it from apps/api with the project venv:
    .venv/bin/python scripts/fetch_product_images.py --limit 5
    .venv/bin/python scripts/fetch_product_images.py
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]  # apps/api
WEB_ROOT = ROOT.parent / "web"
OUT_DIR = WEB_ROOT / "public" / "images" / "products"
API_MANIFEST = ROOT / "scripts" / "product_image_manifest.json"
USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
)
ALLOWED_WIKIMEDIA_LICENSES = ("cc0", "public domain", "cc-by", "cc by")

sys.path.insert(0, str(ROOT))
from scripts.seed_demo import CATALOG_DATA  # noqa: E402

# One English search phrase per base catalog item.
QUERIES: dict[str, str] = {
    "Nhẫn Bạc 925 Tái Chế Sài Gòn": "silver ring",
    "Dây Chuyền Mặt Đồng Hồ Cơ Hỏng": "steampunk pendant",
    "Khuyên Tai Thủy Tinh Biển Mài Mòn": "sea glass earrings",
    "Vòng Tay Xích Xe Đạp Mạ Titan": "chain bracelet",
    "Ghim Cài Áo Đồng Thau Thập Niên 90": "vintage brooch",
    "Mặt Dây Chuyền Mảnh Gốm Vỡ Kintsugi": "kintsugi necklace",
    "Lắc Tay Hạt Gỗ Sồi Tái Sinh": "wooden bead bracelet",
    "Nhẫn Thìa Bạc Cổ Khắc Tay": "silver spoon ring",
    "Vòng Cổ Ngọc Trai Vintage Sưu Tầm": "pearl necklace",
    "Set Khuyên & Nhẫn Nhôm Tái Chế Tối Giản": "minimalist jewelry",
    "Hộp Xe Sắt Die-Cast Thập Niên 90": "diecast toy car",
    "Mô Hình Robot Biến Hình Secondhand": "toy robot",
    "Búp Bê Sứ & Nhựa Vinyl Cổ Tuyển Chọn": "vintage doll",
    "Hộp Lego & Gạch Xếp Hình Đã Vệ Sinh": "lego bricks",
    "Mô Hình Nhân Vật Anime Cũ Không Hộp": "anime figure",
    "Con Quay Gỗ & Đồ Chơi Dân Gian Xưa": "wooden spinning top",
    "Tàu Hỏa Mini Chạy Cót Sắt Tây": "tin toy train",
    "Mô Hình Khủng Long Nhựa Đặc Vintage": "dinosaur toy",
    "Bộ Cờ Vua Gỗ Sồi Cũ Đánh Bóng Lại": "wooden chess set",
    "Hộp Capsule Gashapon Nhật Đời Đầu": "capsule toy",
    "Hộp Áo Thun Graphic Band Nhạc 90s": "band t-shirt",
    "Áo Sơ Mi Flannel Kẻ Caro Mỹ Cũ": "flannel shirt",
    "Áo Khoác Gió Track Jacket Retro": "track jacket",
    "Quần Jean Levi's Cũ Tuyển Dáng Suông": "denim jeans",
    "Khăn Lụa Bandana Nhật Bản Vintage": "bandana",
    "Mũ Lưỡi Trai Workwear Thêu Cổ": "embroidered cap",
    "Áo Len Cardigan Dệt Kim Thập Niên 80": "cardigan sweater",
    "Áo Hoodie Streetwear Wash Bạc Tự Nhiên": "faded hoodie",
    "Áo Polo Thể Thao Cổ Điển Tuyển Chọn": "polo shirt",
    "Giày Sneaker Canvas Secondhand Tuyển Chọn": "canvas sneakers",
    "Túi Tote May Ghép Vải Jean Cũ": "denim tote bag",
    "Ví Gập Da Bò Thật Tái Chế Thủ Công": "leather wallet",
    "Túi Đeo Chéo Messenger Bạt Xe Tải Cũ": "messenger bag",
    "Balo Mini Patchwork Denim Xanh Chàm": "denim backpack",
    "Túi Đựng Bình Nước Từ Ống Quần Jean": "water bottle carrier",
    "Bao Da Đựng Thẻ Tái Chế Vụn Da Xưởng": "leather card holder",
    "Túi Bao Tử Vải Dù Quân Đội Cũ": "fanny pack",
    "Dây Đeo Máy Ảnh Bện Da & Dây Thừng Cũ": "camera strap",
    "Túi Clutch Vải Thổ Cẩm Phối Denim Cũ": "woven clutch",
    "Móc Khóa Charm Da Dập Nổi Tái Sinh": "leather keychain",
    "Đồng Hồ Điện Tử Casio Vintage Phục Chế": "casio digital watch",
    "Đồng Hồ Kim Mặt Vuông Dây Da Cũ": "square wristwatch",
    "Kính Râm Gọng Đồi Mồi Thập Niên 90": "tortoiseshell sunglasses",
    "Kính Gọng Kim Loại Mảnh Retro Nhật": "metal eyeglasses",
    "Đồng Hồ Quả Quýt Bỏ Túi Vỏ Đồng Cũ": "pocket watch",
    "Dây Đồng Hồ Da & Vải Canvas Tái Chế": "watch strap",
    "Kẹp Cà Vạt & Khuy Măng Sét Cổ Điển": "cufflinks",
    "Hộp Đựng Kính Da Bò Cũ Lót Nhung": "glasses case",
    "Kính Bảo Hộ Gọng Trong Phong Cách Y2K": "y2k sunglasses",
    "Đồng Hồ Treo Tường Mini Máy Nhật Cũ": "small wall clock",
    "Băng Game Handheld 8-bit/16-bit Cũ": "game boy",
    "Máy Nghe Nhạc MP3 & Walkman Cũ Đã Test": "walkman cassette player",
    "Máy Ảnh Film Point-and-Shoot Cũ Tuyển": "film camera",
    "Máy Tính Bỏ Túi Khoa Học Vintage Nhật": "scientific calculator",
    "Tai Nghe Chụp Tai Foam Cam Thập Niên 90": "over ear headphones",
    "Ống Kính MF Ngàm Cổ & Filter Kính Cũ": "camera lens",
    "Tay Cầm Game Cổng Cổ Sưu Tầm": "retro game controller",
    "Đèn Flash Máy Ảnh Cơ Cổ Đã Kiểm Định": "camera flash",
    "Chuột Bi Lăn & Phím Cơ Cổ Phục Hồi": "trackball mouse",
    "Hộp Linh Kiện & Bút Chạm PDA Retro": "stylus pen",
    "Cốc Gốm Nhật Men Hỏa Biến Tuyển Chọn": "japanese ceramic cup",
    "Lọ Hoa Thủy Tinh Chai Rượu Tái Chế": "glass vase",
    "Đĩa Sứ Vẽ Tay Biên Hòa & Lái Thiêu Xưa": "hand painted ceramic plate",
    "Nến Thơm Đổ Trong Ly Gốm Vỡ Kintsugi": "kintsugi ceramic",
    "Đèn Ngủ Bàn Làm Từ Ống Đồng & Gỗ Cũ": "copper pipe lamp",
    "Tượng Gốm Mini Động Vật Nhật Secondhand": "ceramic animal figurine",
    "Khay Đựng Trang Sức Gỗ Thông Pallet": "wooden jewelry tray",
    "Chuông Gió Vỏ Sò & Mảnh Sứ Tái Chế": "shell wind chime",
    "Chậu Cây Mini Đất Nung Cũ Sơn Phủ": "terracotta pots",
    "Khung Ảnh Gỗ Gụ Cũ Chạm Khắc Nhẹ": "carved picture frame",
    "Băng Cassette Nhạc Pop/Rock Thập Niên 90": "cassette tape",
    "Đĩa CD Nhạc Trịnh & Ballad Quốc Tế Cũ": "cd album",
    "Sách Văn Học Bìa Cũ In Trước Năm 2005": "vintage book",
    "Truyện Tranh Manga Cũ Bản In Đời Đầu": "manga comic book",
    "Bộ Bưu Thiếp & Tem Thư Thế Giới Cổ": "vintage postcards",
    "Tạp Chí Thời Trang & Kiến Trúc Vintage": "fashion magazine",
    "Đĩa Than Vinyl 7-Inch Chọn Lọc": "vinyl record",
    "Băng Đĩa VCD/DVD Phim Kinh Điển Cũ": "dvd stack",
    "Sổ Tay Giấy Dó Tái Chế Đóng Chỉ Thủ Công": "handmade notebook",
    "Poster & Vé Xem Phim Giấy Cũ Ép Plastic": "vintage movie poster",
    "Vòng Cổ Chó Mèo Vải Denim Tái Chế": "denim dog collar",
    "Đồ Chơi Dây Thừng Bện Vải Cotton Thừa": "rope dog toy",
    "Chuột Nhồi Bông Vải Nỉ Tái Chế Cho Mèo": "cat toy mouse",
    "Bát Ăn Gốm Sứ Cũ Dành Riêng Cho Thú Cưng": "ceramic pet bowl",
    "Áo Yếm Bandana Cho Cún Từ Sơ Mi Cũ": "dog bandana",
    "Thảm Nằm Chắp Vá Vải Len Dạ Tái Sinh": "pet blanket",
    "Dây Dắt Chó Bện Dây Leo Núi Đã Kiểm Lực": "rope dog leash",
    "Túi Nhặt Phân Vải Dù Tái Chế Kèm Móc": "dog poop bag",
    "Nhà Lều Mini Vải Bạt Cũ Cho Mèo Con": "cat tent bed",
    "Bóng Len Nỉ Tự Nhiên Tái Chế Khử Khuẩn": "felt cat toy",
    "Hộp Đá Thạch Anh Vụn & Gỗ Trầm Tái Chế": "quartz crystal",
    "Bùa Bình An Gấm Thêu & Đồng Xu Cổ": "evil eye amulet",
    "Quả Cầu Thủy Tinh Tái Chế Chạm Khắc Nhẹ": "glass sphere ornament",
    "Tượng Tỳ Hưu & Linh Vật Đồng Đúc Lại": "pixiu statue",
    "Chuỗi Hạt Đá Tự Nhiên Cũ Thanh Tẩy Năng Lượng": "gemstone beads",
    "Hộp Thiếc Đựng Kỷ Vật Họa Tiết Sài Gòn Xưa": "vintage tin box",
    "Lư Xông Trầm Gốm Cũ Đánh Bóng Thủ Công": "ceramic incense burner",
    "Thẻ Bài Gỗ Khắc Chúc May Mắn Tái Sinh": "wooden tag",
    "Chuông Đồng Mini Phong Thủy Đã Vệ Sinh": "small brass bell",
    "Hộp Quà Ký Ức Tổng Hợp 3 Món Tái Chế": "vintage gift box",
}

STOPWORDS = {
    "vintage", "old", "mini", "set", "used", "secondhand", "retro", "the", "and",
    "with", "for", "from", "style", "point", "shoot", "handmade", "small", "free",
    "stock", "photo", "image", "photos", "images",
}


def slugify(value: str) -> str:
    value = value.lower()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")[:90]


def significant_tokens(query: str) -> list[str]:
    return [
        token for token in re.findall(r"[a-z0-9]+", query.lower())
        if len(token) > 2 and token not in STOPWORDS
    ]


def score_text(text: str, tokens: list[str]) -> int:
    haystack = text.lower()
    return sum(1 for token in tokens if token in haystack)


def fetch_bytes(url: str, retries: int = 4) -> bytes:
    """Fetch through curl so TLS/HTTP fingerprints match a normal browser.

    Pexels and Wikimedia both reject Python-urllib's fingerprint on this
    network, while curl with browser headers is accepted.
    """
    import tempfile

    last_error: Exception | None = None
    for attempt in range(retries):
        handle, temp_name = tempfile.mkstemp(prefix="h2h-fetch-", suffix=".bin")
        os.close(handle)
        try:
            result = subprocess.run(
                [
                    "curl", "-sS", "-L", "--compressed", "--max-time", "60",
                    "-H", f"User-Agent: {USER_AGENT}",
                    "-H", "Accept: text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
                    "-H", "Accept-Language: en-US,en;q=0.9",
                    "-o", temp_name,
                    "-w", "%{http_code}",
                    url,
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            status = result.stdout.strip()
            if status == "200":
                return Path(temp_name).read_bytes()
            last_error = RuntimeError(f"HTTP {status}: {result.stderr.strip()[:160]}")
        except Exception as exc:  # noqa: BLE001
            last_error = exc
        finally:
            Path(temp_name).unlink(missing_ok=True)
        time.sleep((3, 6, 12, 20)[attempt])
    raise last_error  # type: ignore[misc]


def fetch_text(url: str, retries: int = 4) -> str:
    return fetch_bytes(url, retries=retries).decode("utf-8", errors="ignore")


def clean_html(value: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", value or "")).strip()


def pexels_candidates(query: str, wanted: int) -> list[dict]:
    search_url = "https://www.pexels.com/search/" + urllib.parse.quote(query) + "/"
    try:
        page = fetch_text(search_url)
    except Exception as exc:  # noqa: BLE001
        print(f"    pexels error: {exc}")
        return []

    photos: list[dict] = []
    next_data = re.search(
        r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S
    )
    if next_data:
        try:
            payload = json.loads(next_data.group(1))
            photos = (
                payload.get("props", {})
                .get("pageProps", {})
                .get("initialData", {})
                .get("data", [])
            )
        except json.JSONDecodeError:
            photos = []

    if not photos:
        # Older/SSR variant of the page exposes a schema.org ItemList.
        for block in re.findall(
            r'<script type="application/ld\+json"[^>]*>(.*?)</script>', page, re.S
        ):
            try:
                parsed = json.loads(block)
            except json.JSONDecodeError:
                continue
            entity = parsed.get("mainEntity") if isinstance(parsed, dict) else None
            if isinstance(entity, dict) and entity.get("itemListElement"):
                for entry in entity["itemListElement"]:
                    item = entry.get("item") or {}
                    photos.append({"type": "photo", "attributes": {
                        "id": item.get("url", "").rstrip("/").split("-")[-1],
                        "title": item.get("name"),
                        "description": item.get("description"),
                        "alt": item.get("caption"),
                        "width": (item.get("width") or {}).get("value"),
                        "height": (item.get("height") or {}).get("value"),
                        "image": {"large": item.get("contentUrl")},
                        "user": {"first_name": item.get("copyrightNotice") or "Pexels"},
                        "tags": [],
                    }})
                break

    if not photos:
        print("    pexels layout changed: no photo list")
        return []

    tokens = significant_tokens(query)
    ranked: list[tuple[float, dict]] = []
    for position, photo in enumerate(photos):
        if photo.get("type") not in (None, "photo"):
            continue
        attrs = photo.get("attributes") or {}
        image = attrs.get("image") or {}
        image_url = image.get("large") or image.get("medium")
        if not image_url:
            continue
        width = int(attrs.get("width") or 0)
        height = int(attrs.get("height") or 0)
        if width < 800 or height < 600:
            continue
        if not (0.5 <= width / max(height, 1) <= 2.2):
            continue
        tags = " ".join(
            str(tag.get("name") or "") for tag in (attrs.get("tags") or [])
            if isinstance(tag, dict)
        )
        text = " ".join([
            str(attrs.get("title") or ""),
            str(attrs.get("description") or ""),
            str(attrs.get("alt") or ""),
            tags,
        ])
        score = score_text(text, tokens)
        if tokens and score == 0:
            continue
        # Exact phrase in title/description is a strong product-match signal.
        if query.lower() in text.lower():
            score += 3
        user = attrs.get("user") or {}
        creator = " ".join(
            part for part in (user.get("first_name"), user.get("last_name")) if part
        ).strip() or "Pexels contributor"
        ranked.append((score * 10 - position * 0.12 + min(width, 2400) / 20000, {
            "provider": "pexels",
            "title": attrs.get("title") or query,
            "creator": creator,
            "license": "Pexels License",
            "license_url": "https://www.pexels.com/license/",
            "landing_url": f"https://www.pexels.com/photo/{attrs.get('slug') or ''}-{attrs.get('id') or ''}/",
            "image_url": image_url,
            "width": width,
            "height": height,
        }))
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [item for _score, item in ranked[:wanted]]


def wikimedia_candidates(query: str, wanted: int) -> list[dict]:
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap",
        "gsrnamespace": 6,
        "gsrlimit": 30,
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": 900,
        "format": "json",
    }
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    try:
        payload = json.loads(fetch_text(url))
    except Exception as exc:  # noqa: BLE001
        print(f"    wikimedia error: {exc}")
        return []

    tokens = significant_tokens(query)
    ranked: list[tuple[float, dict]] = []
    pages = list(payload.get("query", {}).get("pages", {}).values())
    for position, page in enumerate(pages):
        info = (page.get("imageinfo") or [{}])[0]
        width = info.get("width") or 0
        height = info.get("height") or 0
        if info.get("mime") not in {"image/jpeg", "image/png"}:
            continue
        if width < 700 or height < 500:
            continue
        if not (0.55 <= width / max(height, 1) <= 2.1):
            continue
        metadata = info.get("extmetadata") or {}
        license_code = (metadata.get("License", {}).get("value") or "").lower()
        license_short = (metadata.get("LicenseShortName", {}).get("value") or "").strip()
        if not any(code in license_code for code in ALLOWED_WIKIMEDIA_LICENSES):
            continue
        title = page.get("title", "").removeprefix("File:")
        score = score_text(title, tokens)
        ranked.append((score * 10 - position * 0.15 + min(width, 2000) / 10000, {
            "provider": "wikimedia",
            "title": title,
            "creator": clean_html(metadata.get("Artist", {}).get("value") or "Unknown"),
            "license": license_short or license_code.upper(),
            "license_url": metadata.get("LicenseUrl", {}).get("value") or "",
            "landing_url": info.get("descriptionurl") or "",
            "image_url": info.get("thumburl") or info.get("url"),
            "width": width,
            "height": height,
        }))
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [item for _score, item in ranked[:wanted]]


def download_and_crop(image_url: str, destination: Path) -> None:
    temp = destination.with_suffix(".download")
    temp.write_bytes(fetch_bytes(image_url, retries=3))
    subprocess.run(
        [
            "convert", str(temp),
            "-auto-orient",
            "-resize", "900x675^",
            "-gravity", "center",
            "-extent", "900x675",
            "-strip",
            "-quality", "78",
            str(destination),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    temp.unlink(missing_ok=True)


def write_credit_pages(credits: list[dict]) -> None:
    (OUT_DIR / "credits.json").write_text(json.dumps({
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "note": (
            "Real product photos. Primary source: Pexels (Pexels License, free to use). "
            "Fallback: Wikimedia Commons, filtered to CC0, public domain, CC BY or CC BY-SA."
        ),
        "items": credits,
    }, ensure_ascii=False, indent=2))

    rows = "\n".join(
        f"<tr><td>{html.escape(entry['item'])}</td><td>{html.escape(entry['title'])}</td>"
        f"<td>{html.escape(entry['creator'])}</td><td>{html.escape(entry['license'])}</td>"
        f"<td><a href=\"{html.escape(entry['landing_url'])}\">nguồn</a></td></tr>"
        for entry in credits
    )
    (OUT_DIR / "credits.html").write_text(f"""<!doctype html>
<html lang="vi"><meta charset="utf-8"><title>Nguồn ảnh sản phẩm H²H</title>
<style>body{{font-family:system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;color:#2D3142}}table{{border-collapse:collapse;width:100%;font-size:14px}}td,th{{border-bottom:1px solid #ddd;padding:8px;text-align:left}}a{{color:#BF4520}}</style>
<h1>Nguồn ảnh sản phẩm H²H</h1>
<p>Ảnh thật lấy từ Pexels (giấy phép Pexels, miễn phí sử dụng) và Wikimedia Commons (CC0, public domain, CC BY hoặc CC BY-SA). Mỗi ảnh được ghi nguồn và tác giả bên dưới.</p>
<table><thead><tr><th>Sản phẩm</th><th>Tên ảnh</th><th>Tác giả</th><th>Giấy phép</th><th>Nguồn</th></tr></thead><tbody>
{rows}
</tbody></table></html>""")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0, help="Only process the first N items")
    parser.add_argument("--force", action="store_true", help="Re-download existing images")
    parser.add_argument("--delay", type=float, default=2.0, help="Seconds between searches")
    parser.add_argument("--title", default="", help="Only process titles containing this text")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    items: list[tuple[str, str, str]] = []
    for category in CATALOG_DATA:
        for item_slug, title in category["items"]:  # type: ignore[assignment]
            items.append((str(category["slug"]), str(title), str(item_slug)))
    if args.title:
        needle = args.title.lower()
        items = [item for item in items if needle in item[1].lower()]
    if args.limit:
        items = items[: args.limit]

    manifest: dict[str, list[str]] = {}
    manifest_path = OUT_DIR / "manifest.json"
    if manifest_path.exists():
        try:
            manifest = json.loads(manifest_path.read_text())
        except ValueError:
            manifest = {}

    credits_by_file: dict[str, dict] = {}
    credits_path = OUT_DIR / "credits.json"
    if credits_path.exists():
        try:
            for entry in json.loads(credits_path.read_text()).get("items", []):
                if entry.get("file"):
                    credits_by_file[str(entry["file"])] = entry
        except ValueError:
            credits_by_file = {}

    used_urls: set[str] = {
        str(entry["image_url"]) for entry in credits_by_file.values() if entry.get("image_url")
    }
    failures: list[str] = []

    for index, (category_slug, title, item_slug) in enumerate(items, start=1):
        query = QUERIES.get(title)
        if not query:
            print(f"[{index}/{len(items)}] SKIP no query: {title}")
            failures.append(title)
            continue

        base_slug = slugify(item_slug)
        existing = sorted(OUT_DIR.glob(f"{base_slug}-*.jpg"))
        if len(existing) >= 3 and not args.force:
            manifest[title] = [f"/images/products/{path.name}" for path in existing[:3]]
            print(f"[{index}/{len(items)}] cached: {title}", flush=True)
            continue

        print(f"[{index}/{len(items)}] {title} -> {query}", flush=True)
        candidates = pexels_candidates(query, 15)
        if len(candidates) < 3:
            candidates.extend(wikimedia_candidates(query, 15 - len(candidates)))

        picked: list[dict] = []
        for candidate in candidates:
            image_url = candidate.get("image_url")
            if not image_url or image_url in used_urls:
                continue
            used_urls.add(image_url)
            picked.append(candidate)
            if len(picked) == 3:
                break

        if len(picked) < 3:
            print(f"    only {len(picked)} usable candidates", flush=True)
            failures.append(title)

        jobs: list[tuple[dict, Path]] = []
        for position, candidate in enumerate(picked, start=1):
            destination = OUT_DIR / f"{base_slug}-{position}.jpg"
            if args.force or not destination.exists():
                jobs.append((candidate, destination))

        def _download(job: tuple[dict, Path]) -> tuple[dict, Path, Exception | None]:
            candidate, destination = job
            try:
                download_and_crop(candidate["image_url"], destination)
                return candidate, destination, None
            except Exception as exc:  # noqa: BLE001
                return candidate, destination, exc

        if jobs:
            with ThreadPoolExecutor(max_workers=3) as pool:
                for candidate, destination, error in pool.map(_download, jobs):
                    if error is not None:
                        print(f"    download failed: {error}")
                        destination.unlink(missing_ok=True)

        urls: list[str] = []
        for position, candidate in enumerate(picked, start=1):
            destination = OUT_DIR / f"{base_slug}-{position}.jpg"
            if not destination.exists():
                continue
            urls.append(f"/images/products/{destination.name}")
            credits_by_file[destination.name] = {
                "item": title,
                "query": query,
                "file": destination.name,
                "provider": candidate["provider"],
                "title": candidate["title"],
                "creator": candidate["creator"],
                "license": candidate["license"],
                "license_url": candidate["license_url"],
                "landing_url": candidate["landing_url"],
                "image_url": candidate["image_url"],
            }
        if urls:
            manifest[title] = urls
        time.sleep(args.delay)

    credits = list(credits_by_file.values())
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    (API_MANIFEST).write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    write_credit_pages(credits)

    print(f"\nDone: {len(manifest)} items, {len(credits)} images, {len(failures)} incomplete.")
    if failures:
        print("Incomplete items:")
        for title in failures:
            print("  -", title)


if __name__ == "__main__":
    main()
