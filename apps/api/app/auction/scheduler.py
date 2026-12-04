from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import select

from app.db.models.marketplace import AuctionRoom
from app.db.session import get_session_factory
from app.auction.router import process_auction_room_tick

logger = logging.getLogger(__name__)


def tick_active_rooms_once() -> None:
    session_factory = get_session_factory()
    with session_factory() as db:
        room_ids = db.execute(
            select(AuctionRoom.id).where(AuctionRoom.status.in_(("scheduled", "live")))
        ).scalars().all()

    for room_id in room_ids:
        try:
            with session_factory() as db:
                process_auction_room_tick(db, room_id, datetime.now(timezone.utc))
        except Exception:
            logger.exception("Failed to process auction room %s", room_id)


async def run_auction_room_scheduler() -> None:
    while True:
        try:
            await asyncio.to_thread(tick_active_rooms_once)
        except Exception:
            logger.exception("Auction room scheduler iteration failed")
        await asyncio.sleep(1)
