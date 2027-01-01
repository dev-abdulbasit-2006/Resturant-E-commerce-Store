import re

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.db import engine
from app.ratelimit import rate_limiter
from app.routes import account, admin, analytics, orders, payments, people, public, visit

app = FastAPI(title="Restaurant API")
origins = [o.strip().rstrip("/") for o in settings.cors_origins.split(",") if o.strip()]
# Netlify also serves every deploy at https://<id>--<site>.netlify.app
sites = [re.escape(o[8:-12]) for o in origins if o.startswith("https://") and o.endswith(".netlify.app")]
previews = rf"https://[a-z0-9-]+--({'|'.join(sites)})\.netlify\.app" if sites else None
app.middleware("http")(rate_limiter(settings.rate_limit_per_minute, settings.client_ip_header))
app.add_middleware(CORSMiddleware,  # added last so it also wraps 429 responses
                   allow_origins=origins, allow_origin_regex=previews,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                   allow_headers=["Authorization", "Content-Type"])
for router in (public.router, account.router, admin.router, orders.router, people.router, payments.router, analytics.router, visit.router):
    app.include_router(router, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/db")
def health_db():
    """For the scheduled ping: keeps both the API and the database awake."""
    with engine.connect() as connection:
        connection.execute(text("select 1"))
    return {"status": "ok"}
