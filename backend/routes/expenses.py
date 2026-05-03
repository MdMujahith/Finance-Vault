"""routes/expenses.py — async, Ruff-clean"""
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


class ExpenseCreate(BaseModel):
    title: str
    category: str
    amount: float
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


class ExpenseUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None
    notes: Optional[str] = None


class ExpenseOut(BaseModel):
    id: int
    title: str
    category: str
    amount: float
    date: str
    month: str
    notes: Optional[str]
    created_at: datetime.datetime

    class Config:
        from_attributes = True


def _enrich(e: models.Expense) -> ExpenseOut:
    return ExpenseOut(
        id=e.id,
        title=e.title,
        category=e.category,
        amount=float(e.amount),  # 🔧 FIX: Safely cast Decimal to float
        date=e.date,
        month=e.date[:7],
        notes=e.notes,
        created_at=e.created_at,
    )


@router.get("/expenses", response_model=list[ExpenseOut])
async def get_expenses(
    month: Optional[str] = None,
    category: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = select(models.Expense).where(
        models.Expense.user_id == current_user.id,
        models.Expense.is_deleted == False  # ✨ NEW: Filter out soft-deleted
    )
    if month:
        q = q.where(models.Expense.date.like(f"{month}%"))
    if category:
        q = q.where(models.Expense.category == category)
    q = q.order_by(models.Expense.date.desc()).offset(skip).limit(limit)
    result = await db.execute(q)
    return [_enrich(r) for r in result.scalars().all()]


@router.post("/expenses", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED)
async def create_expense(
    data: ExpenseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    exp = models.Expense(
        user_id=current_user.id,
        title=data.title,
        category=data.category,
        amount=data.amount,
        date=data.date,
        notes=data.notes,
        created_at=datetime.datetime.utcnow(),
    )
    db.add(exp)
    await db.commit()
    await db.refresh(exp)
    return _enrich(exp)


@router.put("/expenses/{exp_id}", response_model=ExpenseOut)
async def update_expense(
    exp_id: int,
    data: ExpenseUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.Expense).where(
            models.Expense.id == exp_id,
            models.Expense.user_id == current_user.id,
            models.Expense.is_deleted == False  # ✨ NEW: Ensure not deleted
        )
    )
    exp = result.scalar_one_or_none()
    if not exp:
        raise HTTPException(404, "Expense not found")
        
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(exp, field, value)
        
    await db.commit()
    await db.refresh(exp)
    return _enrich(exp)


@router.delete("/expenses/{exp_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_expense(
    exp_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.Expense).where(
            models.Expense.id == exp_id,
            models.Expense.user_id == current_user.id,
            models.Expense.is_deleted == False  # ✨ NEW: Ensure not already deleted
        )
    )
    exp = result.scalar_one_or_none()
    if not exp:
        raise HTTPException(404, "Expense not found")
        
    # ✨ NEW: Soft Delete instead of permanent db.delete()
    exp.is_deleted = True
    await db.commit()


@router.get("/expenses/summary")
async def expenses_summary(
    month: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = select(models.Expense).where(
        models.Expense.user_id == current_user.id,
        models.Expense.is_deleted == False  # ✨ NEW: Filter out soft-deleted
    )
    if month:
        q = q.where(models.Expense.date.like(f"{month}%"))
    rows = (await db.execute(q)).scalars().all()
    
    # 🔧 FIX: Cast to float for math
    total = sum(float(r.amount) for r in rows)
    cat_map: dict = {}
    for r in rows:
        cat_map[r.category] = cat_map.get(r.category, 0) + float(r.amount)

    six_ago = (datetime.date.today() - datetime.timedelta(days=180)).strftime("%Y-%m")
    mq = (
        select(
            func.substr(models.Expense.date, 1, 7).label("month"),
            func.sum(models.Expense.amount).label("total"),
        )
        .where(
            models.Expense.user_id == current_user.id,
            models.Expense.date >= six_ago + "-01",
            models.Expense.is_deleted == False  # ✨ NEW: Filter out soft-deleted from aggregates
        )
        .group_by(func.substr(models.Expense.date, 1, 7))
        .order_by(func.substr(models.Expense.date, 1, 7))
    )
    monthly = (await db.execute(mq)).all()
    
    return {
        "total": round(total, 2),
        "by_category": {
            k: round(v, 2)
            for k, v in sorted(cat_map.items(), key=lambda x: -x[1])
        },
        # 🔧 FIX: Safely cast aggregated total to float
        "monthly": [{"month": r.month, "total": round(float(r.total), 2)} for r in monthly],
    }