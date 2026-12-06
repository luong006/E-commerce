from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))

from sqlalchemy import func, select
from sqlalchemy.orm import Session

import app.db.models  # noqa: F401
from app.db.models.auction import AuctionListing, AuctionSession, Bid, ListingImage
from app.db.models.blindbox import (
    BlindboxProduct,
    BlindboxSku,
    Brand,
    Category,
    ShopInventory,
)
from app.db.models.identity import Role, SellerProfile, User, UserRole
from app.db.models.marketplace import (
    AuctionRoom,
    AuctionRoomLot,
    RecommerceOrder,
    RecommerceOrderItem,
    RecommerceProduct,
    RecommerceProductImage,
    RecommerceReview,
)
from app.db.models.storefront import (
    JournalComment,
    JournalPost,
    JournalPostLike,
    JournalSubscription,
)
from app.db.session import get_engine
from app.identity.auth import hash_password


LEGACY_CATEGORY_SLUGS = (
    "toys-art",
    "fashion-accessories",
    "anime-characters",
    "gaming-tech",
    "home-decor",
    "pets",
    "food-drinks",
    "nature-animals",
    "travel-culture",
    "souvenir-luck",
)

# 10 pre-loved & upcycled categories, each with 10 distinct blindbox products (100 total).
CATALOG_DATA: list[dict[str, object]] = [
    {
        "slug": "trang-suc-tai-che",
        "name": "Trang sức cũ & Tái chế",
        "series_name": "Kim Loại Tái Sinh",
        "sanitization": "Làm sạch bể siêu âm, đánh bóng cơ học & khử khuẩn UV-C 99.9%",
        "source_origin": "Trang sức bạc cũ, mảnh đồng hồ hỏng và thủy tinh biển thu gom tại xưởng thủ công Sài Gòn",
        "upcycled_ratio": "92% kim loại & đá cũ tái chế",
        "base_price": 179000,
        "items": [
            ("nhan-bac-925-tai-che-sai-gon", "Nhẫn Bạc 925 Tái Chế Sài Gòn"),
            ("day-chuyen-mat-dong-ho-co", "Dây Chuyền Mặt Đồng Hồ Cơ Hỏng"),
            ("khuyen-tai-thuy-tinh-bien", "Khuyên Tai Thủy Tinh Biển Mài Mòn"),
            ("vong-tay-xich-xe-dap", "Vòng Tay Xích Xe Đạp Mạ Titan"),
            ("ghim-cai-dong-thau-90s", "Ghim Cài Áo Đồng Thau Thập Niên 90"),
            ("mat-day-gom-kintsugi", "Mặt Dây Chuyền Mảnh Gốm Vỡ Kintsugi"),
            ("lac-tay-hat-go-soi", "Lắc Tay Hạt Gỗ Sồi Tái Sinh"),
            ("nhan-thia-bac-khac-tay", "Nhẫn Thìa Bạc Cổ Khắc Tay"),
            ("vong-co-ngoc-trai-vintage", "Vòng Cổ Ngọc Trai Vintage Sưu Tầm"),
            ("set-khuyen-nhan-nhom-tai-che", "Set Khuyên & Nhẫn Nhôm Tái Chế Tối Giản"),
        ],
    },
    {
        "slug": "do-choi-retro",
        "name": "Đồ chơi cũ & Mô hình Retro",
        "series_name": "Ký Ức Tuổi Thơ 90s",
        "sanitization": "Rửa dung dịch trung tính an toàn, sấy khô & khử khuẩn UV-C từng chi tiết",
        "source_origin": "Đồ chơi sắt die-cast, figure và gạch xếp hình secondhand từ cộng đồng sưu tầm Nhật - Việt",
        "upcycled_ratio": "95% đồ chơi & mô hình tuyển chọn lại",
        "base_price": 159000,
        "items": [
            ("xe-sat-diecast-90s", "Hộp Xe Sắt Die-Cast Thập Niên 90"),
            ("robot-bien-hinh-2hand", "Mô Hình Robot Biến Hình Secondhand"),
            ("bup-be-vinyl-co", "Búp Bê Sứ & Nhựa Vinyl Cổ Tuyển Chọn"),
            ("gach-xep-hinh-tai-sinh", "Hộp Lego & Gạch Xếp Hình Đã Vệ Sinh"),
            ("mo-hinh-anime-2hand", "Mô Hình Nhân Vật Anime Cũ Không Hộp"),
            ("con-quay-go-dan-gian", "Con Quay Gỗ & Đồ Chơi Dân Gian Xưa"),
            ("tau-hoa-mini-chay-cot", "Tàu Hỏa Mini Chạy Cót Sắt Tây"),
            ("mo-hinh-khung-long-vintage", "Mô Hình Khủng Long Nhựa Đặc Vintage"),
            ("co-vua-go-soi-cu", "Bộ Cờ Vua Gỗ Sồi Cũ Đánh Bóng Lại"),
            ("capsule-gashapon-nhat-cu", "Hộp Capsule Gashapon Nhật Đời Đầu"),
        ],
    },
    {
        "slug": "thoi-trang-vintage",
        "name": "Thời trang Vintage & Streetwear 2Hand",
        "series_name": "Tủ Đồ 2Hand Tuyển Chọn",
        "sanitization": "Giặt enzyme sinh học, hấp hơi nước 120°C & khử mùi ozone khép kín",
        "source_origin": "Áo thun band nhạc, flannel và streetwear secondhand kiểm định từng đường may",
        "upcycled_ratio": "100% trang phục 2Hand tuyển chọn",
        "base_price": 199000,
        "items": [
            ("ao-thun-band-nhac-90s", "Hộp Áo Thun Graphic Band Nhạc 90s"),
            ("so-mi-flannel-caro-2hand", "Áo Sơ Mi Flannel Kẻ Caro Mỹ Cũ"),
            ("ao-khoac-gio-track-retro", "Áo Khoác Gió Track Jacket Retro"),
            ("quan-jean-dang-suong-2hand", "Quần Jean Levi's Cũ Tuyển Dáng Suông"),
            ("khan-lua-bandana-nhat", "Khăn Lụa Bandana Nhật Bản Vintage"),
            ("mu-luoi-trai-workwear-cu", "Mũ Lưỡi Trai Workwear Thêu Cổ"),
            ("ao-len-cardigan-80s", "Áo Len Cardigan Dệt Kim Thập Niên 80"),
            ("hoodie-streetwear-wash-2hand", "Áo Hoodie Streetwear Wash Bạc Tự Nhiên"),
            ("ao-polo-the-thao-vintage", "Áo Polo Thể Thao Cổ Điển Tuyển Chọn"),
            ("giay-sneaker-vai-canvas-2hand", "Giày Sneaker Canvas Secondhand Tuyển Chọn"),
        ],
    },
    {
        "slug": "tui-denim-da-tai-che",
        "name": "Túi & Phụ kiện Denim / Da tái chế",
        "series_name": "Denim & Da Tái Sinh",
        "sanitization": "Giặt tẩy hữu cơ, dưỡng sáp ong tự nhiên & khử khuẩn UV-C nội thất túi",
        "source_origin": "Quần jean thải loại, bạt xe tải cũ và vụn da thuộc tái thiết kế thủ công",
        "upcycled_ratio": "90% denim, bạt & da vụn tái chế",
        "base_price": 219000,
        "items": [
            ("tui-tote-ghep-denim", "Túi Tote May Ghép Vải Jean Cũ"),
            ("vi-gap-da-bo-tai-che", "Ví Gập Da Bò Thật Tái Chế Thủ Công"),
            ("tui-deo-cheo-bat-tai-che", "Túi Đeo Chéo Messenger Bạt Xe Tải Cũ"),
            ("balo-mini-patchwork-denim", "Balo Mini Patchwork Denim Xanh Chàm"),
            ("tui-binh-nuoc-ong-jean", "Túi Đựng Bình Nước Từ Ống Quần Jean"),
            ("bao-da-dung-the-tai-che", "Bao Da Đựng Thẻ Tái Chế Vụn Da Xưởng"),
            ("tui-bao-tu-vai-du-cu", "Túi Bao Tử Vải Dù Quân Đội Cũ"),
            ("day-may-anh-da-tai-che", "Dây Đeo Máy Ảnh Bện Da & Dây Thừng Cũ"),
            ("tui-clutch-tho-cam-denim", "Túi Clutch Vải Thổ Cẩm Phối Denim Cũ"),
            ("moc-khoa-charm-da-tai-sinh", "Móc Khóa Charm Da Dập Nổi Tái Sinh"),
        ],
    },
    {
        "slug": "dong-ho-kinh-mat",
        "name": "Đồng hồ, Kính mắt & Phụ kiện cổ",
        "series_name": "Thời Gian Cổ Điển",
        "sanitization": "Vệ sinh vỏ thép bằng sóng siêu âm, thay pin/gioăng mới & khử khuẩn UV-C",
        "source_origin": "Đồng hồ quartz/cơ cổ và gọng kính vintage thu mua có kiểm định vận hành",
        "upcycled_ratio": "88% linh kiện nguyên bản phục chế",
        "base_price": 249000,
        "items": [
            ("dong-ho-casio-vintage", "Đồng Hồ Điện Tử Casio Vintage Phục Chế"),
            ("dong-ho-kim-mat-vuong", "Đồng Hồ Kim Mặt Vuông Dây Da Cũ"),
            ("kinh-ram-gong-doi-moi-90s", "Kính Râm Gọng Đồi Mồi Thập Niên 90"),
            ("kinh-gong-kim-loai-nhat", "Kính Gọng Kim Loại Mảnh Retro Nhật"),
            ("dong-ho-qua-quyt-vo-dong", "Đồng Hồ Quả Quýt Bỏ Túi Vỏ Đồng Cũ"),
            ("day-dong-ho-canvas-tai-che", "Dây Đồng Hồ Da & Vải Canvas Tái Chế"),
            ("kep-ca-vat-mang-set-co", "Kẹp Cà Vạt & Khuy Măng Sét Cổ Điển"),
            ("hop-dung-kinh-da-vintage", "Hộp Đựng Kính Da Bò Cũ Lót Nhung"),
            ("kinh-gong-trong-y2k-2hand", "Kính Bảo Hộ Gọng Trong Phong Cách Y2K"),
            ("dong-ho-mini-may-nhat-cu", "Đồng Hồ Treo Tường Mini Máy Nhật Cũ"),
        ],
    },
    {
        "slug": "cong-nghe-retro",
        "name": "Công nghệ & Máy game Retro cũ",
        "series_name": "Mạch Điện Thập Niên 90",
        "sanitization": "Tháo vệ sinh bo mạch bằng cồn IPA, thay đệm cao su & khử khuẩn vỏ nhựa UV-C",
        "source_origin": "Băng game, máy nghe nhạc và phụ kiện công nghệ retro đã qua kiểm tra mạch",
        "upcycled_ratio": "85% thiết bị & linh kiện phục hồi",
        "base_price": 239000,
        "items": [
            ("bang-game-handheld-retro", "Băng Game Handheld 8-bit/16-bit Cũ"),
            ("may-nghe-nhac-retro-test", "Máy Nghe Nhạc MP3 & Walkman Cũ Đã Test"),
            ("may-anh-film-pns-cu", "Máy Ảnh Film Point-and-Shoot Cũ Tuyển"),
            ("may-tinh-bo-tui-vintage", "Máy Tính Bỏ Túi Khoa Học Vintage Nhật"),
            ("tai-nghe-retro-foam-cam", "Tai Nghe Chụp Tai Foam Cam Thập Niên 90"),
            ("ong-kinh-mf-ngam-co", "Ống Kính MF Ngàm Cổ & Filter Kính Cũ"),
            ("tay-cam-game-retro-cu", "Tay Cầm Game Cổng Cổ Sưu Tầm"),
            ("den-flash-co-vintage", "Đèn Flash Máy Ảnh Cơ Cổ Đã Kiểm Định"),
            ("phim-chuot-retro-phuc-hoi", "Chuột Bi Lăn & Phím Cơ Cổ Phục Hồi"),
            ("hop-phu-kien-pda-retro", "Hộp Linh Kiện & Bút Chạm PDA Retro"),
        ],
    },
    {
        "slug": "gom-su-decor",
        "name": "Gốm sứ & Decor tái chế",
        "series_name": "Gốm Cũ & Không Gian Xanh",
        "sanitization": "Ngâm rửa dung dịch khoáng an toàn, tiệt trùng nhiệt & phủ bảo vệ bề mặt",
        "source_origin": "Gốm Nhật secondhand, gốm Biên Hòa xưa và chai thủy tinh tái chế thủ công",
        "upcycled_ratio": "94% gốm cũ & thủy tinh tái sinh",
        "base_price": 169000,
        "items": [
            ("coc-gom-nhat-men-hoa-bien", "Cốc Gốm Nhật Men Hỏa Biến Tuyển Chọn"),
            ("lo-hoa-chai-thuy-tinh-tai-che", "Lọ Hoa Thủy Tinh Chai Rượu Tái Chế"),
            ("dia-su-bien-hoa-xua", "Đĩa Sứ Vẽ Tay Biên Hòa & Lái Thiêu Xưa"),
            ("nen-thom-ly-gom-tai-sinh", "Nến Thơm Đổ Trong Ly Gốm Vỡ Kintsugi"),
            ("den-ngu-ong-dong-go-cu", "Đèn Ngủ Bàn Làm Từ Ống Đồng & Gỗ Cũ"),
            ("tuong-gom-mini-nhat-cu", "Tượng Gốm Mini Động Vật Nhật Secondhand"),
            ("khay-go-thong-pallet", "Khay Đựng Trang Sức Gỗ Thông Pallet"),
            ("chuong-gio-manh-su-tai-che", "Chuông Gió Vỏ Sò & Mảnh Sứ Tái Chế"),
            ("chau-cay-dat-nung-tai-che", "Chậu Cây Mini Đất Nung Cũ Sơn Phủ"),
            ("khung-anh-go-cu-vintage", "Khung Ảnh Gỗ Gụ Cũ Chạm Khắc Nhẹ"),
        ],
    },
    {
        "slug": "sach-bang-dia-cu",
        "name": "Sách cũ, Cassette & Văn hóa phẩm",
        "series_name": "Lưu Trữ Thanh Âm & Chữ Nghĩa",
        "sanitization": "Hút ẩm chuyên dụng, lau đầu từ/mặt đĩa & xử lý chống nấm mốc bằng UV-C",
        "source_origin": "Sách cũ trước 2005, băng cassette và đĩa nhạc tuyển từ các tiệm sách lâu đời",
        "upcycled_ratio": "96% ấn phẩm & băng đĩa lưu trữ lại",
        "base_price": 139000,
        "items": [
            ("bang-cassette-nhac-90s", "Băng Cassette Nhạc Pop/Rock Thập Niên 90"),
            ("dia-cd-nhac-trinh-cu", "Đĩa CD Nhạc Trịnh & Ballad Quốc Tế Cũ"),
            ("sach-van-hoc-cu-suu-tam", "Sách Văn Học Bìa Cũ In Trước Năm 2005"),
            ("truyen-tranh-manga-doi-dau", "Truyện Tranh Manga Cũ Bản In Đời Đầu"),
            ("buu-thiep-tem-thu-co", "Bộ Bưu Thiếp & Tem Thư Thế Giới Cổ"),
            ("tap-chi-kien-truc-vintage", "Tạp Chí Thời Trang & Kiến Trúc Vintage"),
            ("dia-than-vinyl-7inch-cu", "Đĩa Than Vinyl 7-Inch Chọn Lọc"),
            ("dia-phim-kinh-dien-cu", "Băng Đĩa VCD/DVD Phim Kinh Điển Cũ"),
            ("so-tay-giay-tai-che", "Sổ Tay Giấy Dó Tái Chế Đóng Chỉ Thủ Công"),
            ("poster-ve-phim-vintage", "Poster & Vé Xem Phim Giấy Cũ Ép Plastic"),
        ],
    },
    {
        "slug": "phu-kien-thu-cung-xanh",
        "name": "Phụ kiện Thú cưng tái chế xanh",
        "series_name": "Boss Xanh Bền Vững",
        "sanitization": "Giặt nước sôi sinh học không hóa chất tạo mùi, sấy diệt khuẩn an toàn cho thú cưng",
        "source_origin": "Vải denim thừa, cotton xưởng may và dây leo núi hết hạn leo được kiểm lực lại",
        "upcycled_ratio": "95% vải vụn & phụ liệu tái chế an toàn",
        "base_price": 129000,
        "items": [
            ("vong-co-thu-cung-denim", "Vòng Cổ Chó Mèo Vải Denim Tái Chế"),
            ("do-choi-day-thung-cotton", "Đồ Chơi Dây Thừng Bện Vải Cotton Thừa"),
            ("chuot-vai-ni-cho-meo", "Chuột Nhồi Bông Vải Nỉ Tái Chế Cho Mèo"),
            ("bat-an-gom-tai-che-pet", "Bát Ăn Gốm Sứ Cũ Dành Riêng Cho Thú Cưng"),
            ("ao-yem-bandana-so-mi-cu", "Áo Yếm Bandana Cho Cún Từ Sơ Mi Cũ"),
            ("tham-nam-chap-va-len-da", "Thảm Nằm Chắp Vá Vải Len Dạ Tái Sinh"),
            ("day-dat-cho-day-leo-nui", "Dây Dắt Chó Bện Dây Leo Núi Đã Kiểm Lực"),
            ("tui-phu-kien-dat-cho-xanh", "Túi Nhặt Phân Vải Dù Tái Chế Kèm Móc"),
            ("nha-leu-vai-bat-cho-meo", "Nhà Lều Mini Vải Bạt Cũ Cho Mèo Con"),
            ("bong-len-ni-thu-cung", "Bóng Len Nỉ Tự Nhiên Tái Chế Khử Khuẩn"),
        ],
    },
    {
        "slug": "ky-vat-qua-tai-sinh",
        "name": "Hộp Kỷ vật, Phong thủy & Quà tái sinh",
        "series_name": "Kỷ Vật & Năng Lượng Tái Sinh",
        "sanitization": "Làm sạch bằng nước muối khoáng/hơi ấm, đánh bóng sáp tự nhiên & khử khuẩn UV-C",
        "source_origin": "Vật phẩm phong thủy thanh tẩy lại, đồng xu cổ và hộp kỷ niệm sưu tầm",
        "upcycled_ratio": "90% vật phẩm sưu tầm & chất liệu tái sinh",
        "base_price": 189000,
        "items": [
            ("da-thach-anh-go-tram-tai-che", "Hộp Đá Thạch Anh Vụn & Gỗ Trầm Tái Chế"),
            ("bua-binh-an-dong-xu-co", "Bùa Bình An Gấm Thêu & Đồng Xu Cổ"),
            ("qua-cau-thuy-tinh-tai-che", "Quả Cầu Thủy Tinh Tái Chế Chạm Khắc Nhẹ"),
            ("linh-vat-dong-duc-lai", "Tượng Tỳ Hưu & Linh Vật Đồng Đúc Lại"),
            ("chuoi-hat-da-thanh-tay", "Chuỗi Hạt Đá Tự Nhiên Cũ Thanh Tẩy Năng Lượng"),
            ("hop-thiec-ky-vat-sai-gon", "Hộp Thiếc Đựng Kỷ Vật Họa Tiết Sài Gòn Xưa"),
            ("lu-xong-tram-gom-cu", "Lư Xông Trầm Gốm Cũ Đánh Bóng Thủ Công"),
            ("the-bai-go-may-man-tai-sinh", "Thẻ Bài Gỗ Khắc Chúc May Mắn Tái Sinh"),
            ("chuong-dong-mini-phong-thuy", "Chuông Đồng Mini Phong Thủy Đã Vệ Sinh"),
            ("hop-qua-ky-uc-3-mon-tai-che", "Hộp Quà Ký Ức Tổng Hợp 3 Món Tái Chế"),
        ],
    },
]


