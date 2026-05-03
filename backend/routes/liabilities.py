"""routes/liabilities.py — async, Ruff-clean"""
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


class LiabilityCreate(BaseModel):
    name: str
    category: str
    value: float

    @field_validator("value")
    @classmethod
    def not_negative(cls, v):
        if v < 0:
            raise ValueError("Value cannot be negative")
        return v


class LiabilityUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    value: Optional[float] = None


class LiabilityOut(BaseModel):
    id: int
    name: str
    category: str
    value: float
    date_added: Optional[datetime.datetime]

    class Config:
        from_attributes = True


def _enrich(l: models.Liability) -> LiabilityOut:
    # 🔧 FIX: Safely cast the database Decimal to a float
    return LiabilityOut(
        id=l.id,
        name=l.name,
        category=l.category,
        value=float(l.value),
        date_added=l.date_added,
    )


@router.get("/liabilities", response_model=list[LiabilityOut])
async def get_liabilities(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = (
        select(models.Liability)
        .where(
            models.Liability.user_id == current_user.id,
            models.Liability.is_deleted == False  # ✨ NEW: Filter out soft-deleted
        )
        .order_by(models.Liability.date_added.desc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(q)
    return [_enrich(r) for r in result.scalars().all()]


@router.post("/liabilities", response_model=LiabilityOut, status_code=status.HTTP_201_CREATED)
async def create_liability(
    data: LiabilityCreate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    liability = models.Liability(
        user_id=current_user.id,
        name=data.name,
        category=data.category,
        value=data.value,
        date_added=datetime.datetime.utcnow(),
    )
    db.add(liability)
    await db.commit()
    await db.refresh(liability)
    return _enrich(liability)


@router.put("/liabilities/{liability_id}", response_model=LiabilityOut)
async def update_liability(
    liability_id: int,
    data: LiabilityUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.Liability).where(
            models.Liability.id == liability_id,
            models.Liability.user_id == current_user.id,
            models.Liability.is_deleted == False  # ✨ NEW: Ensure not deleted
        )
    )
    liability = result.scalar_one_or_none()
    if not liability:
        raise HTTPException(404, "Liability not found")
        
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(liability, field, value)
        
    await db.commit()
    await db.refresh(liability)
    return _enrich(liability)


@router.delete("/liabilities/{liability_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_liability(
    liability_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.Liability).where(
            models.Liability.id == liability_id,
            models.Liability.user_id == current_user.id,
            models.Liability.is_deleted == False  # ✨ NEW: Ensure not already deleted
        )
    )
    liability = result.scalar_one_or_none()
    if not liability:
        raise HTTPException(404, "Liability not found")
        
    # ✨ NEW: Soft Delete instead of permanent db.delete()
    liability.is_deleted = True
    await db.commit()


@router.get("/total_liabilities")
async def get_total_liabilities(
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(func.sum(models.Liability.value))
        .where(
            models.Liability.user_id == current_user.id,
            models.Liability.is_deleted == False  # ✨ NEW: Filter out soft-deleted from total
        )
    )
    total = result.scalar_one() or 0.0
    # 🔧 FIX: Cast to float to avoid Decimal errors
    return {"total_liabilities": round(float(total), 2)}