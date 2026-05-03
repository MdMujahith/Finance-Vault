"""routes/investments.py — async, Ruff-clean, with Auto-Updating Prices & Smart Buy Price"""
import datetime
import time
import asyncio
from typing import Optional

import yfinance as yf
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, field_validator

import models
from .auth import get_current_user
from database import get_db

router = APIRouter()

# ══════════════════════════════════════════════════════════════════════
# LIVE PRICE CACHE SYSTEM
# ══════════════════════════════════════════════════════════════════════
PRICE_CACHE = {}
CACHE_TTL = 300  # 5 minutes cache to prevent Yahoo blocks

def fetch_price_sync(ticker: str) -> float | None:
    try:
        t = yf.Ticker(ticker)
        price = t.info.get("currentPrice") or t.info.get("regularMarketPrice") or t.info.get("navPrice")
        if price is None:
            price = getattr(t.fast_info, "last_price", None)
        return price
    except Exception:
        return None

async def get_live_price(ticker: str) -> float | None:
    if not ticker:
        return None
        
    now = time.time()
    if ticker in PRICE_CACHE:
        if now - PRICE_CACHE[ticker]["timestamp"] < CACHE_TTL:
            return PRICE_CACHE[ticker]["price"]
            
    price = await asyncio.to_thread(fetch_price_sync, ticker)
    
    if price is not None:
        PRICE_CACHE[ticker] = {"price": price, "timestamp": now}
    return price

# ══════════════════════════════════════════════════════════════════════
# PYDANTIC SCHEMAS
# ══════════════════════════════════════════════════════════════════════
class InvestmentCreate(BaseModel):
    name: str
    ticker: Optional[str] = None
    asset_type: str
    platform: Optional[str] = None
    quantity: float
    buy_price: Optional[float] = None  # Now Optional!
    current_price: Optional[float] = None  
    risk_rating: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("quantity")
    @classmethod
    def must_be_positive(cls, v):
        if v <= 0:
            raise ValueError("Quantity must be greater than 0")
        return v
        
    @field_validator("buy_price", "current_price")
    @classmethod
    def price_must_be_positive(cls, v):
        if v is not None and v <= 0:
            raise ValueError("Price must be greater than 0")
        return v

class InvestmentUpdate(BaseModel):
    name: Optional[str] = None
    ticker: Optional[str] = None
    asset_type: Optional[str] = None
    platform: Optional[str] = None
    quantity: Optional[float] = None
    buy_price: Optional[float] = None
    current_price: Optional[float] = None
    risk_rating: Optional[str] = None
    notes: Optional[str] = None

class InvestmentOut(BaseModel):
    id: int
    name: str
    ticker: Optional[str]
    asset_type: str
    platform: Optional[str]
    quantity: float
    buy_price: float
    current_price: float
    invested_value: float
    current_value: float
    gain_loss: float
    gain_loss_pct: float
    is_profit: bool
    risk_rating: Optional[str]
    notes: Optional[str]
    date_added: datetime.datetime

    class Config:
        from_attributes = True

def _enrich(inv: models.Investment) -> InvestmentOut:
    # 🔧 FIX: Cast all Decimals to float before multiplying!
    q = float(inv.quantity)
    bp = float(inv.buy_price)
    cp = float(inv.current_price)

    invested = round(q * bp, 2)
    current  = round(q * cp, 2)
    gl       = round(current - invested, 2)
    
    return InvestmentOut(
        id=inv.id,
        name=inv.name,
        ticker=inv.ticker,
        asset_type=inv.asset_type,
        platform=inv.platform,
        quantity=q,
        buy_price=bp,
        current_price=cp,
        invested_value=invested,
        current_value=current,
        gain_loss=gl,
        gain_loss_pct=round((gl / invested) * 100, 2) if invested else 0.0,
        is_profit=gl >= 0,
        risk_rating=inv.risk_rating,
        notes=inv.notes,
        date_added=inv.date_added,
    )