# Curated Blindbox 2Hand themes. Instead of one product with four condition
# grades, every box discloses odds across *different pre-loved product groups*
# (the model used by the Hype2Hand reference prototype). The 200 catalog items
# stay in the shopping pool; these five boxes are the Blindbox storefront.
BLINDBOX_BOXES: list[dict[str, object]] = [
    {
        "slug": "h2h-curated-streetwear-vintage",
        "title": "Streetwear & Vintage",
        "category_slug": "thoi-trang-vintage",
        "series_name": "Tủ Đồ 2Hand Tuyển Chọn",
        "price_minor": 299000,
        "value_range_minor": (450000, 900000),
        "stock": 14,
        "options": ["Form M–L", "Form L–XL"],
        "gallery_titles": [
            "Áo Khoác Gió Track Jacket Retro",
            "Áo Hoodie Streetwear Wash Bạc Tự Nhiên",
        ],
        "contents": [
            (40, "Áo khoác gió / Bomber Vintage · Cond ≥ 8.5"),
            (30, "Hoodie / Sweatshirt thương hiệu"),
            (20, "Sơ mi Flannel / Denim dày"),
            (10, "Jacket Limited · Cond 9.5"),
        ],
    },
    {
        "slug": "h2h-curated-cong-nghe-retro",
        "title": "Công nghệ Retro",
        "category_slug": "cong-nghe-retro",
        "series_name": "Mạch Điện Thập Niên 90",
        "price_minor": 399000,
        "value_range_minor": (480000, 950000),
        "stock": 8,
        "options": [],
        "gallery_titles": ["Máy Ảnh Film Point-and-Shoot Cũ Tuyển"],
        "contents": [
            (45, "Máy ảnh film 35mm"),
            (30, "Máy nghe nhạc MP3 bỏ túi"),
            (15, "Radio FM mini"),
            (10, "Máy cassette cầm tay"),
        ],
    },
    {
        "slug": "h2h-curated-suu-tam-doc-ban",
        "title": "Sưu tầm Độc bản",
        "category_slug": "ky-vat-qua-tai-sinh",
        "series_name": "Kỷ Vật & Năng Lượng Tái Sinh",
        "price_minor": 349000,
        "value_range_minor": (420000, 800000),
        "stock": 6,
        "options": [],
        "gallery_titles": ["Đồng Hồ Kim Mặt Vuông Dây Da Cũ"],
        "contents": [
            (35, "Đồng hồ đeo tay vintage"),
            (30, "Mô hình xe kim loại"),
            (25, "Bộ huy hiệu tráng men"),
            (10, "Tượng mini phiên bản giới hạn"),
        ],
    },
    {
        "slug": "h2h-curated-sneaker-co-dien",
        "title": "Sneaker Cổ Điển",
        "category_slug": "thoi-trang-vintage",
        "series_name": "Tủ Đồ 2Hand Tuyển Chọn",
        "price_minor": 379000,
        "value_range_minor": (480000, 880000),
        "stock": 9,
        "options": ["Size EU 38–40", "Size EU 41–43"],
        "gallery_titles": ["Giày Sneaker Canvas Secondhand Tuyển Chọn"],
        "contents": [
            (40, "Sneaker canvas cổ thấp"),
            (30, "Sneaker da phối màu"),
            (20, "Sneaker runner retro"),
            (10, "Sneaker cổ cao phối màu hiếm"),
        ],
    },
    {
        "slug": "h2h-curated-cong-nghe-hien-dai",
        "title": "Công nghệ Hiện đại",
        "category_slug": "cong-nghe-retro",
        "series_name": "Mạch Điện Thập Niên 90",
        "price_minor": 359000,
        "value_range_minor": (420000, 790000),
        "stock": 10,
        "options": [],
        "gallery_titles": ["Chuột Bi Lăn & Phím Cơ Cổ Phục Hồi"],
        "contents": [
            (40, "Chuột không dây"),
            (30, "Hub USB‑C đa cổng"),
            (20, "Tai nghe Bluetooth"),
            (10, "Bàn phím cơ mini"),
        ],
    },
]


