import asyncio
from contextlib import asynccontextmanager
import logging
import os

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import check_database_connection
from app.blindbox.router import router as blindbox_router
from app.auction.router import router as auction_router
from app.identity.auth import router as identity_router
from app.admin.router import router as admin_router
from app.workflows.router import router as workflows_router
from app.shopping.router import router as shopping_router
from app.storefront.router import router as storefront_router
from app.auction.scheduler import run_auction_room_scheduler


load_dotenv()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    scheduler_task = None
    if os.getenv("AUCTION_SCHEDULER_ENABLED", "false").strip().lower() == "true":
        scheduler_task = asyncio.create_task(run_auction_room_scheduler())
        logger.info("Auction room scheduler enabled")
    try:
        yield
    finally:
        if scheduler_task is not None:
            scheduler_task.cancel()
            try:
                await scheduler_task
            except asyncio.CancelledError:
                pass

app = FastAPI(
    title="Hype2Hand API",
    version="0.1.0",
    description="API starter for the Hype2Hand marketplace.",
    lifespan=lifespan,
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "hype2hand-api"}


@app.get("/health/ready", tags=["health"])
def readiness_check() -> dict[str, str]:
    try:
        check_database_connection()
    except (RuntimeError, SQLAlchemyError) as error:
        raise HTTPException(status_code=503, detail="database is not ready") from error
    return {"status": "ready", "service": "hype2hand-api", "database": "ok"}


@app.get("/api/v1", tags=["meta"])
def api_root() -> dict[str, str]:
    return {
        "name": "Hype2Hand API",
        "version": "v1",
        "docs": "/docs",
    }


app.include_router(blindbox_router)
app.include_router(auction_router)
app.include_router(identity_router)
app.include_router(admin_router)
app.include_router(workflows_router)
app.include_router(shopping_router)
app.include_router(storefront_router)