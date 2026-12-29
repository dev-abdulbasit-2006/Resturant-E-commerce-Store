from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings, sqlalchemy_url

engine = create_engine(sqlalchemy_url(settings.database_url), pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db():
    with SessionLocal() as session:
        yield session
