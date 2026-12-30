"""Password hashing and stateful SQLite session token helpers for user isolation."""

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
from typing import Optional

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.models import UserPublic


_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_DKLEN = 32
_SESSION_TTL_DAYS = 30

_bearer_scheme = HTTPBearer(auto_error=False)


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


def session_expiry_iso(days: int = _SESSION_TTL_DAYS) -> str:
    """Return future UTC expiry timestamp for a newly issued session token."""
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def hash_password(password: str) -> str:
    """Hash a plaintext password using salted scrypt."""
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
    )
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored scrypt digest in constant time."""
    try:
        scheme, n_s, r_s, p_s, salt_hex, digest_hex = stored_hash.split("$")
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=int(n_s),
            r=int(r_s),
            p=int(p_s),
            dklen=len(expected),
        )
        return hmac.compare_digest(derived, expected)
    except Exception:
        return False


def verify_dummy_password(password: str) -> None:
    """Perform an equivalent scrypt computation when a login email does not exist."""
    hashlib.scrypt(
        password.encode("utf-8"),
        salt=b"briefready-timing-salt",
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
    )


def generate_session_token() -> tuple[str, str]:
    """Generate a high-entropy bearer token and its SHA-256 storage hash."""
    raw_token = f"br_{secrets.token_urlsafe(32)}"
    return raw_token, hash_session_token(raw_token)


def hash_session_token(raw_token: str) -> str:
    """Return SHA-256 hex digest of a bearer session token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> UserPublic:
    """Resolve and validate the authenticated user from the Authorization Bearer token."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please log in to access your private workspace.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token_hash = hash_session_token(credentials.credentials.strip())
    repo = request.app.state.repository
    user = repo.get_user_by_session_token(token_hash, now_iso=utc_now_iso())
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Your session has expired or is invalid. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user