def _condition_grade_label(condition_pct: int) -> str:
    if condition_pct >= 94:
        return "Grade S - Gần như mới"
    if condition_pct >= 90:
        return "Grade A - Tuyển chọn"
    return "Grade B+ - Vintage nguyên bản"


def upsert_category(db: Session, name: str, slug: str, is_active: bool = True) -> tuple[Category, bool]:
    category = db.execute(select(Category).where(Category.slug == slug)).scalar_one_or_none()
    if category is None:
        category = Category(name=name, slug=slug, is_active=is_active)
        db.add(category)
        db.flush()
        return category, True

    changed = False
    if category.name != name:
        category.name = name
        changed = True
    if category.is_active != is_active:
        category.is_active = is_active
        changed = True
    if changed:
        db.flush()
    return category, changed


def upsert_brand(db: Session, name: str, slug: str) -> Brand:
    brand = db.execute(select(Brand).where(Brand.slug == slug)).scalar_one_or_none()
    if brand is None:
        brand = Brand(name=name, slug=slug, is_active=True)
        db.add(brand)
        db.flush()
        return brand

    if brand.name != name or not brand.is_active:
        brand.name = name
        brand.is_active = True
        db.flush()
    return brand


def upsert_user(db: Session, email: str, display_name: str) -> User:
    user = db.execute(select(User).where(User.email_normalized == email)).scalar_one_or_none()
    if user is None:
        user = User(email_normalized=email, email_display=email, display_name=display_name, account_status="active")
        db.add(user)
        db.flush()
    elif user.display_name != display_name:
        user.display_name = display_name
    return user


def _archive_legacy_demo_items(db: Session) -> int:
    """Safely archive legacy generic demo items without deleting FK-referenced rows."""
    changes = 0
    for legacy_slug in LEGACY_CATEGORY_SLUGS:
        legacy_cat = db.execute(select(Category).where(Category.slug == legacy_slug)).scalar_one_or_none()
        if legacy_cat is not None and legacy_cat.is_active:
            legacy_cat.is_active = False
            changes += 1

    legacy_skus = [f"H2H-{n:03d}-{((n - 1) % 4) + 1}" for n in range(1, 101)]
    legacy_products = db.execute(
        select(BlindboxProduct)
        .join(BlindboxSku, BlindboxSku.product_id == BlindboxProduct.id)
        .where(BlindboxSku.sku_code.in_(legacy_skus), BlindboxProduct.status == "active")
    ).scalars().all()
    # Two older hand-written demo boxes live in the legacy `blindbox` category and
    # have no real photo; archive them so the storefront only shows catalog items.
    legacy_demo_slugs = ("midnight-collection-blindbox", "spring-garden-blindbox")
    legacy_products += db.execute(
        select(BlindboxProduct)
        .where(BlindboxProduct.slug.in_(legacy_demo_slugs), BlindboxProduct.status == "active")
    ).scalars().all()
    for prod in legacy_products:
        prod.status = "archived"
        changes += 1

    if changes:
        db.flush()
    return changes


CATEGORY_IMAGES: dict[str, str] = {
    "trang-suc-tai-che": "/images/cat-jewelry.jpg",
    "do-choi-retro": "/images/cat-toys.jpg",
    "thoi-trang-vintage": "/images/cat-fashion.jpg",
    "tui-denim-da-tai-che": "/images/cat-leather-denim.jpg",
    "dong-ho-kinh-mat": "/images/cat-watches.jpg",
    "cong-nghe-retro": "/images/cat-tech.jpg",
    "gom-su-decor": "/images/cat-ceramics.jpg",
    "sach-bang-dia-cu": "/images/cat-books.jpg",
    "phu-kien-thu-cung-xanh": "/images/cat-pets.jpg",
    "ky-vat-qua-tai-sinh": "/images/cat-keepsake.jpg",
}

# Real product photos downloaded by scripts/fetch_product_images.py. The file is
# optional so seeding still works on a fresh checkout that has not fetched media.
PRODUCT_IMAGE_MANIFEST_PATH = Path(__file__).with_name("product_image_manifest.json")


