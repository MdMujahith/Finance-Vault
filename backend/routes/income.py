"""routes/income.py — async, Ruff-clean"""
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


class IncomeCreate(BaseModel):
    name: str
    source_type: str = "salary"
    amount: float
    frequency: str = "monthly"
    month: str
    date: str
    notes: Optional[str] = None

    @field_validator("amount")
    @classmethod
    def must_be_positive(cls, v):
        if v <= 0:
            raise ValueError("Amount must be greater than 0")
        return v

    @field_validator("date")
    @classmethod
    def valid_date(cls, v):
        datetime.date.fromisoformat(v)
        return v


class IncomeUpdate(BaseModel):
    name: Optional[str] = None
    source_type: Optional[str] = None
    amount: Optional[float] = None
    frequency: Optional[str] = None
    month: Optional[str] = None
    date: Optional[str] = None
    notes: Optional[str] = None


class IncomeOut(BaseModel):
    id: int
    name: str
    source_type: str
    amount: float
    frequency: str
    month: str
    date: str
    notes: Optional[str]
    created_at: datetime.datetime

    class Config:
        from_attributes = True


def _enrich(i: models.IncomeSource) -> IncomeOut:
    return IncomeOut(
        id=i.id,
        name=i.name,
        source_type=i.source_type,
        amount=float(i.amount),  # 🔧 FIX: Safely cast Decimal to float
        frequency=i.frequency,
        month=i.date[:7],
        date=i.date,
        notes=i.notes,
        created_at=i.created_at,
    )


@router.get("/income", response_model=list[IncomeOut])
async def get_income(
    month: Optional[str] = None,
    source_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = select(models.IncomeSource).where(
        models.IncomeSource.user_id == current_user.id,
        models.IncomeSource.is_deleted == False  # ✨ NEW: Filter out soft-deleted
    )
    if month:
        q = q.where(models.IncomeSource.date.like(f"{month}%"))
    if source_type:
        q = q.where(models.IncomeSource.source_type == source_type)
        
    q = q.order_by(models.IncomeSource.date.desc()).offset(skip).limit(limit)
    result = await db.execute(q)
    return [_enrich(r) for r in result.scalars().all()]


@router.post("/income", response_model=IncomeOut, status_code=status.HTTP_201_CREATED)
async def create_income(
    data: IncomeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    item = models.IncomeSource(
        user_id=current_user.id,
        name=data.name,
        source_type=data.source_type,
        amount=data.amount,
        frequency=data.frequency,
        month=data.date[:7],
        date=data.date,
        notes=data.notes,
        created_at=datetime.datetime.utcnow(),
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return _enrich(item)


@router.put("/income/{income_id}", response_model=IncomeOut)
async def update_income(
    income_id: int,
    data: IncomeUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.IncomeSource).where(
            models.IncomeSource.id == income_id,
            models.IncomeSource.user_id == current_user.id,
            models.IncomeSource.is_deleted == False  # ✨ NEW: Ensure not deleted
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(404, "Income not found")
        
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(item, field, value)
        
    await db.commit()
    await db.refresh(item)
    return _enrich(item)


@router.delete("/income/{income_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_income(
    income_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.IncomeSource).where(
            models.IncomeSource.id == income_id,
            models.IncomeSource.user_id == current_user.id,
            models.IncomeSource.is_deleted == False  # ✨ NEW: Ensure not already deleted
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(404, "Income not found")
        
    # ✨ NEW: Soft Delete instead of permanent db.delete()
    item.is_deleted = True
    await db.commit()


@router.get("/income/summary")
async def income_summary(
    month: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = select(models.IncomeSource).where(
        models.IncomeSource.user_id == current_user.id,
        models.IncomeSource.is_deleted == False  # ✨ NEW: Filter out soft-deleted
    )
    if month:
        q = q.where(models.IncomeSource.date.like(f"{month}%"))
    rows = (await db.execute(q)).scalars().all()
    
    # 🔧 FIX: Safely cast Decimal to float for math
    total = sum(float(r.amount) for r in rows)
    type_map: dict = {}
    for r in rows:
        type_map[r.source_type] = type_map.get(r.source_type, 0) + float(r.amount)

    six_ago = (datetime.date.today() - datetime.timedelta(days=180)).strftime("%Y-%m")
    mq = (
        select(
            func.substr(models.IncomeSource.date, 1, 7).label("month"),
            func.sum(models.IncomeSource.amount).label("total"),
        )
        .where(
            models.IncomeSource.user_id == current_user.id,
            models.IncomeSource.date >= six_ago + "-01",
            models.IncomeSource.is_deleted == False  # ✨ NEW: Filter out soft-deleted from aggregates
        )
        .group_by(func.substr(models.IncomeSource.date, 1, 7))
        .order_by(func.substr(models.IncomeSource.date, 1, 7))
    )
    monthly = (await db.execute(mq)).all()
    
    return {
        "total": round(total, 2),
        "by_type": {k: round(v, 2) for k, v in sorted(type_map.items(), key=lambda x: -x[1])},
        # 🔧 FIX: Safely cast aggregated total to float
        "monthly": [{"month": r.month, "total": round(float(r.total), 2)} for r in monthly],
    }