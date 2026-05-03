import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Fix yfinance read-only filesystem error on Vercel
os.makedirs('/tmp/yfinance', exist_ok=True)
try:
    import yfinance as yf
    yf.set_tz_cache_location('/tmp/yfinance')
except Exception:
    pass

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from limiter import limiter
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from routes import (
    assets, liabilities, net_worth_history, goals,
    investments, expenses, income, market_proxy,
)
from routes.auth_routes import router as auth_router

app = FastAPI(
    title="Finance Vault API",
    version="1.0.0",
    docs_url=None if os.getenv("ENV") == "production" else "/docs",
    redoc_url=None if os.getenv("ENV") == "production" else "/redoc",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

_frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[_frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth_router,              prefix="/api/v1")
app.include_router(assets.router,            prefix="/api/v1")
app.include_router(liabilities.router,       prefix="/api/v1")
app.include_router(net_worth_history.router, prefix="/api/v1")
app.include_router(goals.router,             prefix="/api/v1")
app.include_router(investments.router,       prefix="/api/v1")
app.include_router(expenses.router,          prefix="/api/v1")
app.include_router(income.router,            prefix="/api/v1")
app.include_router(market_proxy.router,      prefix="/api/v1")


@app.get("/")
def root():
    return {"message": "Finance Vault API", "status": "running", "version": "v1"}


@app.get("/health")
@app.get("/api/health")          # ← catches both /health and /api/health
def health():
    return {"status": "ok"}


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})