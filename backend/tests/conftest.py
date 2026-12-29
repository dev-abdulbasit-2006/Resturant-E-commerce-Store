from app.config import settings

settings.rate_limit_per_minute = 10_000  # read before app.main builds the limiter
