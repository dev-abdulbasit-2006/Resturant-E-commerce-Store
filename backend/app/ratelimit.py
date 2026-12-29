"""In-memory limit per IP address. Enough for one server; it resets on restart."""
import time
from collections import defaultdict, deque

from fastapi import Request
from fastapi.responses import JSONResponse


def rate_limiter(limit: int, ip_header: str = ""):
    hits: dict[str, deque] = defaultdict(deque)

    async def middleware(request: Request, call_next):
        if request.url.path.startswith("/health") or request.method == "OPTIONS":
            return await call_next(request)
        now = time.monotonic()
        if len(hits) > 10_000:
            hits.clear()
        ip = request.headers.get(ip_header) if ip_header else None
        recent = hits[ip or (request.client.host if request.client else "unknown")]
        while recent and now - recent[0] > 60:
            recent.popleft()
        if len(recent) >= limit:
            return JSONResponse({"detail": "Too many requests. Wait a minute."}, 429, {"Retry-After": "60"})
        recent.append(now)
        return await call_next(request)

    return middleware
