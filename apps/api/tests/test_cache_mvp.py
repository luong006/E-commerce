from app.core.cache import CacheAdapter


def test_cache_without_redis_is_fail_open(monkeypatch):
    monkeypatch.delenv("REDIS_URL", raising=False)
    cache = CacheAdapter()
    assert cache.get_json("unknown") is None
    cache.set_json("key", {"ok": True}, ttl_seconds=30)
    cache.delete("key")


def test_cache_json_helpers_handle_unavailable_redis(monkeypatch):
    monkeypatch.setenv("REDIS_URL", "redis://127.0.0.1:1")
    cache = CacheAdapter()
    assert cache.get_json("key") is None
    cache.set_json("key", {"ok": True}, ttl_seconds=30)
