from __future__ import annotations

import os
import sys
import urllib.request
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.db.models  # noqa: F401
from app.db.models.blindbox import CollectorCardSet, CollectorCardTemplate
from app.db.session import get_engine

RARITY_ORDER = [
    ("normal", "N", 32),
    ("rare", "R", 16),
    ("legendary", "L", 8),
    ("ultra_legendary", "U", 6),
    ("secret", "S", 2),
]
RARITY_WEIGHTS = {
    "normal": 500,
    "rare": 250,
    "legendary": 125,
    "ultra_legendary": 93,
    "secret": 32,
}


def market_score(card: dict) -> tuple[int, str]:
    score = 0
    rarity = "Common"
    set_code = None
    for card_set in card.get("card_sets") or []:
        market = str(card_set.get("set_rarity") or "Common")
        lowered = market.lower()
        current = 1
        if "common" in lowered:
            current = 1
        elif "rare" in lowered:
            current = 2
        elif "super" in lowered:
            current = 3
        elif "ultimate" in lowered or "ultra" in lowered:
            current = 4
        elif "secret" in lowered:
            current = 5
        elif "prismatic" in lowered or "starlight" in lowered:
            current = 6
        if current > score:
            score = current
            rarity = market
            set_code = card_set.get("set_code")
    return score, rarity if score else "Unknown" if set_code is None else rarity


def fetch_cards(limit: int = 320) -> list[dict]:
    all_cards: list[dict] = []
    for offset in range(0, limit, 100):
        url = f"https://db.ygoprodeck.com/api/v7/cardinfo.php?num=100&offset={offset}"
        request = urllib.request.Request(url, headers={"User-Agent": "Hype2Hand/1.0"})
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.load(response)
        all_cards.extend(payload.get("data") or [])
    return all_cards


def main() -> int:
    cards = fetch_cards()
    candidates = []
    for card in cards:
        if card.get("name") == "???" or not card.get("card_images"):
            continue
        score, market_rarity = market_score(card)
        candidates.append((score, card, market_rarity))

    buckets = {score: [] for score in range(0, 7)}
    for score, card, market_rarity in candidates:
        buckets[score].append((score, card, market_rarity))

    quota = {1: 32, 2: 16, 3: 8, 4: 6, 5: 2}
    selected: list[tuple[int, dict, str]] = []
    for score in range(1, 6):
        pool = sorted(buckets[score], key=lambda item: str(item[1].get("name", "")))
        selected.extend(pool[:quota[score]])

    if len(selected) < 64:
        used_ids = {card.get("id") for _, card, _ in selected}
        leftovers = sorted(
            [(score, card, rarity) for score, card, rarity in candidates if card.get("id") not in used_ids],
            key=lambda item: (item[0], str(item[1].get("name", ""))),
        )
        selected.extend(leftovers[:64 - len(selected)])

    if len(selected) < 64:
        raise RuntimeError(f"Only {len(selected)} usable Yu-Gi-Oh cards found")

    changed = 0
    engine = get_engine()
    with Session(engine) as db:
        card_set = db.execute(select(CollectorCardSet).where(CollectorCardSet.slug == "h2h-yugioh-64")).scalar_one_or_none()
        if card_set is None:
            card_set = CollectorCardSet(
                name="H2H Yu-Gi-Oh Lucky 64",
                slug="h2h-yugioh-64",
                description="Bộ 64 lá Yu-Gi-Oh được phân theo độ hiếm thị trường và độ hiếm Hype2Hand.",
                total_cards=64,
                status="active",
            )
            db.add(card_set)
            db.flush()
            changed += 1

        card_index = 0
        for project_rarity, serial_prefix, count in RARITY_ORDER:
            for _ in range(count):
                score, card, market_rarity = selected[card_index]
                set_code = None
                for card_set_info in card.get("card_sets") or []:
                    if str(card_set_info.get("set_rarity") or "") == market_rarity:
                        set_code = card_set_info.get("set_code")
                        break

                existing = db.execute(select(CollectorCardTemplate).where(
                    CollectorCardTemplate.card_set_id == card_set.id,
                    CollectorCardTemplate.card_number == card_index + 1,
                )).scalar_one_or_none()
                if existing is None:
                    db.add(CollectorCardTemplate(
                        card_set_id=card_set.id,
                        card_number=card_index + 1,
                        title=card["name"],
                        wish_message=None,
                        rarity=project_rarity,
                        serial_prefix=serial_prefix,
                        weight_permille=RARITY_WEIGHTS[project_rarity] // count,
                        artwork_key=card["card_images"][0].get("image_url"),
                        external_card_id=str(card["id"]),
                        card_type=card.get("humanReadableCardType") or card.get("type"),
                        frame_type=card.get("frameType"),
                        market_rarity=market_rarity,
                        set_code=set_code,
                        source_url=card.get("ygoprodeck_url"),
                    ))
                    changed += 1
                card_index += 1
        db.commit()
    print(f"Yu-Gi-Oh collector seed complete: cards={len(selected)}, changes={changed}")
    return changed


if __name__ == "__main__":
    main()
