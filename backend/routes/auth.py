"""
auth.py  (async version)
─────────────────────────
• JWT creation & verification
• Password hashing (bcrypt via passlib)
• get_current_user — now async, uses AsyncSession
• Strict SECRET_KEY validation added for production security
• Updated to support HttpOnly Cookies for authentication

CRITICAL FIX (Audit Finding #3):
✅ Enhanced SECRET_KEY validation to catch the actual .env placeholder
   "put-a-very-long-and-random-secret-string-here" in addition to
   the generic "CHANGE_ME_IN_PRODUCTION" placeholder.
"""
import os
import sys
from datetime import datetime, timedelta

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import models
from database import get_db

# ── Config ─────────────────────────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY")

# CRITICAL FIX (Audit Finding #3): Enhanced secret key validation
# Blacklist both generic and actual .env placeholders
INSECURE_SECRETS = [
    "CHANGE_ME_IN_PRODUCTION",
    "put-a-very-long-and-random-secret-string-here",
    "put-a-very-lg-and-random-secret-string-here",  # Typo variant from .env
]

if not SECRET_KEY or SECRET_KEY in INSECURE_SECRETS:
    print(
        "╔═══════════════════════════════════════════════════════════════╗\n"
        "║ FATAL ERROR: Insecure or Missing SECRET_KEY                  ║\n"
        "║                                                               ║\n"
        "║ Your SECRET_KEY is either missing or uses a placeholder      ║\n"
        "║ value. This is a CRITICAL SECURITY VULNERABILITY.            ║\n"
        "║                                                               ║\n"
        "║ ACTION REQUIRED:                                              ║\n"
        "║ 1. Generate a secure random key (32+ characters):            ║\n"
        "║    python -c 'import secrets; print(secrets.token_hex(32))'  ║\n"
        "║ 2. Set it in your .env file:                                 ║\n"
        "║    SECRET_KEY=your_generated_key_here                        ║\n"
        "║ 3. NEVER commit .env to version control                      ║\n"
        "╚═══════════════════════════════════════════════════════════════╝",
        file=sys.stderr
    )
    sys.exit(1)

ALGORITHM            = "HS256"
TOKEN_EXPIRE_MINUTES = 60 * 24 * 7   # 7 days

# ── Helpers ────────────────────────────────────────────────────────────
pwd_context   = CryptContext(schemes=["bcrypt"], deprecated="auto")
# Set auto_error=False so it doesn't immediately reject requests without a header
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(user_id: int) -> str:
    expire  = datetime.utcnow() + timedelta(minutes=TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


# ── Async dependency ───────────────────────────────────────────────────
async def get_current_user(
    request: Request,
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> models.User:
    _401 = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token. Please log in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    # SECURITY FIX: Try to get token from HttpOnly cookie first. 
    # Fallback to the Authorization header (token) for Swagger UI support.
    cookie_token = request.cookies.get("access_token")
    actual_token = cookie_token or token
    
    if not actual_token:
        raise _401

    try:
        # Remove "Bearer " prefix if it accidentally got stored in the cookie
        if actual_token.startswith("Bearer "):
            actual_token = actual_token.split(" ")[1]
            
        payload = jwt.decode(actual_token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub", 0))
        if not user_id:
            raise _401
    except (JWTError, ValueError):
        raise _401

    result = await db.execute(select(models.User).where(models.User.id == user_id))
    user   = result.scalar_one_or_none()
    if user is None:
        raise _401
    return user


# ── Pydantic schemas ────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    name:     str
    email:    str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type:   str = "bearer"
    user_id:      int
    user_name:    str
    user_email:   str