"""routes/assets.py — async, Ruff-clean"""
import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, field_validator

import models
from .auth import get_current_user
from database import get_db

router = APIRouter()


class AssetCreate(BaseModel):
    name: str
    category: str
    purchase_value: float
    current_value: float

    @field_validator("purchase_value", "current_value")
    @classmethod
    def not_negative(cls, v):
        if v < 0:
            raise ValueError("Value cannot be negative")
        return v


class AssetUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    purchase_value: Optional[float] = None
    current_value: Optional[float] = None


class AssetOut(BaseModel):
    id: int
    name: str
    category: str
    purchase_value: float
    current_value: float
    gain_loss: float
    date_added: Optional[datetime.datetime]

    class Config:
        from_attributes = True


def _enrich(a: models.Asset) -> AssetOut:
    # 🔧 Cast to float to safely handle the new SQLAlchemy Numeric types
    pv = float(a.purchase_value)
    cv = float(a.current_value)
    return AssetOut(
        id=a.id,
        name=a.name,
        category=a.category,
        purchase_value=pv,
        current_value=cv,
        gain_loss=round(cv - pv, 2),
        date_added=a.date_added,
    )


@router.get("/assets", response_model=list[AssetOut])
async def get_assets(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = (
        select(models.Asset)
        .where(
            models.Asset.user_id == current_user.id,
            models.Asset.is_deleted == False  # ✨ NEW: Filter out deleted assets
        )
        .order_by(models.Asset.date_added.desc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(q)
    return [_enrich(r) for r in result.scalars().all()]


@router.post("/assets", response_model=AssetOut, status_code=status.HTTP_201_CREATED)
async def create_asset(
    data: AssetCreate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    asset = models.Asset(
        user_id=current_user.id,
        name=data.name,
        category=data.category,
        purchase_value=data.purchase_value,
        current_value=data.current_value,
        date_added=datetime.datetime.utcnow(),
    )
    db.add(asset)
    await db.commit()
    await db.refresh(asset)
    return _enrich(asset)


@router.put("/assets/{asset_id}", response_model=AssetOut)
async def update_asset(
    asset_id: int,
    data: AssetUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.Asset).where(
            models.Asset.id == asset_id,
            models.Asset.user_id == current_user.id,
            models.Asset.is_deleted == False  # ✨ NEW: Ensure it's not deleted
        )
    )
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(404, "Asset not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(asset, field, value)
    await db.commit()
    await db.refresh(asset)
    return _enrich(asset)


@router.delete("/assets/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_asset(
    asset_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.Asset).where(
            models.Asset.id == asset_id,
            models.Asset.user_id == current_user.id,
            models.Asset.is_deleted == False  # ✨ NEW: Ensure it's not already deleted
        )
    )
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(404, "Asset not found")
        
    # ✨ NEW: Soft Delete instead of db.delete(asset)
    asset.is_deleted = True
    await db.commit()


@router.get("/total_assets")
async def get_total_assets(
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(func.sum(models.Asset.current_value))
        .where(
            models.Asset.user_id == current_user.id,
            models.Asset.is_deleted == False  # ✨ NEW: Filter out deleted assets from total
        )
    )
    total = result.scalar_one() or 0.0
    return {"total_assets": round(float(total), 2)}