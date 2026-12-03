from __future__ import annotations

import json
import os
from functools import lru_cache
from typing import Any


class CacheAdapter:
    def __init__(self) -> None:
        self._redis = None
        url = os.getenv("REDIS_URL", "").strip()
        if url:
            try:
                import redis
                self._redis = redis.Redis.from_url(url, decode_responses=True, socket_connect_timeout=1, socket_timeout=1)
            except Exception:
                self._redis = None

    def get_json(self, key: str) -> Any | None:
        if self._redis is None:
            return None
        try:
            value = self._redis.get(key)
            return json.loads(value) if value else None
        except Exception:
            return None

    def set_json(self, key: str, value: Any, ttl_seconds: int) -> None:
        if self._redis is None:
            return
        try:
            self._redis.setex(key, ttl_seconds, json.dumps(value, ensure_ascii=False, default=str))
        except Exception:
            return

    def delete(self, *keys: str) -> None:
        if self._redis is None:
            return
        try:
            self._redis.delete(*keys)
        except Exception:
            return


@lru_cache(maxsize=1)
def get_cache() -> CacheAdapter:
    return CacheAdapter()
