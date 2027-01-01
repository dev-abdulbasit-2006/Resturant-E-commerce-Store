"""Checks Supabase access tokens. The role always comes from our database, never from the token."""
import logging
import uuid
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import Profile

Db = Annotated[Session, Depends(get_db)]
bearer = HTTPBearer(auto_error=False)


def issuer() -> str:
    return f"{settings.supabase_url.rstrip('/')}/auth/v1"


@lru_cache
def jwks_client() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{issuer()}/.well-known/jwks.json", cache_keys=True)


def current_user(db: Db, cred: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> Profile:
    denied = HTTPException(401, "Please sign in again.", headers={"WWW-Authenticate": "Bearer"})
    if not cred:
        raise denied
    try:
        key = jwks_client().get_signing_key_from_jwt(cred.credentials).key
        claims = jwt.decode(cred.credentials, key, algorithms=["ES256", "RS256"], audience="authenticated",
                            issuer=issuer(), leeway=30, options={"require": ["exp", "sub"]})
        user_id = uuid.UUID(claims["sub"])
    except jwt.exceptions.PyJWKClientConnectionError:
        raise HTTPException(503, "Login service unavailable. Try again.")
    except (jwt.PyJWTError, ValueError) as error:
        logging.getLogger("uvicorn.error").warning("Login rejected: %s: %s", type(error).__name__, error)
        raise denied
    profile = db.get(Profile, user_id)
    if not profile:
        logging.getLogger("uvicorn.error").warning("Login rejected: no profile row. Run alembic upgrade head.")
        raise denied
    return profile


User = Annotated[Profile, Depends(current_user)]


def require(*roles: str):
    def check(user: User) -> Profile:
        if user.role not in roles:
            raise HTTPException(403, "You do not have permission for this.")
        return user
    return Depends(check)
