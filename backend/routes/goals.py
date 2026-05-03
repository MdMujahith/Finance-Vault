"""routes/goals.py — async, Ruff-clean"""
import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, field_validator

import models
from .auth import get_current_user
from database import get_db

router = APIRouter()


class GoalCreate(BaseModel):
    name: str
    category: str
    target_amount: float
    current_amount: float = 0.0
    target_date: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("target_amount")
    @classmethod
    def must_be_positive(cls, v):
        if v <= 0:
            raise ValueError("target_amount must be greater than 0")
        return v


class GoalUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    target_amount: Optional[float] = None
    current_amount: Optional[float] = None
    target_date: Optional[str] = None
    notes: Optional[str] = None


class GoalOut(BaseModel):
    id: int
    name: str
    category: str
    target_amount: float
    current_amount: float
    progress_pct: float
    remaining: float
    target_date: Optional[str]
    days_left: Optional[int]
    is_complete: bool
    notes: Optional[str]
    created_at: datetime.datetime

    class Config:
        from_attributes = True


def _enrich(g: models.FinancialGoal) -> GoalOut:
    # 🔧 FIX: Safely cast database Decimals to float before doing math
    target = float(g.target_amount) if g.target_amount else 0.0
    current = float(g.current_amount) if g.current_amount else 0.0
    
    pct = min((current / target) * 100, 100) if target else 0.0
    remaining = max(target - current, 0.0)
    
    days_left = None
    if g.target_date:
        days_left = (datetime.date.fromisoformat(g.target_date) - datetime.date.today()).days
        
    return GoalOut(
        id=g.id,
        name=g.name,
        category=g.category,
        target_amount=target,
        current_amount=current,
        progress_pct=round(pct, 1),
        remaining=remaining,
        target_date=g.target_date,
        days_left=days_left,
        is_complete=current >= target,
        notes=g.notes,
        created_at=g.created_at,
    )


@router.get("/goals", response_model=list[GoalOut])
async def get_goals(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = (
        select(models.FinancialGoal)
        .where(
            models.FinancialGoal.user_id == current_user.id,
            models.FinancialGoal.is_deleted == False  # ✨ NEW: Filter out soft-deleted
        )
        .order_by(models.FinancialGoal.created_at.asc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(q)
    return [_enrich(g) for g in result.scalars().all()]


@router.post("/goals", response_model=GoalOut, status_code=status.HTTP_201_CREATED)
async def create_goal(
    data: GoalCreate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    goal = models.FinancialGoal(
        user_id=current_user.id,
        name=data.name,
        category=data.category,
        target_amount=data.target_amount,
        current_amount=data.current_amount,
        target_date=data.target_date,
        notes=data.notes,
        created_at=datetime.datetime.utcnow(),
    )
    db.add(goal)
    await db.commit()
    await db.refresh(goal)
    return _enrich(goal)


@router.put("/goals/{goal_id}", response_model=GoalOut)
async def update_goal(
    goal_id: int,
    data: GoalUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.FinancialGoal).where(
            models.FinancialGoal.id == goal_id,
            models.FinancialGoal.user_id == current_user.id,
            models.FinancialGoal.is_deleted == False  # ✨ NEW: Ensure not deleted
        )
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(404, "Goal not found")
        
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(goal, field, value)
        
    goal.updated_at = datetime.datetime.utcnow()
    await db.commit()
    await db.refresh(goal)
    return _enrich(goal)


@router.patch("/goals/{goal_id}/contribute", response_model=GoalOut)
async def contribute(
    goal_id: int,
    amount: float,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.FinancialGoal).where(
            models.FinancialGoal.id == goal_id,
            models.FinancialGoal.user_id == current_user.id,
            models.FinancialGoal.is_deleted == False  # ✨ NEW: Ensure not deleted
        )
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(404, "Goal not found")
        
    # 🔧 FIX: Cast to float to safely add the contribution
    goal.current_amount = max(float(goal.current_amount) + amount, 0.0)
    goal.updated_at = datetime.datetime.utcnow()
    await db.commit()
    await db.refresh(goal)
    return _enrich(goal)


@router.delete("/goals/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_goal(
    goal_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.FinancialGoal).where(
            models.FinancialGoal.id == goal_id,
            models.FinancialGoal.user_id == current_user.id,
            models.FinancialGoal.is_deleted == False  # ✨ NEW: Ensure not already deleted
        )
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(404, "Goal not found")
        
    # ✨ NEW: Soft Delete instead of permanent db.delete()
    goal.is_deleted = True
    await db.commit()