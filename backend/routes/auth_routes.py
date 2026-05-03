"""
routes/auth_routes.py — async version

CRITICAL FIX (Audit Finding #2):
✅ Cookie security flags (secure, samesite) are now dynamically set based on
   the ENV environment variable instead of being hardcoded.

CRITICAL FIX (Audit Finding #5):
✅ Added rate limiting (@limiter.limit) to sensitive authentication endpoints
   to prevent brute-force and credential stuffing attacks.
"""
import os
from fastapi import APIRouter, Depends, HTTPException, Response, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import models
from .auth import (
    hash_password, verify_password, create_access_token,
    get_current_user, RegisterRequest, LoginResponse,
    TOKEN_EXPIRE_MINUTES
)
from database import get_db
from limiter import limiter  # CRITICAL FIX: Import rate limiter

router = APIRouter(prefix="/auth", tags=["auth"])


# ── Helper function for environment-based cookie security ──────────────
def _get_cookie_security_flags() -> dict:
    """
    CRITICAL FIX (Audit Finding #2):
    Returns secure cookie configuration based on environment.
    
    Production:  secure=True, samesite="none" (for cross-origin HTTPS)
    Development: secure=False, samesite="lax" (for localhost HTTP)
    """
    is_production = os.getenv("ENV") == "production"
    
    return {
        "secure": is_production,
        "samesite": "none" if is_production else "lax",
    }


# CRITICAL FIX (Audit Finding #5): Added rate limiting (5 requests per minute)
@router.post("/register", response_model=LoginResponse, status_code=201)
@limiter.limit("5/minute")
async def register(
    request: Request,  # Required by SlowAPI for rate limiting
    data: RegisterRequest, 
    response: Response, 
    db: AsyncSession = Depends(get_db)
):
    """
    Register a new user account.
    
    Rate Limited: 5 requests per minute per IP to prevent abuse.
    """
    result = await db.execute(
        select(models.User).where(models.User.email == data.email.lower().strip())
    )
    if result.scalar_one_or_none():
        raise HTTPException(400, detail="An account with that email already exists.")

    user = models.User(
        name=data.name,
        email=data.email.lower().strip(),
        hashed_password=hash_password(data.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    token = create_access_token(user.id)
    
    # CRITICAL FIX (Audit Finding #2): Dynamic cookie security flags
    cookie_flags = _get_cookie_security_flags()
    
    response.set_cookie(
        key="access_token",
        value=f"Bearer {token}",
        httponly=True,
        max_age=TOKEN_EXPIRE_MINUTES * 60,
        expires=TOKEN_EXPIRE_MINUTES * 60,
        **cookie_flags,  # Unpack secure and samesite based on environment
    )

    return LoginResponse(
        access_token=token,
        user_id=user.id, user_name=user.name, user_email=user.email,
    )


# CRITICAL FIX (Audit Finding #5): Added rate limiting (5 requests per minute)
@router.post("/login", response_model=LoginResponse)
@limiter.limit("5/minute")
async def login(
    request: Request,  # Required by SlowAPI for rate limiting
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """
    Authenticate user and issue JWT token.
    
    Rate Limited: 5 requests per minute per IP to prevent brute-force attacks.
    """
    result = await db.execute(
        select(models.User).where(models.User.email == form_data.username.lower().strip())
    )
    user = result.scalar_one_or_none()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    token = create_access_token(user.id)
    
    # CRITICAL FIX (Audit Finding #2): Dynamic cookie security flags
    cookie_flags = _get_cookie_security_flags()
    
    response.set_cookie(
        key="access_token",
        value=f"Bearer {token}",
        httponly=True,
        max_age=TOKEN_EXPIRE_MINUTES * 60,
        expires=TOKEN_EXPIRE_MINUTES * 60,
        **cookie_flags,  # Unpack secure and samesite based on environment
    )

    return LoginResponse(
        access_token=token,
        user_id=user.id, user_name=user.name, user_email=user.email,
    )


@router.get("/me")
async def me(current_user: models.User = Depends(get_current_user)):
    """Get current authenticated user information."""
    return {"id": current_user.id, "name": current_user.name, "email": current_user.email}


@router.post("/logout")
async def logout(response: Response):
    """
    Logout user by deleting the HttpOnly cookie.
    
    Note: Cookie deletion flags must match the flags used when setting the cookie.
    """
    cookie_flags = _get_cookie_security_flags()
    
    response.delete_cookie(
        key="access_token",
        **cookie_flags,  # Must match the original cookie flags
    )
    return {"message": "Logged out successfully"}