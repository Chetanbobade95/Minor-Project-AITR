"""
Authentication, Password Hashing (scrypt), Signed Session Tokens (HMAC-SHA256),
Role-Based Access Control (Admin / Doctor), and Audit Logging.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import AuditLogDB, UserDB, get_db

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL_SECRET_FILE = os.path.join(BASE_DIR, ".local_auth_secret")
TOKEN_TTL_SECONDS = int(os.getenv("AUTH_TOKEN_TTL_SECONDS", str(8 * 3600)))

security_scheme = HTTPBearer(auto_error=False)


def _get_secret_key() -> bytes:
    env_secret = os.getenv("AUTH_SECRET_KEY", "").strip()
    if env_secret:
        return env_secret.encode("utf-8")
    if os.getenv("DATABASE_URL", "").strip().startswith("postgres"):
        print("[AUTH] WARNING: AUTH_SECRET_KEY is not set; sessions will reset across container restarts.")
    if os.path.exists(LOCAL_SECRET_FILE):
        with open(LOCAL_SECRET_FILE, "r", encoding="utf-8") as f:
            val = f.read().strip()
            if val:
                return val.encode("utf-8")
    generated = secrets.token_hex(32)
    with open(LOCAL_SECRET_FILE, "w", encoding="utf-8") as f:
        f.write(generated)
    return generated.encode("utf-8")


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
    return f"scrypt${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt_b64, digest_b64 = stored_hash.split("$", 2)
        if scheme != "scrypt":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(digest_b64)
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(s: str) -> bytes:
    pad = "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode((s + pad).encode("ascii"))


def create_access_token(user: UserDB) -> Dict[str, Any]:
    now = int(time.time())
    exp = now + TOKEN_TTL_SECONDS
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps({
            "sub": user.username,
            "uid": user.id,
            "role": user.role,
            "patient_id": user.patient_id,
            "name": user.full_name,
            "iat": now,
            "exp": exp,
        }).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(_get_secret_key(), signing_input, hashlib.sha256).digest()
    token = f"{header}.{payload}.{_b64url_encode(sig)}"
    return {"access_token": token, "token_type": "bearer", "expires_in": TOKEN_TTL_SECONDS, "expires_at": exp}


def decode_access_token(token: str) -> Dict[str, Any]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Invalid token format")
        header, payload, sig_b64 = parts
        signing_input = f"{header}.{payload}".encode("ascii")
        expected_sig = hmac.new(_get_secret_key(), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Invalid token signature")
        claims = json.loads(_b64url_decode(payload).decode("utf-8"))
        if int(claims.get("exp", 0)) < int(time.time()):
            raise ValueError("Token expired")
        return claims
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication required ({exc})",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> UserDB:
    if not creds or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token. Please sign in.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    claims = decode_access_token(creds.credentials)
    user = db.query(UserDB).filter(UserDB.username == claims.get("sub")).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is inactive or no longer exists.",
        )
    return user


def require_role(*roles: str):
    def _dep(user: UserDB = Depends(get_current_user)) -> UserDB:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {', '.join(roles)}",
            )
        return user
    return _dep


def assert_patient_access(current_user: UserDB, patient_id: Optional[str]):
    """Enforce strict record ownership for Patient accounts."""
    if current_user.role == "Patient":
        if not current_user.patient_id or patient_id != current_user.patient_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: patients can only access their own health records.",
            )


def log_audit(
    db: Session,
    actor: UserDB,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    details: str = "",
):
    """Record security/clinical action without leaking sensitive medical values."""
    db.add(
        AuditLogDB(
            actor_username=actor.username,
            actor_role=actor.role,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            details=details,
        )
    )


def ensure_configured_users(db: Session):
    """
    Create or sync initial bootstrap accounts from environment variables.
    Normalizes usernames to lowercase and skips unresolved placeholder values.
    """
    accounts = [
        (
            os.getenv("SEED_ADMIN_USERNAME", "admin"),
            os.getenv("SEED_ADMIN_PASSWORD", "").strip(),
            "System Administrator",
            "Admin",
            None,
        ),
        (
            os.getenv("SEED_DOCTOR_USERNAME", "doctor"),
            os.getenv("SEED_DOCTOR_PASSWORD", "").strip(),
            "Dr. Clinical Reviewer",
            "Doctor",
            None,
        ),
        (
            os.getenv("SEED_PATIENT_USERNAME", "patient"),
            os.getenv("SEED_PATIENT_PASSWORD", "").strip(),
            "Riya Sharma",
            "Patient",
            os.getenv("SEED_PATIENT_ID", "P001"),
        ),
    ]
    sync_existing = os.getenv("SYNC_SEED_PASSWORDS", "true").lower() == "true"
    created = []
    synced = []
    for raw_uname, pw, fname, role, pid in accounts:
        uname = (raw_uname or "").strip().lower()
        if not uname or not pw:
            continue
        if pw.startswith(("change_me_", "replace_with_")):
            print(f"[AUTH] WARNING: Seed password for '{uname}' uses an unresolved placeholder; skipping.")
            continue
        existing = db.query(UserDB).filter(UserDB.username == uname).first()
        if existing:
            if sync_existing and (not verify_password(pw, existing.password_hash) or not existing.is_active):
                existing.password_hash = hash_password(pw)
                existing.is_active = True
                synced.append(uname)
            continue
        db.add(UserDB(
            username=uname,
            full_name=fname,
            role=role,
            patient_id=pid,
            preferred_language="en",
            password_hash=hash_password(pw),
        ))
        created.append(uname)
    if created or synced:
        db.commit()
        if created:
            print(f"[AUTH] Seeded configured accounts: {', '.join(created)}")
        if synced:
            print(f"[AUTH] Synced password hash from env for seed accounts: {', '.join(synced)}")