# ══════════════════════════════════════════════════════════════════════
# ROUTES
# ══════════════════════════════════════════════════════════════════════
@router.get("/investments", response_model=list[InvestmentOut])
async def get_investments(skip: int = 0, limit: int = 100, db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    q = select(models.Investment).where(
        models.Investment.user_id == current_user.id,
        models.Investment.is_deleted == False # ✨ NEW: Filter out soft-deleted
    ).order_by(models.Investment.date_added.asc()).offset(skip).limit(limit)
    rows = (await db.execute(q)).scalars().all()

    changed = False
    for inv in rows:
        if inv.ticker:
            live_price = await get_live_price(inv.ticker)
            # 🔧 FIX: Cast inv.current_price to float here!
            if live_price is not None and round(live_price, 2) != round(float(inv.current_price), 2):
                inv.current_price = live_price
                inv.updated_at = datetime.datetime.utcnow()
                changed = True
                
    if changed:
        await db.commit()

    return [_enrich(r) for r in rows]

@router.post("/investments", response_model=InvestmentOut, status_code=status.HTTP_201_CREATED)
async def create_investment(data: InvestmentCreate, db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    curr_price = data.current_price
    
    if data.ticker:
        live_price = await get_live_price(data.ticker)
        if live_price is not None:
            curr_price = live_price
            
    b_price = data.buy_price
    # If user left buy_price blank, use the live price
    if b_price is None:
        b_price = curr_price 
        
    # If user left current_price blank and we couldn't fetch it, fallback to buy price
    if curr_price is None:
        curr_price = b_price
        
    if b_price is None or curr_price is None:
        raise HTTPException(400, "Could not auto-fetch price. Please manually enter a Buy Price.")

    inv = models.Investment(
        user_id=current_user.id, name=data.name, ticker=data.ticker,
        asset_type=data.asset_type, platform=data.platform, quantity=data.quantity,
        buy_price=b_price, current_price=curr_price,
        risk_rating=data.risk_rating, notes=data.notes,
        date_added=datetime.datetime.utcnow(),
    )
    db.add(inv)
    await db.commit()
    await db.refresh(inv)
    return _enrich(inv)

@router.put("/investments/{inv_id}", response_model=InvestmentOut)
async def update_investment(inv_id: int, data: InvestmentUpdate, db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    result = await db.execute(select(models.Investment).where(
        models.Investment.id == inv_id, 
        models.Investment.user_id == current_user.id,
        models.Investment.is_deleted == False # ✨ NEW: Ensure not deleted
    ))
    inv = result.scalar_one_or_none()
    if not inv: raise HTTPException(404, "Investment not found")
        
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(inv, field, value)

    if data.ticker:
        live_price = await get_live_price(data.ticker)
        if live_price is not None:
            inv.current_price = live_price

    inv.updated_at = datetime.datetime.utcnow()
    await db.commit()
    await db.refresh(inv)
    return _enrich(inv)

@router.patch("/investments/{inv_id}/price", response_model=InvestmentOut)
async def update_price(inv_id: int, current_price: float, db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if current_price <= 0: raise HTTPException(422, "Price must be > 0")
    result = await db.execute(select(models.Investment).where(
        models.Investment.id == inv_id, 
        models.Investment.user_id == current_user.id,
        models.Investment.is_deleted == False # ✨ NEW: Ensure not deleted
    ))
    inv = result.scalar_one_or_none()
    if not inv: raise HTTPException(404, "Investment not found")
    inv.current_price = current_price
    inv.updated_at = datetime.datetime.utcnow()
    await db.commit()
    await db.refresh(inv)
    return _enrich(inv)

@router.get("/investments/summary")
async def investments_summary(db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    q = select(models.Investment).where(
        models.Investment.user_id == current_user.id,
        models.Investment.is_deleted == False # ✨ NEW: Filter out soft-deleted
    )
    rows = (await db.execute(q)).scalars().all()

    changed = False
    for inv in rows:
        if inv.ticker:
            live_price = await get_live_price(inv.ticker)
            # 🔧 FIX: Cast inv.current_price to float here!
            if live_price is not None and round(live_price, 2) != round(float(inv.current_price), 2):
                inv.current_price = live_price
                changed = True
    if changed:
        await db.commit()

    # 🔧 FIX: Cast all variables to float before doing math!
    total_invested = sum(float(r.quantity) * float(r.buy_price) for r in rows)
    total_current  = sum(float(r.quantity) * float(r.current_price) for r in rows)
    gl = total_current - total_invested
    
    by_type: dict = {}
    for r in rows:
        by_type[r.asset_type] = by_type.get(r.asset_type, 0) + float(r.quantity) * float(r.current_price)
        
    return {
        "total_invested": round(total_invested, 2), "total_current":  round(total_current, 2),
        "gain_loss": round(gl, 2), "gain_loss_pct": round((gl / total_invested) * 100, 2) if total_invested else 0.0,
        "is_profit": gl >= 0, "count": len(rows),
        "by_type": {k: round(v, 2) for k, v in by_type.items()},
    }

@router.delete("/investments/{inv_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_investment(
    inv_id: int, 
    db: AsyncSession = Depends(get_db), 
    current_user: models.User = Depends(get_current_user)
):
    # Find the specific investment belonging to the current user
    result = await db.execute(
        select(models.Investment).where(
            models.Investment.id == inv_id, 
            models.Investment.user_id == current_user.id,
            models.Investment.is_deleted == False # ✨ NEW: Ensure not already deleted
        )
    )
    inv = result.scalar_one_or_none()
    
    # If it doesn't exist (or belongs to someone else), throw a 404
    if not inv: 
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Investment not found")
    
    # ✨ NEW: Soft Delete instead of permanent db.delete()
    inv.is_deleted = True
    await db.commit()