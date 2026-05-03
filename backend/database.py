from sqlalchemy import event
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import declarative_base
from sqlalchemy.pool import NullPool, AsyncAdaptedQueuePool
from dotenv import load_dotenv
import os

load_dotenv()

_raw_url: str = os.getenv("DATABASE_URL", "sqlite:///./finance.db")

def _async_url(url: str) -> str:
    if url.startswith("sqlite") and "+aiosqlite" not in url:
        return url.replace("sqlite://", "sqlite+aiosqlite://", 1)
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)
    if url.startswith("postgresql://") and "+asyncpg" not in url:
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url

DATABASE_URL = _async_url(_raw_url)
_is_sqlite   = DATABASE_URL.startswith("sqlite")
_is_serverless = os.getenv("ENV") == "production"

# statement_cache_size=0 required for Supabase PgBouncer transaction mode
_connect_args = {"check_same_thread": False} if _is_sqlite else {"statement_cache_size": 0}

if _is_sqlite:
    engine = create_async_engine(
        DATABASE_URL,
        connect_args=_connect_args,
        echo=False,
    )
elif _is_serverless:
    # Vercel serverless: each invocation is ephemeral
    # NullPool = no pooling, open/close per request
    # Prevents exhausting Supabase's 60-connection free tier limit
    engine = create_async_engine(
        DATABASE_URL,
        connect_args=_connect_args,
        poolclass=NullPool,
        echo=False,
    )
else:
    # Local dev / long-running server: use a small pool
    engine = create_async_engine(
        DATABASE_URL,
        connect_args=_connect_args,
        poolclass=AsyncAdaptedQueuePool,
        pool_size=int(os.getenv("DB_POOL_SIZE", 5)),
        max_overflow=int(os.getenv("DB_MAX_OVERFLOW", 10)),
        pool_pre_ping=True,
        pool_recycle=300,
        echo=False,
    )

if _is_sqlite:
    @event.listens_for(engine.sync_engine, "connect")
    def _set_wal(dbapi_conn, _record):
        dbapi_conn.execute("PRAGMA journal_mode=WAL")
        dbapi_conn.execute("PRAGMA synchronous=NORMAL")

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)

Base = declarative_base()

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session