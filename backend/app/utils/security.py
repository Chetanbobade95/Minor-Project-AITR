"""
Security utilities: bcrypt password hashing, JWT authentication, and RBAC dependencies.
"""

from datetime import datetime, timedelta, timezone
from typing import Optional
import base64
import hashlib
import hmac
import logging
import os
import secrets

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.database import get_db, UserDB

logger = logging.getLogger("medipredict.security")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "10080"))
GOOGLE_JWKS_URL = os.getenv("GOOGLE_JWKS_URL", "https://www.googleapis.com/oauth2/v3/certs").strip()

_google_jwk_client: Optional[jwt.PyJWKClient] = None
_google_jwk_url_cached: Optional[str] = None

_EPHEMERAL_DEV_SECRET = secrets.token_urlsafe(32)


def _get_jwt_secret() -> str:
    secret = (os.getenv("JWT_SECRET_KEY") or os.getenv("AUTH_SECRET_KEY") or "").strip()
    if not secret:
        logger.warning(
            "JWT_SECRET_KEY/AUTH_SECRET_KEY not set in environment; using ephemeral dev secret for this process."
        )
        return _EPHEMERAL_DEV_SECRET
    return secret


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password:
        return False
    if hashed_password.startswith("scrypt$"):
        try:
            _, salt_b64, digest_b64 = hashed_password.split("$", 2)
            salt = base64.b64decode(salt_b64)
            expected = base64.b64decode(digest_b64)
            actual = hashlib.scrypt(plain_password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
            return hmac.compare_digest(actual, expected)
        except Exception:
            return False
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def create_access_token(user: UserDB, expires_minutes: Optional[int] = None) -> str:
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=expires_minutes or ACCESS_TOKEN_EXPIRE_MINUTES
    )
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "exp": expire,
    }
    return jwt.encode(payload, _get_jwt_secret(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(token, _get_jwt_secret(), algorithms=[ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )


def verify_google_id_token(credential: str) -> dict:
    """
    Verify a Google Identity Services ID token (RS256 JWT) using Google's JWKS.
    Validates signature, audience, issuer, expiration, and email verification.
    """
    global _google_jwk_client, _google_jwk_url_cached
    client_id = (os.getenv("GOOGLE_CLIENT_ID") or "").strip()
    if not client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).",
        )
    jwks_url = (os.getenv("GOOGLE_JWKS_URL") or GOOGLE_JWKS_URL).strip()
    if _google_jwk_client is None or _google_jwk_url_cached != jwks_url:
        _google_jwk_client = jwt.PyJWKClient(jwks_url, cache_keys=True, lifespan=3600)
        _google_jwk_url_cached = jwks_url

    try:
        signing_key = _google_jwk_client.get_signing_key_from_jwt(credential)
        payload = jwt.decode(
            credential,
            signing_key.key,
            algorithms=["RS256"],
            audience=client_id,
            options={"require": ["exp", "sub", "email"]},
        )
    except HTTPException:
        raise
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google sign-in token expired. Please try again.")
    except Exception as exc:
        logger.warning("Google ID token verification failed: %s", exc)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google authentication credential.")

    iss = payload.get("iss")
    if iss not in ("https://accounts.google.com", "accounts.google.com"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Untrusted Google token issuer.")
    if payload.get("email_verified") is not True:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Google email address is not verified.")

    return payload


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[UserDB]:
    if credentials is None or not credentials.credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub")
    if not user_id:
        return None
    user = db.query(UserDB).filter(UserDB.id == int(user_id), UserDB.is_active == True).first()  # noqa: E712
    return user


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> UserDB:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload.")
    user = db.query(UserDB).filter(UserDB.id == int(user_id), UserDB.is_active == True).first()  # noqa: E712
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account not found or inactive.")
    return user


def require_roles(*allowed_roles: str):
    def _role_checker(current_user: UserDB = Depends(get_current_user)) -> UserDB:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient permissions. Required role: {', '.join(allowed_roles)}.",
            )
        return current_user
    return _role_checker
