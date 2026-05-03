"""
models.py
─────────
All models now have a user_id FK → users.id for per-user data isolation.

CRITICAL FIX (Audit Finding #1):
✅ Migrated all financial columns from Float to Numeric(18, 2) to prevent
   floating-point precision loss and ensure accurate financial calculations.
   Affected: purchase_value, current_value, value, amounts, prices, etc.
"""
import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Numeric, Boolean
from database import Base


# ── User ───────────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id              = Column(Integer, primary_key=True, index=True)
    name            = Column(String,  nullable=False)
    email           = Column(String,  nullable=False, unique=True, index=True)
    hashed_password = Column(String,  nullable=False)
    created_at      = Column(DateTime, default=datetime.datetime.utcnow)


# ── Assets ─────────────────────────────────────────────────────────────
class Asset(Base):
    __tablename__ = "assets"

    id             = Column(Integer, primary_key=True, index=True)
    user_id        = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    date_added     = Column(DateTime, default=datetime.datetime.utcnow)
    name           = Column(String,  nullable=False)
    category       = Column(String,  nullable=False)
    # CRITICAL FIX: Changed from Float to Numeric(18, 2) for financial precision
    purchase_value = Column(Numeric(18, 2), nullable=False)
    current_value  = Column(Numeric(18, 2), nullable=False)
    # MEDIUM FIX (Audit Finding #7): Soft delete support
    is_deleted     = Column(Boolean, default=False, nullable=False)


# ── Liabilities ────────────────────────────────────────────────────────
class Liability(Base):
    __tablename__ = "liabilities"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    date_added = Column(DateTime, default=datetime.datetime.utcnow)
    name       = Column(String,  nullable=False)
    category   = Column(String,  nullable=False)
    # CRITICAL FIX: Changed from Float to Numeric(18, 2) for financial precision
    value      = Column(Numeric(18, 2), nullable=False)
    # MEDIUM FIX (Audit Finding #7): Soft delete support
    is_deleted = Column(Boolean, default=False, nullable=False)


# ── Net Worth History ──────────────────────────────────────────────────
class NetWorthHistory(Base):
    __tablename__ = "net_worth_history"

    id                = Column(Integer, primary_key=True, index=True)
    user_id           = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    month             = Column(String,  nullable=False, index=True)   # "YYYY-MM"
    # CRITICAL FIX: Changed from Float to Numeric(18, 2) for financial precision
    total_assets      = Column(Numeric(18, 2), default=0.0)
    total_liabilities = Column(Numeric(18, 2), default=0.0)
    notes             = Column(String,  nullable=True)
    created_at        = Column(DateTime, default=datetime.datetime.utcnow)
    # MEDIUM FIX (Audit Finding #7): Soft delete support
    is_deleted        = Column(Boolean, default=False, nullable=False)


# ── Financial Goals ────────────────────────────────────────────────────
class FinancialGoal(Base):
    __tablename__ = "financial_goals"

    id             = Column(Integer, primary_key=True, index=True)
    user_id        = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name           = Column(String,  nullable=False)
    category       = Column(String,  nullable=False)
    # CRITICAL FIX: Changed from Float to Numeric(18, 2) for financial precision
    target_amount  = Column(Numeric(18, 2), nullable=False)
    current_amount = Column(Numeric(18, 2), default=0.0)
    target_date    = Column(String,  nullable=True)
    notes          = Column(String,  nullable=True)
    created_at     = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at     = Column(DateTime, default=datetime.datetime.utcnow,
                            onupdate=datetime.datetime.utcnow)
    # MEDIUM FIX (Audit Finding #7): Soft delete support
    is_deleted     = Column(Boolean, default=False, nullable=False)


# ── Investments ────────────────────────────────────────────────────────
class Investment(Base):
    __tablename__ = "investments"

    id            = Column(Integer, primary_key=True, index=True)
    user_id       = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name          = Column(String,  nullable=False)
    ticker        = Column(String,  nullable=True)
    asset_type    = Column(String,  nullable=False)
    platform      = Column(String,  nullable=True)
    # CRITICAL FIX: Changed from Float to Numeric(18, 2) for financial precision
    quantity      = Column(Numeric(18, 2), nullable=False)
    buy_price     = Column(Numeric(18, 2), nullable=False)
    current_price = Column(Numeric(18, 2), nullable=False)
    risk_rating   = Column(String,  nullable=True)
    notes         = Column(String,  nullable=True)
    date_added    = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at    = Column(DateTime, default=datetime.datetime.utcnow,
                           onupdate=datetime.datetime.utcnow)
    # MEDIUM FIX (Audit Finding #7): Soft delete support
    is_deleted    = Column(Boolean, default=False, nullable=False)


# ── Expenses ───────────────────────────────────────────────────────────
class Expense(Base):
    __tablename__ = "expenses"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title      = Column(String,  nullable=False)
    category   = Column(String,  nullable=False)
    # CRITICAL FIX: Changed from Float to Numeric(18, 2) for financial precision
    amount     = Column(Numeric(18, 2), nullable=False)
    date       = Column(String,  nullable=False)   # "YYYY-MM-DD"
    notes      = Column(String,  nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    # MEDIUM FIX (Audit Finding #7): Soft delete support
    is_deleted = Column(Boolean, default=False, nullable=False)


# ── Income Sources ─────────────────────────────────────────────────────
class IncomeSource(Base):
    __tablename__ = "income_sources"

    id          = Column(Integer, primary_key=True, index=True)
    user_id     = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name        = Column(String,  nullable=False)
    source_type = Column(String,  default="salary")
    # CRITICAL FIX: Changed from Float to Numeric(18, 2) for financial precision
    amount      = Column(Numeric(18, 2), nullable=False)
    frequency   = Column(String,  default="monthly")
    month       = Column(String,  nullable=False)
    date        = Column(String,  nullable=False)
    notes       = Column(String,  nullable=True)
    created_at  = Column(DateTime, default=datetime.datetime.utcnow)
    # MEDIUM FIX (Audit Finding #7): Soft delete support
    is_deleted  = Column(Boolean, default=False, nullable=False)