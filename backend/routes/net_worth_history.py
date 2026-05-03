"""routes/net_worth_history.py — async, Ruff-clean"""
import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

import models
from .auth import get_current_user
from database import get_db

router = APIRouter()


class NetWorthSnapshotCreate(BaseModel):
    month: str
    total_assets: float
    total_liabilities: float
    notes: Optional[str] = None


class NetWorthSnapshotOut(BaseModel):
    id: int
    month: str
    total_assets: float
    total_liabilities: float
    net_worth: float
    growth_pct: Optional[float]
    notes: Optional[str]
    created_at: datetime.datetime

    class Config:
        from_attributes = True


@router.get("/net-worth-history", response_model=list[NetWorthSnapshotOut])
async def get_history(
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = (
        select(models.NetWorthHistory)
        .where(
            models.NetWorthHistory.user_id == current_user.id,
            models.NetWorthHistory.is_deleted == False  # ✨ NEW: Filter out soft-deleted
        )
        .order_by(models.NetWorthHistory.month.asc())
    )
    rows = (await db.execute(q)).scalars().all()
    result = []
    
    for i, row in enumerate(rows):
        # 🔧 FIX: Safely cast to float
        ta = float(row.total_assets)
        tl = float(row.total_liabilities)
        nw = ta - tl
        
        growth = None
        if i > 0:
            prev_ta = float(rows[i - 1].total_assets)
            prev_tl = float(rows[i - 1].total_liabilities)
            prev_nw = prev_ta - prev_tl
            if prev_nw != 0:
                growth = round(((nw - prev_nw) / abs(prev_nw)) * 100, 2)
                
        result.append(NetWorthSnapshotOut(
            id=row.id,
            month=row.month,
            total_assets=ta,
            total_liabilities=tl,
            net_worth=nw,
            growth_pct=growth,
            notes=row.notes,
            created_at=row.created_at,
        ))
    return result


@router.post("/net-worth-history", response_model=NetWorthSnapshotOut, status_code=status.HTTP_201_CREATED)
async def create_snapshot(
    data: NetWorthSnapshotCreate,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    existing_r = await db.execute(
        select(models.NetWorthHistory).where(
            models.NetWorthHistory.month == data.month,
            models.NetWorthHistory.user_id == current_user.id,
            models.NetWorthHistory.is_deleted == False
        )
    )
    existing = existing_r.scalar_one_or_none()
    
    if existing:
        existing.total_assets      = data.total_assets
        existing.total_liabilities = data.total_liabilities
        existing.notes             = data.notes
        await db.commit()
        await db.refresh(existing)
        row = existing
    else:
        row = models.NetWorthHistory(
            user_id=current_user.id,
            month=data.month,
            total_assets=data.total_assets,
            total_liabilities=data.total_liabilities,
            notes=data.notes,
            created_at=datetime.datetime.utcnow(),
        )
        db.add(row)
        await db.commit()
        await db.refresh(row)

    # Recalculate growth
    all_rows_r = await db.execute(
        select(models.NetWorthHistory)
        .where(
            models.NetWorthHistory.user_id == current_user.id,
            models.NetWorthHistory.is_deleted == False
        )
        .order_by(models.NetWorthHistory.month.asc())
    )
    all_rows = all_rows_r.scalars().all()
    idx = next((i for i, r in enumerate(all_rows) if r.id == row.id), 0)
    
    ta = float(row.total_assets)
    tl = float(row.total_liabilities)
    nw = ta - tl
    growth = None
    
    if idx > 0:
        prev_ta = float(all_rows[idx - 1].total_assets)
        prev_tl = float(all_rows[idx - 1].total_liabilities)
        prev_nw = prev_ta - prev_tl
        if prev_nw != 0:
            growth = round(((nw - prev_nw) / abs(prev_nw)) * 100, 2)
            
    return NetWorthSnapshotOut(
        id=row.id,
        month=row.month,
        total_assets=ta,
        total_liabilities=tl,
        net_worth=nw,
        growth_pct=growth,
        notes=row.notes,
        created_at=row.created_at,
    )


@router.post("/net-worth-history/snapshot-now")
async def snapshot_now(
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    # ✨ NEW: Only sum assets that are NOT deleted!
    asset_r = await db.execute(
        select(func.sum(models.Asset.current_value))
        .where(models.Asset.user_id == current_user.id, models.Asset.is_deleted == False)
    )
    # ✨ NEW: Only sum investments that are NOT deleted!
    inv_r = await db.execute(
        select(func.sum(models.Investment.current_price * models.Investment.quantity))
        .where(models.Investment.user_id == current_user.id, models.Investment.is_deleted == False)
    )
    # ✨ NEW: Only sum liabilities that are NOT deleted!
    liab_r = await db.execute(
        select(func.sum(models.Liability.value))
        .where(models.Liability.user_id == current_user.id, models.Liability.is_deleted == False)
    )
    
    # 🔧 FIX: Safely cast to float
    asset_val = float(asset_r.scalar_one() or 0.0)
    inv_val   = float(inv_r.scalar_one() or 0.0)
    liab_val  = float(liab_r.scalar_one() or 0.0)
    
    total_assets      = asset_val + inv_val
    total_liabilities = liab_val
    month_str         = datetime.datetime.utcnow().strftime("%Y-%m")

    existing_r = await db.execute(
        select(models.NetWorthHistory).where(
            models.NetWorthHistory.month   == month_str,
            models.NetWorthHistory.user_id == current_user.id,
            models.NetWorthHistory.is_deleted == False
        )
    )
    existing = existing_r.scalar_one_or_none()
    
    if existing:
        existing.total_assets      = total_assets
        existing.total_liabilities = total_liabilities
        await db.commit()
        return {
            "message":   "Snapshot updated",
            "month":     month_str,
            "net_worth": round(total_assets - total_liabilities, 2),
        }

    row = models.NetWorthHistory(
        user_id=current_user.id,
        month=month_str,
        total_assets=total_assets,
        total_liabilities=total_liabilities,
        created_at=datetime.datetime.utcnow(),
    )
    db.add(row)
    await db.commit()
    
    return {
        "message":   "Snapshot saved",
        "month":     month_str,
        "net_worth": round(total_assets - total_liabilities, 2),
    }


@router.delete("/net-worth-history/{snapshot_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_snapshot(
    snapshot_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    result = await db.execute(
        select(models.NetWorthHistory).where(
            models.NetWorthHistory.id      == snapshot_id,
            models.NetWorthHistory.user_id == current_user.id,
            models.NetWorthHistory.is_deleted == False  # Ensure not already deleted
        )
    )
    row = result.scalar_one_or_none()
    if not row:
        raise HTTPException(404, "Snapshot not found")
        
    # ✨ NEW: Soft Delete
    row.is_deleted = True
    await db.commit()