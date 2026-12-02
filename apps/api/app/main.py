import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


app = FastAPI(
    title="Hype2Hand API",
    version="0.1.0",
    description="API starter for the Hype2Hand marketplace.",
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


@app.get("/api/v1", tags=["meta"])
def api_root() -> dict[str, str]:
    return {
        "name": "Hype2Hand API",
        "version": "v1",
        "docs": "/docs",
    }