def _load_product_images() -> dict[str, list[str]]:
    try:
        payload = json.loads(PRODUCT_IMAGE_MANIFEST_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {
        str(title): [str(url) for url in urls if url]
        for title, urls in payload.items()
        if isinstance(urls, list) and urls
    }


PRODUCT_IMAGES = _load_product_images()

_CATEGORY_REAL_IMAGES: dict[str, list[str]] = {}

# The 30 hand-written demo products use older descriptive titles; map them onto
# the closest base catalog item so they also receive a matching real photo.
DEMO_TITLE_TO_CATALOG: dict[str, str] = {
    "Áo khoác denim thập niên 90": "Quần Jean Levi's Cũ Tuyển Dáng Suông",
    "Sneaker canvas phối màu cũ": "Giày Sneaker Canvas Secondhand Tuyển Chọn",
    "Sơ mi flannel vintage": "Áo Sơ Mi Flannel Kẻ Caro Mỹ Cũ",
    "Túi patchwork denim tái sinh": "Túi Tote May Ghép Vải Jean Cũ",
    "Tote canvas tái sử dụng": "Túi Đeo Chéo Messenger Bạt Xe Tải Cũ",
    "Ví gập da tái chế": "Ví Gập Da Bò Thật Tái Chế Thủ Công",
    "Mô hình xe sắt die-cast": "Hộp Xe Sắt Die-Cast Thập Niên 90",
    "Robot biến hình đời cũ": "Mô Hình Robot Biến Hình Secondhand",
    "Bộ xếp hình gỗ đã qua sử dụng": "Hộp Lego & Gạch Xếp Hình Đã Vệ Sinh",
    "Nhẫn bạc 925 tái chế thủ công": "Nhẫn Bạc 925 Tái Chế Sài Gòn",
    "Khuyên tai thủy tinh biển": "Khuyên Tai Thủy Tinh Biển Mài Mòn",
    "Vòng tay xích xe đạp tái sinh": "Vòng Tay Xích Xe Đạp Mạ Titan",
    "Máy nghe nhạc MP3 đời cũ": "Máy Nghe Nhạc MP3 & Walkman Cũ Đã Test",
    "Máy ảnh compact film": "Máy Ảnh Film Point-and-Shoot Cũ Tuyển",
    "Tay cầm game retro": "Tay Cầm Game Cổng Cổ Sưu Tầm",
    "Đồng hồ cổ điển đã kiểm tra": "Đồng Hồ Kim Mặt Vuông Dây Da Cũ",
    "Kính gọng kim loại vintage": "Kính Gọng Kim Loại Mảnh Retro Nhật",
    "Đồng hồ điện tử retro": "Đồng Hồ Điện Tử Casio Vintage Phục Chế",
    "Bình gốm decor tuyển chọn": "Lọ Hoa Thủy Tinh Chai Rượu Tái Chế",
    "Đèn bàn từ gỗ tái sử dụng": "Đèn Ngủ Bàn Làm Từ Ống Đồng & Gỗ Cũ",
    "Khay gỗ pallet thủ công": "Khay Đựng Trang Sức Gỗ Thông Pallet",
    "Tuyển tập sách và album cũ": "Sách Văn Học Bìa Cũ In Trước Năm 2005",
    "Đĩa than tuyển chọn": "Đĩa Than Vinyl 7-Inch Chọn Lọc",
    "Máy cassette mini đã kiểm tra": "Máy Nghe Nhạc MP3 & Walkman Cũ Đã Test",
    "Phụ kiện thú cưng từ vải tái chế": "Vòng Cổ Chó Mèo Vải Denim Tái Chế",
    "Ổ nằm thú cưng ghép vải": "Thảm Nằm Chắp Vá Vải Len Dạ Tái Sinh",
    "Dây dắt từ dây leo núi cũ": "Dây Dắt Chó Bện Dây Leo Núi Đã Kiểm Lực",
    "Máy ảnh film compact vintage": "Máy Ảnh Film Point-and-Shoot Cũ Tuyển",
    "Hộp nhạc gỗ cũ": "Hộp Thiếc Đựng Kỷ Vật Họa Tiết Sài Gòn Xưa",
    "Khung ảnh gỗ thu hồi": "Khung Ảnh Gỗ Gụ Cũ Chạm Khắc Nhẹ",
}


def _base_catalog_title(title: str) -> str:
    for suffix in (" · Bản tuyển chọn", " · Bản sưu tầm", " · Lô sưu tầm"):
        if title.endswith(suffix):
            return title[: -len(suffix)]
    return title


def _category_real_images(category_slug: str) -> list[str]:
    if category_slug in _CATEGORY_REAL_IMAGES:
        return _CATEGORY_REAL_IMAGES[category_slug]
    images: list[str] = []
    for cat_spec in CATALOG_DATA:
        if str(cat_spec["slug"]) != category_slug:
            continue
        for _item_slug, title in cat_spec["items"]:  # type: ignore[assignment]
            candidate = PRODUCT_IMAGES.get(str(title))
            if candidate:
                images = candidate
                break
        break
    _CATEGORY_REAL_IMAGES[category_slug] = images
    return images


def product_gallery(
    title: str,
    category_slug: str,
    fallback: str,
    offset: int = 0,
    size: int = 3,
) -> list[str]:
    """Return real product photos for a catalog title, rotating editions."""
    lookup_title = DEMO_TITLE_TO_CATALOG.get(title, title)
    images = PRODUCT_IMAGES.get(lookup_title) or PRODUCT_IMAGES.get(_base_catalog_title(lookup_title))
    if not images:
        images = _category_real_images(category_slug)
    if images:
        rotated = [images[(index + offset) % len(images)] for index in range(len(images))]
        for extra in (fallback, "/images/collection-accessories.png", "/images/hero-editorial.png"):
            if len(rotated) >= size:
                break
            if extra not in rotated:
                rotated.append(extra)
        return rotated[:size]
    return [fallback, "/images/collection-accessories.png", "/images/hero-editorial.png"]


def _archive_previous_blindbox_catalog(db: Session) -> int:
    """Archive the old per-product Blindbox rows replaced by curated themes."""
    changes = 0
    # Select ids first: Postgres cannot DISTINCT over the JSON disclosure column.
    product_ids = db.execute(
        select(BlindboxSku.product_id)
        .join(BlindboxProduct, BlindboxProduct.id == BlindboxSku.product_id)
        .where(BlindboxSku.sku_code.like("H2H-REL-%"), BlindboxProduct.status == "active")
        .distinct()
    ).scalars().all()
    products = db.execute(
        select(BlindboxProduct).where(BlindboxProduct.id.in_(product_ids))
    ).scalars().all()
    for product in products:
        product.status = "archived"
        changes += 1
    skus = db.execute(
        select(BlindboxSku).where(
            BlindboxSku.sku_code.like("H2H-REL-%"),
            BlindboxSku.status == "active",
        )
    ).scalars().all()
    for sku in skus:
        sku.status = "archived"
        changes += 1
    if changes:
        db.flush()
    return changes


def seed_blindboxes(db: Session) -> int:
    """Idempotently seed the five curated Blindbox 2Hand themes."""
    count = _archive_legacy_demo_items(db)
    count += _archive_previous_blindbox_catalog(db)
    brand = upsert_brand(db, "Hype2Hand ReLoved", "hype2hand-originals")

    catalog_by_slug = {str(spec["slug"]): spec for spec in CATALOG_DATA}

    for box_index, box in enumerate(BLINDBOX_BOXES, start=1):
        cat_slug = str(box["category_slug"])
        cat_spec = catalog_by_slug[cat_slug]
        cat_name = str(cat_spec["name"])
        series_name = str(box["series_name"])
        sanitization = str(cat_spec["sanitization"])
        upcycled_ratio = str(cat_spec["upcycled_ratio"])
        fallback_image = CATEGORY_IMAGES.get(cat_slug, "/images/collection-blindbox.png")

        category, cat_changed = upsert_category(db, cat_name, cat_slug, is_active=True)
        if cat_changed:
            count += 1

        gallery: list[str] = []
        for title in box["gallery_titles"]:  # type: ignore[assignment]
            candidate = product_gallery(str(title), cat_slug, fallback_image, offset=0, size=1)[0]
            if candidate not in gallery:
                gallery.append(candidate)
        if not gallery:
            gallery = [fallback_image]

        contents = [
            {"percent": int(percent), "label": str(label)}
            for percent, label in box["contents"]  # type: ignore[assignment]
        ]
        odds_text = " · ".join(f"{item['label']} {item['percent']}%" for item in contents)
        description = (
            f"Hộp bí ẩn {box['title']} gồm một món đồ 2hand đã kiểm định trong nhóm {series_name}. "
            "Đây không phải hàng nguyên seal: mỗi hộp là một món đã qua sử dụng, được vệ sinh, "
            "ghi nhận khuyết điểm và phân hạng tình trạng trước khi niêm phong hộp giấy tái chế. "
            f"Tỷ lệ nhận từng nhóm vật phẩm: {odds_text}. "
            "Kèm 01 Free Session Pass và 01 thẻ sưu tầm ngẫu nhiên."
        )
        value_range = box["value_range_minor"]  # type: ignore[assignment]
        disclosure = {
            "rule": "random pre-loved item from a disclosed group",
            "duplicates_possible": True,
            "allocation": "server-side",
            "display_order": box_index,
            "item_condition": "2hand đã kiểm định & vệ sinh",
            "sanitization": sanitization,
            "upcycled_ratio": upcycled_ratio,
            "card_set": "H2H Lucky 64",
            "image_url": gallery[0],
            "gallery": gallery,
            "value_range_minor": [int(value_range[0]), int(value_range[1])],
            "contents": contents,
        }

        product = db.execute(
            select(BlindboxProduct).where(BlindboxProduct.slug == str(box["slug"]))
        ).scalar_one_or_none()
        if product is None:
            product = BlindboxProduct(
                brand_id=brand.id,
                category_id=category.id,
                title=str(box["title"]),
                slug=str(box["slug"]),
                description=description,
                series_name=series_name,
                seal_condition="verified_sealed",
                randomness_type="random",
                duplicates_possible=True,
                randomness_disclosure=disclosure,
                status="active",
                published_at=datetime.now(timezone.utc),
            )
            db.add(product)
            db.flush()
            count += 1
        else:
            prod_changed = False
            updates = {
                "brand_id": brand.id,
                "category_id": category.id,
                "title": str(box["title"]),
                "description": description,
                "series_name": series_name,
                "seal_condition": "verified_sealed",
                "randomness_disclosure": disclosure,
                "status": "active",
            }
            for field, value in updates.items():
                if getattr(product, field) != value:
                    setattr(product, field, value)
                    prod_changed = True
            if prod_changed:
                db.flush()
                count += 1

        options = box["options"]  # type: ignore[assignment]
        option_labels: list[str | None] = [str(label) for label in options] if options else [None]
        for option_index, variant_label in enumerate(option_labels, start=1):
            sku_code = f"H2H-CUR-{box_index:02d}-{option_index:02d}"
            sku = db.execute(
                select(BlindboxSku).where(BlindboxSku.sku_code == sku_code)
            ).scalar_one_or_none()
            if sku is None:
                sku = BlindboxSku(
                    product_id=product.id,
                    sku_code=sku_code,
                    variant_label=variant_label,
                    price_minor=int(box["price_minor"]),
                    currency_code="VND",
                    status="active",
                )
                db.add(sku)
                db.flush()
                db.add(ShopInventory(
                    sku_id=sku.id,
                    on_hand_qty=int(box["stock"]),
                    reserved_qty=0,
                    version=0,
                ))
                count += 1
            else:
                sku_changed = False
                if sku.product_id != product.id:
                    sku.product_id = product.id
                    sku_changed = True
                if sku.variant_label != variant_label:
                    sku.variant_label = variant_label
                    sku_changed = True
                if sku.price_minor != int(box["price_minor"]):
                    sku.price_minor = int(box["price_minor"])
                    sku_changed = True
                if sku.status != "active":
                    sku.status = "active"
                    sku_changed = True
                if sku_changed:
                    db.flush()
                    count += 1
                if db.get(ShopInventory, sku.id) is None:
                    db.add(ShopInventory(
                        sku_id=sku.id,
                        on_hand_qty=int(box["stock"]),
                        reserved_qty=0,
                        version=0,
                    ))
                    count += 1

    return count


def _upsert_listing_image(db: Session, listing: AuctionListing, image_url: str) -> bool:
    """Attach one public inspection image to a listing without duplicating rows."""
    image = db.execute(
        select(ListingImage).where(
            ListingImage.listing_id == listing.id,
            ListingImage.sort_order == 0,
        )
    ).scalar_one_or_none()
    alt_text = f"{listing.title} · ảnh kiểm định"
    if image is None:
        db.add(ListingImage(
            listing_id=listing.id,
            object_key=f"seed-listing-{listing.id}-0",
            image_url=image_url,
            alt_text=alt_text,
            sort_order=0,
            content_type="image/jpeg",
        ))
        return True
    changed = False
    if image.image_url != image_url:
        image.image_url = image_url
        changed = True
    if image.alt_text != alt_text:
        image.alt_text = alt_text
        changed = True
    return changed


def seed_auctions(db: Session) -> int:
    """Idempotently seed 10 diverse C2C pre-loved & upcycled auction sessions."""
    category_map: dict[str, Category] = {}
    for cat_spec in CATALOG_DATA:
        cat_obj, _ = upsert_category(db, str(cat_spec["name"]), str(cat_spec["slug"]), is_active=True)
        category_map[str(cat_spec["slug"])] = cat_obj

    seller_user = upsert_user(db, "demo.seller@example.test", "H2H ReLoved Curator")
    seller_profile = db.execute(
        select(SellerProfile).where(SellerProfile.user_id == seller_user.id)
    ).scalar_one_or_none()
    if seller_profile is None:
        seller_profile = SellerProfile(
            user_id=seller_user.id,
            seller_name="H2H ReLoved Curator",
            onboarding_status="active",
            contact_preferences="verified C2C curator",
        )
        db.add(seller_profile)
        db.flush()
    elif seller_profile.seller_name != "H2H ReLoved Curator":
        seller_profile.seller_name = "H2H ReLoved Curator"

    now = datetime.now(timezone.utc)
    # Hide legacy demo listings from older seeds so they never appear on the
    # public auction floor again.
    legacy_demo_listings = db.execute(
        select(AuctionListing).where(
            AuctionListing.seller_profile_id == seller_profile.id,
            AuctionListing.title.ilike("%demo%"),
        )
    ).scalars().all()
    for legacy_listing in legacy_demo_listings:
        legacy_listing.status = "archived"
        legacy_listing.moderation_status = "rejected"
    listings = [
        {
            "category_slug": "trang-suc-tai-che",
            "title": "Nhẫn Bạc Thái 925 Khắc Họa Tiết Cổ Điển 1998",
            "description": "Nhẫn bạc 925 nguyên khối sưu tầm từ chợ đồ cổ, đã vệ sinh siêu âm và đánh bóng giữ nguyên patina tự nhiên.",
            "condition_code": "used_good",
            "defects_disclosure": "Xước dăm mảnh mặt trong lòng nhẫn do thời gian; không móp méo hay nứt gãy.",
            "included_items": "Nhẫn bạc 925 size 18mm, hộp nhung tái chế, phiếu kiểm định hàm lượng bạc",
            "provenance_note": "Sưu tầm cá nhân tại quận 1, TP.HCM; đã kiểm tra tuổi bạc 92.5%.",
            "starting_bid_minor": 450000,
            "increment_minor": 30000,
            "starts_at": now - timedelta(hours=3),
            "ends_at": now + timedelta(days=2),
        },
        {
            "category_slug": "cong-nghe-retro",
            "title": "Máy Chơi Game Game Boy Advance SP AGS-101 Đã Bảo Dưỡng",
            "description": "Máy game cầm tay Nintendo GBA SP màn hình đèn nền AGS-101, đã thay pin mới và vệ sinh toàn bộ nút bấm.",
            "condition_code": "used_good",
            "defects_disclosure": "Vỏ ngoài trầy nhẹ ở nắp gập; màn hình sáng đẹp không ố vàng hay điểm chết.",
            "included_items": "Thân máy GBA SP, cáp sạc USB, 1 băng game retro test máy",
            "provenance_note": "Nhập từ lô đồ điện tử cũ Nhật Bản, bảo dưỡng tại xưởng retro H2H.",
            "starting_bid_minor": 1450000,
            "increment_minor": 50000,
            "starts_at": now - timedelta(hours=2),
            "ends_at": now + timedelta(days=1, hours=18),
        },
        {
            "category_slug": "cong-nghe-retro",
            "title": "Máy Ảnh Film Pentax K1000 Kèm Ống Kính 50mm f/2",
            "description": "Body máy ảnh film cơ huyền thoại Pentax K1000 hoạt động thuần cơ, tốc độ màn trập chuẩn và đo sáng còn chạy.",
            "condition_code": "used_good",
            "defects_disclosure": "Ống kính có vài hạt bụi li ti không ảnh hưởng ảnh; body tróc sơn nhẹ ở gờ dưới.",
            "included_items": "Body Pentax K1000, lens SMC 50mm f/2, dây đeo da cũ, nắp ống kính",
            "provenance_note": "Đã test cuộn film Kodak ColorPlus 200 gần nhất không lọt sáng.",
            "starting_bid_minor": 1800000,
            "increment_minor": 100000,
            "starts_at": now - timedelta(hours=5),
            "ends_at": now + timedelta(days=3),
        },
        {
            "category_slug": "dong-ho-kinh-mat",
            "title": "Đồng Hồ Cơ Seiko 5 Automatic Mặt Xanh Thập Niên 80",
            "description": "Đồng hồ cơ tự động Seiko 5 cal. 7009 vỏ thép không gỉ, lịch thứ/ngày tiếng Anh-Nhật hoạt động ổn định.",
            "condition_code": "used_good",
            "defects_disclosure": "Mặt kính mica có vết xước mảnh góc 4 giờ; dây thép zin hơi giãn theo tuổi.",
            "included_items": "Đồng hồ Seiko 5, hộp đựng du lịch tái chế, phiếu theo dõi sai số 24h",
            "provenance_note": "Đã lau dầu bảo dưỡng cơ bản, sai số đo được khoảng +18 giây/ngày.",
            "starting_bid_minor": 1200000,
            "increment_minor": 50000,
            "starts_at": now - timedelta(hours=1),
            "ends_at": now + timedelta(days=2, hours=12),
        },
        {
            "category_slug": "tui-denim-da-tai-che",
            "title": "Túi Tote & Đeo Chéo Patchwork Từ 4 Quần Levi's Cũ",
            "description": "Túi thủ công độc bản 1/1 may ghép từ vải denim Levi's 501 cũ đã giặt hấp, lót vải canvas tái chế bên trong.",
            "condition_code": "used_like_new",
            "defects_disclosure": "Bề mặt vải denim giữ hiệu ứng wash bạc tự nhiên từ quần gốc; khóa kéo đồng trơn tru.",
            "included_items": "Túi patchwork 1/1, dây đeo chéo tháo rời, tag đánh số thủ công",
            "provenance_note": "Thiết kế và hoàn thiện tại xưởng may tái chế cộng đồng H2H.",
            "starting_bid_minor": 380000,
            "increment_minor": 30000,
            "starts_at": now - timedelta(hours=4),
            "ends_at": now + timedelta(days=1, hours=6),
        },
        {
            "category_slug": "sach-bang-dia-cu",
            "title": "Bộ Đôi Đĩa Than Vinyl 12-inch & Băng Cassette Nhạc Jazz Cũ",
            "description": "Combo sưu tầm gồm 1 đĩa than LP nhạc Jazz thập niên 80 bản Nhật và 1 băng cassette thu gốc bảo quản hộp.",
            "condition_code": "used_good",
            "defects_disclosure": "Bìa giấy LP sờn nhẹ ở 4 góc theo thời gian; mặt đĩa không cong vênh, nghe mượt.",
            "included_items": "1 đĩa LP 12-inch kèm túi chống tĩnh điện mới, 1 băng cassette hộp nhựa",
            "provenance_note": "Sưu tầm từ tủ đĩa gia đình, đã vệ sinh mặt đĩa bằng dung dịch chuyên dụng.",
            "starting_bid_minor": 420000,
            "increment_minor": 30000,
            "starts_at": now - timedelta(minutes=45),
            "ends_at": now + timedelta(days=2, hours=8),
        },
        {
            "category_slug": "do-choi-retro",
            "title": "Mô Hình Gundam MG RX-78-2 Phiên Bản Kỷ Niệm Đã Ráp Hoàn Thiện",
            "description": "Mô hình Bandai Master Grade tỷ lệ 1/100 đã ráp sạch sẽ, kẻ lằn chìm nhẹ và phủ sơn mờ bảo vệ bề mặt.",
            "condition_code": "used_like_new",
            "defects_disclosure": "Không còn hộp giấy gốc; khớp vai hơi lỏng nhẹ khi cầm khiên lớn.",
            "included_items": "Mô hình RX-78-2, khiên, beam rifle, 2 beam saber, đế trưng bày",
            "provenance_note": "Hàng trưng bày tủ kính của người chơi sưu tầm, không khói thuốc.",
            "starting_bid_minor": 650000,
            "increment_minor": 50000,
            "starts_at": now + timedelta(hours=2),
            "ends_at": now + timedelta(days=4),
        },
        {
            "category_slug": "gom-su-decor",
            "title": "Bình Gốm Lái Thiêu Men Ngọc Vẽ Tay Thập Niên 70",
            "description": "Bình gốm Nam Bộ xưa dáng bầu cổ cao, họa tiết hoa cúc vẽ tay mộc mạc dưới lớp men ngọc rạn tự nhiên.",
            "condition_code": "used_fair",
            "defects_disclosure": "Men rạn chân chim đều toàn thân và có 1 vết mẻ nhỏ 2mm dưới đáy đế, không nứt thân.",
            "included_items": "Bình gốm cao 26cm, đệm cói lót đáy",
            "provenance_note": "Sưu tầm từ nhà cổ Bình Dương, đã vệ sinh sạch và khử khuẩn.",
            "starting_bid_minor": 550000,
            "increment_minor": 50000,
            "starts_at": now + timedelta(hours=4),
            "ends_at": now + timedelta(days=3, hours=12),
        },
        {
            "category_slug": "thoi-trang-vintage",
            "title": "Áo Khoác Bomber Jacket Vintage Thêu Lưng Size L Tuyển Chọn",
            "description": "Áo khoác bomber chất liệu nylon dày dặn thập niên 90, lót chần bông ấm áp và hình thêu lưng sắc nét.",
            "condition_code": "used_good",
            "defects_disclosure": "Bo tay áo xù lông rất nhẹ đúng chất đồ 2Hand; dây kéo kim loại hoạt động mượt.",
            "included_items": "Áo khoác bomber size L, túi vải bảo quản không dệt",
            "provenance_note": "Hàng 2Hand nước đầu đã giặt hấp ozone khử khuẩn tại đối tác H2H.",
            "starting_bid_minor": 490000,
            "increment_minor": 40000,
            "starts_at": now - timedelta(hours=6),
            "ends_at": now + timedelta(hours=18),
        },
        {
            "category_slug": "dong-ho-kinh-mat",
            "title": "Kính Râm Ray-Ban Wayfarer Gọng Đồi Mồi Đời Đầu",
            "description": "Kính râm gọng acetate đồi mồi bản cổ điển, bản lề 7 chấu chắc chắn và tròng thủy tinh G-15 dịu mắt.",
            "condition_code": "used_good",
            "defects_disclosure": "Chữ in mặt trong càng kính hơi mờ theo thời gian; tròng kính không xước tầm nhìn.",
            "included_items": "Kính râm Wayfarer, bao da vintage, khăn lau sợi nhỏ",
            "provenance_note": "Đã vệ sinh siêu âm gọng và cân chỉnh bản lề tại tiệm kính lâu năm.",
            "starting_bid_minor": 950000,
            "increment_minor": 50000,
            "starts_at": now + timedelta(hours=6),
            "ends_at": now + timedelta(days=4, hours=6),
        },
    ]

    count = 0
    for item in listings:
        category = category_map[str(item["category_slug"])]
        listing = db.execute(
            select(AuctionListing).where(AuctionListing.title == item["title"])
        ).scalar_one_or_none()
        if listing is None:
            listing = AuctionListing(
                seller_profile_id=seller_profile.id,
                category_id=category.id,
                title=item["title"],
                description=item["description"],
                condition_code=item["condition_code"],
                defects_disclosure=item["defects_disclosure"],
                included_items=item["included_items"],
                provenance_note=item["provenance_note"],
                status="active",
                moderation_status="approved",
                approved_at=now,
            )
            db.add(listing)
            db.flush()
            count += 1
        else:
            changed = False
            for field in (
                "description",
                "condition_code",
                "defects_disclosure",
                "included_items",
                "provenance_note",
            ):
                if getattr(listing, field) != item[field]:
                    setattr(listing, field, item[field])
                    changed = True
            if listing.category_id != category.id:
                listing.category_id = category.id
                changed = True
            if changed:
                db.flush()
                count += 1

        if _upsert_listing_image(
            db,
            listing,
            product_gallery(
                str(item["title"]),
                str(item["category_slug"]),
                CATEGORY_IMAGES.get(str(item["category_slug"]), "/images/auction-hero-lot.png"),
                size=1,
            )[0],
        ):
            count += 1

        session = db.execute(
            select(AuctionSession).where(AuctionSession.listing_id == listing.id)
        ).scalar_one_or_none()
        if session is None:
            status = "live" if item["starts_at"] <= now < item["ends_at"] else "scheduled"
            db.add(AuctionSession(
                listing_id=listing.id,
                status=status,
                starting_bid_minor=item["starting_bid_minor"],
                minimum_increment_minor=item["increment_minor"],
                currency_code="VND",
                starts_at=item["starts_at"],
                ends_at=item["ends_at"],
                bid_rule_version="demo-v2",
                anti_sniping_window_seconds=60,
                anti_sniping_extension_seconds=120,
            ))
            count += 1

    # Expand the auction floor to 200 sessions: the 10 curated lots above plus 190
    # generated pre-loved lots spread across every catalog category and edition.
    condition_cycle = ["used_like_new", "used_good", "used_fair", "upcycled"]
    total_listings = db.execute(select(func.count()).select_from(AuctionListing)).scalar_one()
    target_listings = 200
    generated = 0
    for cat_idx, cat_spec in enumerate(CATALOG_DATA, start=1):
        category = category_map[str(cat_spec["slug"])]
        for edition_idx, suffix in enumerate(("", " · Lô sưu tầm")):
            for item_idx, (_item_slug, base_title) in enumerate(cat_spec["items"], start=1):  # type: ignore[assignment]
                if total_listings >= target_listings:
                    break
                title = f"{base_title}{suffix}"
                existing = db.execute(
                    select(AuctionListing).where(AuctionListing.title == title)
                ).scalar_one_or_none()
                if existing is not None:
                    if _upsert_listing_image(
                        db,
                        existing,
                        product_gallery(
                            title,
                            str(cat_spec["slug"]),
                            CATEGORY_IMAGES.get(str(cat_spec["slug"]), "/images/auction-hero-lot.png"),
                            offset=edition_idx,
                            size=1,
                        )[0],
                    ):
                        count += 1
                    continue
                slot = generated % 6
                if slot < 3:
                    starts_at = now - timedelta(hours=1 + generated % 12)
                    ends_at = now + timedelta(hours=3 + generated % 60)
                elif slot == 3:
                    starts_at = now + timedelta(hours=1 + generated % 24)
                    ends_at = starts_at + timedelta(days=1)
                elif slot == 4:
                    starts_at = now + timedelta(days=1 + generated % 5)
                    ends_at = starts_at + timedelta(days=2)
                else:
                    starts_at = now - timedelta(days=3)
                    ends_at = now - timedelta(days=1)
                condition = condition_cycle[(cat_idx + item_idx) % len(condition_cycle)]
                starting_bid = int(cat_spec["base_price"]) * (2 + item_idx % 3) + edition_idx * 100000
                increment = max(10000, (starting_bid // 20 // 10000) * 10000)
                listing = AuctionListing(
                    seller_profile_id=seller_profile.id,
                    category_id=category.id,
                    title=title,
                    description=(
                        f"{title} thuộc nhóm {cat_spec['name']}. "
                        "Lô đấu giá đồ cũ/tái chế đã được kiểm tra tình trạng và công khai khuyết điểm."
                    ),
                    condition_code=condition,
                    defects_disclosure=(
                        "Đã kiểm tra ngoại hình và chức năng; dấu sử dụng được mô tả theo tình trạng thực tế."
                    ),
                    included_items="Sản phẩm chính và phụ kiện hiện có theo ảnh/mô tả.",
                    provenance_note="Nguồn hàng tuyển chọn từ cộng đồng H2H ReLoved.",
                    status="active",
                    moderation_status="approved",
                    approved_at=now,
                )
                db.add(listing)
                db.flush()
                if _upsert_listing_image(
                    db,
                    listing,
                    product_gallery(
                        title,
                        str(cat_spec["slug"]),
                        CATEGORY_IMAGES.get(str(cat_spec["slug"]), "/images/auction-hero-lot.png"),
                        offset=edition_idx,
                        size=1,
                    )[0],
                ):
                    count += 1
                db.add(AuctionSession(
                    listing_id=listing.id,
                    status="live" if starts_at <= now < ends_at else "scheduled",
                    starting_bid_minor=starting_bid,
                    minimum_increment_minor=increment,
                    currency_code="VND",
                    starts_at=starts_at,
                    ends_at=ends_at,
                    bid_rule_version="demo-v2",
                    anti_sniping_window_seconds=60,
                    anti_sniping_extension_seconds=120,
                ))
                generated += 1
                total_listings += 1
                count += 1
            if total_listings >= target_listings:
                break
        if total_listings >= target_listings:
            break

    # Backfill inspection images for listings created by an earlier seed run,
    # including the 190 generated lots that predate the listing_images.image_url column.
    missing_images = db.execute(
        select(AuctionListing)
        .where(~AuctionListing.id.in_(select(ListingImage.listing_id)))
    ).scalars().all()
    for listing in missing_images:
        category = db.get(Category, listing.category_id)
        category_slug = category.slug if category else ""
        image_url = product_gallery(
            listing.title,
            category_slug,
            CATEGORY_IMAGES.get(category_slug, "/images/auction-hero-lot.png"),
            size=1,
        )[0]
        if _upsert_listing_image(db, listing, image_url):
            count += 1

    # Replace older category placeholders on seed-owned listings with real photos.
    placeholder_images = db.execute(
        select(ListingImage)
        .where(ListingImage.sort_order == 0)
        .where(ListingImage.image_url.like("/images/cat-%"))
    ).scalars().all()
    for image in placeholder_images:
        listing = db.get(AuctionListing, image.listing_id)
        if listing is None:
            continue
        category = db.get(Category, listing.category_id)
        category_slug = category.slug if category else ""
        image_url = product_gallery(
            listing.title,
            category_slug,
            CATEGORY_IMAGES.get(category_slug, "/images/auction-hero-lot.png"),
            size=1,
        )[0]
        if image.image_url != image_url:
            image.image_url = image_url
            count += 1

    # Keep the seeded auction floor alive: sessions created by an earlier run may
    # have expired. Refresh only demo-owned sessions that never received a bid so
    # real auction history is never rewritten.
    bidded_session_ids = set(db.execute(select(Bid.auction_session_id).distinct()).scalars())
    demo_sessions = db.execute(
        select(AuctionSession)
        .join(AuctionListing, AuctionListing.id == AuctionSession.listing_id)
        .where(AuctionListing.seller_profile_id == seller_profile.id)
        .where(~AuctionSession.id.in_(select(AuctionRoomLot.auction_session_id)))
        .order_by(AuctionSession.starts_at)
    ).scalars().all()
    for index, session in enumerate(demo_sessions):
        if session.id in bidded_session_ids:
            continue
        session_ends_at = session.ends_at
        session_starts_at = session.starts_at
        if session_ends_at.tzinfo is None:
            session_ends_at = session_ends_at.replace(tzinfo=timezone.utc)
        if session_starts_at.tzinfo is None:
            session_starts_at = session_starts_at.replace(tzinfo=timezone.utc)
        needs_refresh = session_ends_at < now or (
            session.status == "scheduled" and session_starts_at < now
        )
        if not needs_refresh:
            continue
        slot = index % 6
        if slot < 3:
            starts_at = now - timedelta(hours=1 + index % 12)
            ends_at = now + timedelta(hours=3 + index % 60)
        elif slot == 3:
            starts_at = now + timedelta(hours=1 + index % 24)
            ends_at = starts_at + timedelta(days=1)
        elif slot == 4:
            starts_at = now + timedelta(days=1 + index % 5)
            ends_at = starts_at + timedelta(days=2)
        else:
            starts_at = now + timedelta(hours=2)
            ends_at = starts_at + timedelta(days=2)
        session.starts_at = starts_at
        session.ends_at = ends_at
        session.status = "live" if starts_at <= now < ends_at else "scheduled"
        count += 1

    return count


def seed_shopping_products(db: Session) -> int:
    prerequisite_changes = seed_blindboxes(db) + seed_auctions(db)
    seller_user = db.execute(select(User).where(User.email_normalized == "demo.seller@example.test")).scalar_one_or_none()
    if seller_user is None:
        return prerequisite_changes
    seller = db.execute(select(SellerProfile).where(SellerProfile.user_id == seller_user.id)).scalar_one_or_none()
    if seller is None:
        return prerequisite_changes

    shopping_sellers = [seller]
    seller_specs = [
        ("demo.denim.seller@example.test", "Denim Rework Studio", "Denim Rework Studio"),
        ("demo.retro.seller@example.test", "Retro Finds Workshop", "Retro Finds Workshop"),
    ]
    for email, display_name, seller_name in seller_specs:
        user = upsert_user(db, email, display_name)
        profile = db.execute(select(SellerProfile).where(SellerProfile.user_id == user.id)).scalar_one_or_none()
        if profile is None:
            profile = SellerProfile(
                user_id=user.id,
                seller_name=seller_name,
                onboarding_status="active",
                contact_preferences="verified demo seller",
            )
            db.add(profile)
            db.flush()
            changed = 1
        else:
            changed = 0
        shopping_sellers.append(profile)
        prerequisite_changes += changed

    demo_products = [
        ("thoi-trang-vintage", "Áo khoác denim thập niên 90", "ao-khoac-denim-90s-demo", "Áo denim secondhand đã kiểm tra đường may, khóa kéo và làm sạch trước khi đăng bán.", "used_good", "Phai màu nhẹ ở cổ tay, không rách.", 390000, "/images/cat-fashion.jpg"),
        ("thoi-trang-vintage", "Sneaker canvas phối màu cũ", "sneaker-canvas-phoi-mau-demo", "Sneaker canvas đã qua sử dụng, vệ sinh đế và kiểm tra keo trước khi đăng bán.", "used_good", "Đế mòn nhẹ ở gót; không bong keo.", 520000, "/images/collection-sneakers.png"),
        ("thoi-trang-vintage", "Sơ mi flannel vintage", "so-mi-flannel-vintage-demo", "Sơ mi flannel 2Hand tuyển chọn, giặt sạch và kiểm tra cúc áo.", "used_good", "Một cúc dự phòng không đi kèm.", 245000, "/images/cat-fashion.jpg"),
        ("tui-denim-da-tai-che", "Túi patchwork denim tái sinh", "tui-patchwork-denim-demo", "Túi may ghép từ denim cũ tuyển chọn, mỗi chiếc có vân vải riêng.", "upcycled", "Màu wash không đồng nhất do vật liệu tái sử dụng.", 450000, "/images/cat-leather-denim.jpg"),
        ("tui-denim-da-tai-che", "Tote canvas tái sử dụng", "tote-canvas-tai-su-dung-demo", "Tote canvas từ vải tồn kho, đường may được gia cố tại xưởng.", "upcycled", "Có sai khác nhỏ về sắc độ giữa các mảng vải.", 195000, "/images/cat-leather-denim.jpg"),
        ("tui-denim-da-tai-che", "Ví gập da tái chế", "vi-gap-da-tai-che-demo", "Ví gập ghép từ da vụn, lau dưỡng và kiểm tra đường chỉ.", "upcycled", "Bề mặt có vân và dấu sử dụng tự nhiên.", 280000, "/images/collection-accessories.png"),
        ("do-choi-retro", "Mô hình xe sắt die-cast", "mo-hinh-xe-diecast-demo", "Mô hình sưu tầm secondhand, vệ sinh từng chi tiết trước khi giao.", "used_good", "Thiếu hộp gốc; phụ kiện đủ theo mô tả.", 280000, "/images/cat-toys.jpg"),
        ("do-choi-retro", "Robot biến hình đời cũ", "robot-bien-hinh-doi-cu-demo", "Robot đồ chơi đã qua sử dụng, kiểm tra khớp và phụ kiện.", "used_good", "Trầy nhỏ ở lưng, một phụ kiện thay thế tương thích.", 340000, "/images/collection-blindbox.png"),
        ("do-choi-retro", "Bộ xếp hình gỗ đã qua sử dụng", "bo-xep-hinh-go-cu-demo", "Bộ xếp hình gỗ cũ được kiểm đếm chi tiết và làm sạch.", "used_good", "Hộp giấy cũ; đủ chi tiết theo danh sách.", 165000, "/images/cat-toys.jpg"),
        ("trang-suc-tai-che", "Nhẫn bạc 925 tái chế thủ công", "nhan-bac-925-tai-che-demo", "Nhẫn bạc tuyển chọn, làm sạch siêu âm và giữ patina tự nhiên.", "used_good", "Xước dăm nhẹ mặt trong.", 320000, "/images/cat-jewelry.jpg"),
        ("trang-suc-tai-che", "Khuyên tai thủy tinh biển", "khuyen-tai-thuy-tinh-bien-demo", "Khuyên tai làm từ thủy tinh biển mài nhẵn, ghép thủ công.", "upcycled", "Mỗi cặp có sắc độ thủy tinh khác nhau.", 225000, "/images/cat-jewelry.jpg"),
        ("trang-suc-tai-che", "Vòng tay xích xe đạp tái sinh", "vong-tay-xich-xe-dap-demo", "Mắt xích xe đạp cũ được làm sạch và hoàn thiện thành vòng tay.", "upcycled", "Có dấu xước nhỏ giữ lại từ vật liệu gốc.", 185000, "/images/collection-accessories.png"),
        ("cong-nghe-retro", "Máy nghe nhạc MP3 đời cũ", "may-nghe-nhac-mp3-cu-demo", "Thiết bị cầm tay đã test màn hình, phím và cổng sạc.", "used_good", "Vỏ trầy nhẹ; không kèm tai nghe.", 1250000, "/images/cat-tech.jpg"),
        ("cong-nghe-retro", "Máy ảnh compact film", "may-anh-compact-film-demo", "Máy ảnh film compact đã kiểm tra cò và khoang pin.", "used_good", "Chưa bao gồm film; ngoại hình có dấu sử dụng.", 980000, "/images/auction-camera.png"),
        ("cong-nghe-retro", "Tay cầm game retro", "tay-cam-game-retro-demo", "Tay cầm cổng cổ được test phím và dây kết nối.", "used_good", "Dây có vết gập cũ, chức năng đã kiểm tra.", 420000, "/images/cat-tech.jpg"),
        ("dong-ho-kinh-mat", "Đồng hồ cổ điển đã kiểm tra", "dong-ho-co-dien-demo", "Đồng hồ vintage được kiểm tra vận hành cơ bản trước khi đăng bán.", "used_good", "Dây có vết xước nhỏ; sai số tùy tình trạng máy.", 720000, "/images/cat-watches.jpg"),
        ("dong-ho-kinh-mat", "Kính gọng kim loại vintage", "kinh-gong-kim-loai-vintage-demo", "Gọng kính cũ được kiểm tra bản lề và làm sạch.", "used_good", "Không kèm tròng kính theo toa.", 360000, "/images/cat-watches.jpg"),
        ("dong-ho-kinh-mat", "Đồng hồ điện tử retro", "dong-ho-dien-tu-retro-demo", "Đồng hồ điện tử đời cũ đã thay pin kiểm tra.", "used_good", "Dây đeo có vết xước; chống nước chưa xác minh.", 590000, "/images/cat-watches.jpg"),
        ("gom-su-decor", "Bình gốm decor tuyển chọn", "binh-gom-decor-demo", "Bình gốm secondhand đã vệ sinh, phù hợp trưng bày hoặc cắm hoa khô.", "used_good", "Men có vết rạn tự nhiên; không nứt thân.", 260000, "/images/cat-ceramics.jpg"),
        ("gom-su-decor", "Đèn bàn từ gỗ tái sử dụng", "den-ban-go-tai-su-dung-demo", "Đèn bàn làm từ gỗ thu hồi, dây điện đã được kiểm tra.", "upcycled", "Vân gỗ và sắc độ không đồng nhất.", 610000, "/images/hero-editorial.png"),
        ("gom-su-decor", "Khay gỗ pallet thủ công", "khay-go-pallet-demo", "Khay nhỏ từ gỗ pallet đã chà nhẵn và phủ dầu bảo vệ.", "upcycled", "Có nút gỗ và vân tự nhiên trên bề mặt.", 175000, "/images/cat-ceramics.jpg"),
        ("sach-bang-dia-cu", "Tuyển tập sách và album cũ", "sach-album-cu-demo", "Ấn phẩm cũ được tuyển chọn và bảo quản khô thoáng.", "used_good", "Bìa có dấu thời gian, ruột còn nguyên.", 145000, "/images/cat-books.jpg"),
        ("sach-bang-dia-cu", "Đĩa than tuyển chọn", "dia-than-tuyen-chon-demo", "Đĩa than cũ được kiểm tra tình trạng mặt đĩa và lưu trong bìa bảo vệ.", "used_good", "Bìa giấy sờn cạnh; mặt đĩa có xước hairline.", 330000, "/images/cat-books.jpg"),
        ("sach-bang-dia-cu", "Máy cassette mini đã kiểm tra", "may-cassette-mini-demo", "Máy cassette vintage đã test phát/tua băng cơ bản.", "used_good", "Không kèm băng; âm lượng nút vặn hơi lỏng.", 680000, "/images/journal-1.png"),
        ("phu-kien-thu-cung-xanh", "Phụ kiện thú cưng từ vải tái chế", "phu-kien-thu-cung-tai-che-demo", "Phụ kiện may từ vải tái sinh, đã giặt sạch trước khi đăng bán.", "upcycled", "Màu vải có thể lệch nhẹ so với ảnh.", 110000, "/images/cat-pets.jpg"),
        ("phu-kien-thu-cung-xanh", "Ổ nằm thú cưng ghép vải", "o-nam-thu-cung-ghep-vai-demo", "Ổ nằm ghép từ vải tồn và ruột đệm tái sử dụng đã làm sạch.", "upcycled", "Vải ghép có họa tiết ngẫu nhiên.", 290000, "/images/cat-pets.jpg"),
        ("phu-kien-thu-cung-xanh", "Dây dắt từ dây leo núi cũ", "day-dat-day-leo-nui-cu-demo", "Dây dắt tái sử dụng đã kiểm tra mối nối và khóa móc.", "upcycled", "Không dùng cho thú kéo mạnh; xem tải trọng mô tả.", 155000, "/images/cat-pets.jpg"),
        ("ky-vat-qua-tai-sinh", "Máy ảnh film compact vintage", "may-anh-film-vintage-demo", "Máy ảnh film compact đã kiểm tra cò và khoang pin.", "used_good", "Chưa bao gồm film; ngoại hình có dấu sử dụng.", 980000, "/images/cat-keepsake.jpg"),
        ("ky-vat-qua-tai-sinh", "Hộp nhạc gỗ cũ", "hop-nhac-go-cu-demo", "Hộp nhạc sưu tầm đã thử cơ cấu lên dây và giai điệu.", "used_good", "Lớp vecni xước nhẹ ở đáy.", 560000, "/images/cat-keepsake.jpg"),
        ("ky-vat-qua-tai-sinh", "Khung ảnh gỗ thu hồi", "khung-anh-go-thu-hoi-demo", "Khung ảnh làm từ gỗ thu hồi, chà nhẵn và giữ vân gỗ gốc.", "upcycled", "Kính mặt trước có một vết xước mảnh.", 210000, "/images/cat-keepsake.jpg"),
    ]
    changed = 0
    categories_by_slug = {str(item["slug"]): str(item["name"]) for item in CATALOG_DATA}
    for product_number, (category_slug, title, slug, description, condition, defects, price, image_url) in enumerate(demo_products, start=1):
        category_name = categories_by_slug[category_slug]
        category, _ = upsert_category(db, category_name, category_slug, is_active=True)
        expected_seller_id = shopping_sellers[(product_number - 1) % len(shopping_sellers)].id
        product = db.execute(select(RecommerceProduct).where(RecommerceProduct.slug == slug)).scalar_one_or_none()
        if product is None:
            product = RecommerceProduct(
                seller_profile_id=expected_seller_id,
                category_id=category.id,
                title=title,
                slug=slug,
                description=description,
                condition_code=condition,
                defects_disclosure=defects,
                included_items="Xem chi tiết bộ sản phẩm trong mô tả.",
                price_minor=price,
                currency_code="VND",
                stock_quantity=2 if product_number % 4 else 1,
                reserved_quantity=0,
                status="active",
                published_at=datetime.now(timezone.utc),
            )
            db.add(product)
            db.flush()
            changed += 1
        elif product.seller_profile_id != expected_seller_id:
            product.seller_profile_id = expected_seller_id
            changed += 1
        gallery_urls = product_gallery(title, category_slug, image_url)
        existing_images = {
            image.sort_order: image
            for image in db.execute(
                select(RecommerceProductImage).where(
                    RecommerceProductImage.product_id == product.id
                )
            ).scalars().all()
        }
        for sort_order, gallery_url in enumerate(gallery_urls):
            alt_text = f"{title} · ảnh {sort_order + 1}"
            image = existing_images.get(sort_order)
            if image is None:
                db.add(RecommerceProductImage(
                    product_id=product.id,
                    image_url=gallery_url,
                    alt_text=alt_text,
                    sort_order=sort_order,
                ))
                changed += 1
            elif image.image_url != gallery_url or image.alt_text != alt_text:
                image.image_url = gallery_url
                image.alt_text = alt_text
                changed += 1
    # Expand every category to 20 products so the demo catalog has 200 re-commerce items.
    category_images = {
        "trang-suc-tai-che": "/images/cat-jewelry.jpg",
        "do-choi-retro": "/images/cat-toys.jpg",
        "thoi-trang-vintage": "/images/cat-fashion.jpg",
        "tui-denim-da-tai-che": "/images/cat-leather-denim.jpg",
        "dong-ho-kinh-mat": "/images/cat-watches.jpg",
        "cong-nghe-retro": "/images/cat-tech.jpg",
        "gom-su-decor": "/images/cat-ceramics.jpg",
        "sach-bang-dia-cu": "/images/cat-books.jpg",
        "phu-kien-thu-cung-xanh": "/images/cat-pets.jpg",
        "ky-vat-qua-tai-sinh": "/images/cat-keepsake.jpg",
    }
    condition_cycle = ["used_like_new", "used_good", "upcycled", "used_fair"]
    condition_notes = {
        "used_like_new": "Đã kiểm tra, vệ sinh và đóng gói; có thể còn dấu sử dụng rất nhẹ.",
        "used_good": "Có dấu sử dụng thông thường, tình trạng thực tế được ghi rõ trong mô tả.",
        "upcycled": "Sản phẩm tái chế từ vật liệu cũ; màu sắc và vân bề mặt có thể khác nhau.",
        "used_fair": "Có khuyết điểm đã công khai; phù hợp để sử dụng hoặc phục hồi thêm.",
    }
    generated_number = 1000
    for cat_idx, cat_spec in enumerate(CATALOG_DATA, start=1):
        cat_slug = str(cat_spec["slug"])
        cat_name = str(cat_spec["name"])
        category, _ = upsert_category(db, cat_name, cat_slug, is_active=True)
        existing_titles = set(
            db.execute(
                select(RecommerceProduct.title).where(RecommerceProduct.category_id == category.id)
            ).scalars().all()
        )
        current_count = len(existing_titles)
        if current_count >= 20:
            continue
        candidate_titles: list[str] = []
        for _item_slug, title in cat_spec["items"]:  # type: ignore[assignment]
            if title not in existing_titles:
                candidate_titles.append(title)
        for _item_slug, title in cat_spec["items"]:  # type: ignore[assignment]
            candidate = f"{title} · Bản tuyển chọn"
            if candidate not in existing_titles:
                candidate_titles.append(candidate)
        image_url = category_images.get(cat_slug, "/images/cat-fashion.jpg")
        for offset, title in enumerate(candidate_titles):
            if current_count >= 20:
                break
            generated_number += 1
            condition = condition_cycle[(cat_idx + offset) % len(condition_cycle)]
            price = int(cat_spec["base_price"]) + (offset % 7) * 35000 + cat_idx * 12000
            slug = f"{cat_slug}-sp-{generated_number:04d}"
            product = db.execute(
                select(RecommerceProduct).where(RecommerceProduct.slug == slug)
            ).scalar_one_or_none()
            if product is not None:
                current_count += 1
                continue
            seller = shopping_sellers[generated_number % len(shopping_sellers)]
            product = RecommerceProduct(
                seller_profile_id=seller.id,
                category_id=category.id,
                title=title,
                slug=slug,
                description=(
                    f"{title} thuộc nhóm {cat_name}. "
                    f"Tình trạng: {condition_notes[condition]} "
                    "Sản phẩm đã được kiểm tra trước khi đăng bán và có chính sách đổi trả theo H2H."
                ),
                condition_code=condition,
                defects_disclosure=condition_notes[condition],
                included_items="Sản phẩm chính kèm phụ kiện hiện có; xem mô tả và ảnh thực tế.",
                price_minor=price,
                currency_code="VND",
                stock_quantity=1 + (generated_number % 4),
                reserved_quantity=0,
                status="active",
                published_at=datetime.now(timezone.utc),
            )
            db.add(product)
            db.flush()
            edition_offset = 1 if title.endswith(" · Bản tuyển chọn") else 0
            for sort_order, gallery_url in enumerate(
                product_gallery(title, cat_slug, image_url, offset=edition_offset)
            ):
                db.add(RecommerceProductImage(
                    product_id=product.id,
                    image_url=gallery_url,
                    alt_text=f"{title} · ảnh {sort_order + 1}",
                    sort_order=sort_order,
                ))
            current_count += 1
            changed += 1
    # Refresh galleries for products created by earlier seeds. Real photos are
    # keyed by title, so this also updates rows that already exist.
    for product in db.execute(select(RecommerceProduct)).scalars().all():
        if not (product.slug.endswith("-demo") or re.search(r"-sp-\d{4}$", product.slug)):
            continue
        category = db.get(Category, product.category_id)
        category_slug = category.slug if category else ""
        gallery_urls = product_gallery(
            product.title,
            category_slug,
            CATEGORY_IMAGES.get(category_slug, "/images/cat-fashion.jpg"),
            offset=1 if product.title.endswith(" · Bản tuyển chọn") else 0,
        )
        images = {
            image.sort_order: image
            for image in db.execute(
                select(RecommerceProductImage).where(
                    RecommerceProductImage.product_id == product.id
                )
            ).scalars().all()
        }
        for sort_order, gallery_url in enumerate(gallery_urls):
            alt_text = f"{product.title} · ảnh {sort_order + 1}"
            image = images.get(sort_order)
            if image is None:
                db.add(RecommerceProductImage(
                    product_id=product.id,
                    image_url=gallery_url,
                    alt_text=alt_text,
                    sort_order=sort_order,
                ))
                changed += 1
            elif image.image_url != gallery_url or image.alt_text != alt_text:
                image.image_url = gallery_url
                image.alt_text = alt_text
                changed += 1

    return prerequisite_changes + changed


DEMO_ROOM_TITLES = tuple(
    f"Phòng đấu giá {index:02d} · Đồ sưu tầm tuyển chọn" for index in range(1, 6)
)
LEGACY_DEMO_ROOM_TITLES = tuple(
    f"Phòng đấu giá demo {index:02d} · Đồ sưu tầm tuyển chọn" for index in range(1, 6)
)
DEMO_ROOM_TITLE = DEMO_ROOM_TITLES[0]


def seed_auction_rooms(db: Session) -> int:
    """Create five sequential demo rooms with 4 lots each, using approved
    sessions that are not already part of another room. Idempotent by title."""
    count = 0
    now = datetime.now(timezone.utc)
    # Rename rooms created by older seeds that still carried "demo" in the title.
    for legacy_title, room_title in zip(LEGACY_DEMO_ROOM_TITLES, DEMO_ROOM_TITLES):
        legacy = db.execute(
            select(AuctionRoom).where(AuctionRoom.title == legacy_title)
        ).scalar_one_or_none()
        if legacy is None:
            continue
        clash = db.execute(
            select(AuctionRoom).where(AuctionRoom.title == room_title)
        ).scalar_one_or_none()
        if clash is None:
            legacy.title = room_title
            db.flush()
            count += 1

    for room_title in DEMO_ROOM_TITLES:
        existing = db.execute(
            select(AuctionRoom).where(AuctionRoom.title == room_title)
        ).scalar_one_or_none()
        if existing is not None:
            continue

        sessions = db.execute(
            select(AuctionSession)
            .join(AuctionListing, AuctionListing.id == AuctionSession.listing_id)
            .where(AuctionListing.moderation_status == "approved")
            .where(~AuctionSession.id.in_(select(AuctionRoomLot.auction_session_id)))
            .where(~AuctionSession.id.in_(select(Bid.auction_session_id)))
            .order_by(AuctionSession.starts_at)
            .limit(4)
        ).scalars().all()
        if len(sessions) < 3:
            break

        rate_bps = 500
        reference_value_minor = sum(session.starting_bid_minor for session in sessions)
        room = AuctionRoom(
            title=room_title,
            description=(
                "Bốn lô đồ sưu tầm được đấu lần lượt. Người tham gia cọc vào phòng, "
                "cọc được hoàn sau khi phòng kết thúc; người thắng mỗi lô cọc sản phẩm "
                "trước khi phòng mở lô tiếp theo."
            ),
            status="scheduled",
            entry_deposit_minor=max(1, (reference_value_minor * rate_bps + 9999) // 10000),
            entry_deposit_rate_bps=rate_bps,
            lot_deposit_rate_bps=1000,
            countdown_seconds=15,
            callout_interval_seconds=5,
            current_position=0,
            starts_at=now - timedelta(minutes=1),
        )
        db.add(room)
        db.flush()
        for position, session in enumerate(sessions, start=1):
            db.add(AuctionRoomLot(
                room_id=room.id,
                auction_session_id=session.id,
                position=position,
                status="queued",
            ))
            session.status = "scheduled"
            session.starts_at = room.starts_at
            session.ends_at = room.starts_at + timedelta(seconds=room.countdown_seconds)
        count += 1
    return count


def seed_journal(db: Session) -> int:
    """Idempotently seed the H2H journal with published editorial posts."""
    posts = [
        ("chuyen-do-cu-ao-khoac", "Chuyện đồ cũ: chiếc áo khoác đi qua ba vòng đời", "Một chiếc áo workwear cũ có thể đi từ tủ đồ của người đầu tiên, qua xưởng kiểm định H²H, đến tủ đồ của người thứ hai. Điều làm nên khác biệt không phải tuổi món đồ mà là hồ sơ kiểm định đi kèm: tình trạng, số đo, khuyết điểm và cách vệ sinh.", "/images/journal-1.png"),
        ("kiem-dinh-blindbox", "Bên trong một hộp Blindbox H²H có gì?", "Mỗi hộp là một món đồ cũ hoặc tái chế đã được phân hạng, vệ sinh và niêm phong. Tỷ lệ nhận từng nhóm vật phẩm được công bố ngay trên trang sản phẩm, và mọi hộp đều có thẻ kiểm định đi kèm.", "/images/journal-2.png"),
        ("dau-gia-tuan-tu", "Đấu giá tuần tự: vì sao mỗi lô chỉ mở một lần?", "Phòng đấu giá H²H mở từng lô theo thứ tự. Người thắng lô trước hoàn tất cọc sản phẩm rồi phòng mới chuyển sang lô kế tiếp. Cách làm này giữ nhịp phiên rõ ràng và tránh việc người mua phải theo dõi quá nhiều lô cùng lúc.", "/images/journal-3.png"),
        ("dong-goi-tai-che", "Đóng gói một món đồ cũ mà không tạo thêm rác", "H²H dùng hộp kraft tái chế, giấy gói từ tồn kho và tem niêm phong có mã kiểm định. Mục tiêu là bảo vệ món đồ trên đường vận chuyển mà vẫn giữ số lớp vật liệu ở mức tối thiểu.", "/images/journal-4.png"),
        ("cond-la-gi", "Cond 9/10 nghĩa là gì?", "Cond là thang điểm tình trạng được H²H dùng để mô tả món đồ cũ. Điểm càng cao thì hao mòn càng ít. Mỗi tin đăng đều kèm ảnh thật, mô tả khuyết điểm và số đo thực tế để người mua so sánh trước khi quyết định.", "/images/journal-5.png"),
    ]
    count = 0
    for slug, title, body, image_url in posts:
        existing = db.execute(select(JournalPost).where(JournalPost.slug == slug)).scalar_one_or_none()
        if existing is None:
            db.add(JournalPost(
                slug=slug,
                title=title,
                body=body,
                image_url=image_url,
                status="published",
                view_count=5,
                published_at=datetime.now(timezone.utc),
            ))
            count += 1
        else:
            changed = False
            for field, value in (("title", title), ("body", body), ("image_url", image_url), ("status", "published")):
                if getattr(existing, field) != value:
                    setattr(existing, field, value)
                    changed = True
            if existing.published_at is None:
                existing.published_at = datetime.now(timezone.utc)
                changed = True
            if (existing.view_count or 0) < 5:
                existing.view_count = 5
                changed = True
            if changed:
                count += 1
    return count


JOURNAL_READERS = [
    ("seed.reader.an@example.test", "An Nhiên"),
    ("seed.reader.binh@example.test", "Bảo Bình"),
    ("seed.reader.chi@example.test", "Chi Mai"),
    ("seed.reader.dung@example.test", "Duy Dũng"),
    ("seed.reader.em@example.test", "Emmy"),
]

STAFF_ACCOUNTS = [
    ("admin@hype2hand.test", "Quản trị H²H", "Admin@12345", "ADMIN", "Hype2Hand administrator"),
    ("operator@hype2hand.test", "Vận hành H²H", "Operator@12345", "SHOP_OPERATOR", "Blindbox shop operator"),
    ("moderator@hype2hand.test", "Kiểm duyệt H²H", "Moderator@12345", "MODERATOR", "Marketplace moderator"),
]


def seed_journal_engagement(db: Session) -> int:
    """Give every published post at least 5 likes and 5 views, plus 5 subscribers."""
    posts = db.execute(
        select(JournalPost).where(JournalPost.status == "published")
    ).scalars().all()
    readers = [upsert_user(db, email, name) for email, name in JOURNAL_READERS]
    changes = 0

    for post in posts:
        if (post.view_count or 0) < 5:
            post.view_count = 5
            changes += 1
        for reader in readers:
            existing = db.execute(
                select(JournalPostLike).where(
                    JournalPostLike.post_id == post.id,
                    JournalPostLike.user_id == reader.id,
                )
            ).scalar_one_or_none()
            if existing is None:
                db.add(JournalPostLike(post_id=post.id, user_id=reader.id))
                changes += 1

    for reader in readers:
        existing = db.execute(
            select(JournalSubscription).where(JournalSubscription.user_id == reader.id)
        ).scalar_one_or_none()
        if existing is None:
            db.add(JournalSubscription(user_id=reader.id))
            changes += 1

    if changes:
        db.flush()
    return changes


def seed_staff_accounts(db: Session) -> int:
    """Seed demo back-office accounts and their roles (coursework only)."""
    changes = 0
    for email, name, password, role_code, role_name in STAFF_ACCOUNTS:
        user = upsert_user(db, email, name)
        if user.password_hash is None:
            user.password_hash = hash_password(password)
            changes += 1
        role = db.execute(select(Role).where(Role.code == role_code)).scalar_one_or_none()
        if role is None:
            role = Role(code=role_code, name=role_name)
            db.add(role)
            db.flush()
            changes += 1
        link = db.execute(
            select(UserRole).where(
                UserRole.user_id == user.id,
                UserRole.role_id == role.id,
            )
        ).scalar_one_or_none()
        if link is None:
            db.add(UserRole(user_id=user.id, role_id=role.id))
            changes += 1
    if changes:
        db.flush()
    return changes


def seed_reviews(db: Session) -> int:
    """Seed verified buyer reviews so product pages show real social proof."""
    products = db.execute(
        select(RecommerceProduct)
        .where(RecommerceProduct.status == "active")
        .order_by(RecommerceProduct.slug)
    ).scalars().all()
    reviewers = [
        ("seed.reviewer.lan@example.test", "Ngọc Lan", 5, "Đóng gói kỹ, đúng mô tả và tình trạng như ảnh. Sẽ quay lại mua tiếp."),
        ("seed.reviewer.minh@example.test", "Quốc Minh", 4, "Món đồ đẹp hơn mong đợi, chỉ có một vết xước nhỏ đúng như phần khuyết điểm."),
        ("seed.reviewer.thu@example.test", "Minh Thư", 5, "Giao nhanh, hồ sơ kiểm định rõ ràng. Đáng tiền trong tầm giá."),
    ]
    now = datetime.now(timezone.utc)
    count = 0
    for product_index, product in enumerate(products):
        review_count = 2 if product_index < 100 else 1
        for reviewer_index in range(review_count):
            email, name, stars, comment = reviewers[(product_index + reviewer_index) % len(reviewers)]
            buyer = upsert_user(db, email, name)
            existing = db.execute(
                select(RecommerceReview).where(
                    RecommerceReview.product_id == product.id,
                    RecommerceReview.buyer_user_id == buyer.id,
                )
            ).scalar_one_or_none()
            if existing is not None:
                continue

            order_number = f"H2H-SEED-RV-{product.id.hex[:10]}-{reviewer_index}"
            order = db.execute(
                select(RecommerceOrder).where(RecommerceOrder.order_number == order_number)
            ).scalar_one_or_none()
            if order is None:
                order = RecommerceOrder(
                    order_number=order_number,
                    buyer_user_id=buyer.id,
                    status="completed",
                    payment_status="paid",
                    payment_method="wallet",
                    currency_code="VND",
                    subtotal_minor=product.price_minor,
                    shipping_minor=0,
                    total_minor=product.price_minor,
                    shipping_address_snapshot={
                        "full_name": name,
                        "phone": "0900000000",
                        "address": "TP. Hồ Chí Minh",
                    },
                    paid_at=now,
                )
                db.add(order)
                db.flush()
                item = RecommerceOrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    product_title_snapshot=product.title,
                    condition_snapshot=product.condition_code,
                    unit_price_minor=product.price_minor,
                    quantity=1,
                    line_total_minor=product.price_minor,
                )
                db.add(item)
                db.flush()
            else:
                item = db.execute(
                    select(RecommerceOrderItem).where(RecommerceOrderItem.order_id == order.id)
                ).scalars().first()
                if item is None:
                    continue
            db.add(RecommerceReview(
                product_id=product.id,
                buyer_user_id=buyer.id,
                order_item_id=item.id,
                stars=stars,
                comment=comment,
            ))
            count += 1
    return count


def seed_journal_comments(db: Session) -> int:
    """Seed a few community comments on published journal posts."""
    posts = db.execute(
        select(JournalPost).where(JournalPost.status == "published").order_by(JournalPost.published_at)
    ).scalars().all()
    commenters = [
        ("seed.reader.linh@example.test", "Linh Trần"),
        ("seed.reader.khoa@example.test", "Anh Khoa"),
    ]
    bodies = [
        "Bài viết rất rõ, mình thích cách H²H công khai khuyết điểm thay vì che đi.",
        "Đọc xong mới hiểu vì sao nên xem kỹ phần Cond và ảnh thật trước khi mua.",
        "Mong có thêm bài về cách bảo quản đồ vintage sau khi nhận hàng.",
    ]
    count = 0
    for post_index, post in enumerate(posts):
        for offset in range(2):
            email, name = commenters[(post_index + offset) % len(commenters)]
            user = upsert_user(db, email, name)
            body = bodies[(post_index + offset) % len(bodies)]
            existing = db.execute(
                select(JournalComment).where(
                    JournalComment.post_id == post.id,
                    JournalComment.user_id == user.id,
                    JournalComment.body == body,
                )
            ).scalar_one_or_none()
            if existing is None:
                db.add(JournalComment(post_id=post.id, user_id=user.id, body=body))
                count += 1
    return count


def main() -> None:
    engine = get_engine()
    with Session(engine) as db:
        blindbox_count = seed_blindboxes(db)
        auction_count = seed_auctions(db)
        shopping_count = seed_shopping_products(db)
        room_count = seed_auction_rooms(db)
        journal_count = seed_journal(db)
        engagement_count = seed_journal_engagement(db)
        review_count = seed_reviews(db)
        comment_count = seed_journal_comments(db)
        staff_count = seed_staff_accounts(db)
        db.commit()
    print(f"demo seed complete: blindbox_changes={blindbox_count}, auction_changes={auction_count}, shopping_changes={shopping_count}, room_changes={room_count}, journal_changes={journal_count}, engagement_changes={engagement_count}, review_changes={review_count}, comment_changes={comment_count}, staff_changes={staff_count}")


if __name__ == "__main__":
    main()
