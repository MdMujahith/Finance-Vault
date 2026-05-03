import re
import time
import os
import yfinance as yf
from fastapi import APIRouter, HTTPException

# Ensure writable cache dir for Vercel
os.makedirs('/tmp/yfinance', exist_ok=True)
yf.set_tz_cache_location('/tmp/yfinance')

router = APIRouter()

# In-memory cache — survives within same lambda invocation
# On Vercel, warm lambdas will reuse this, cold starts start fresh
_QUOTE_CACHE: dict = {}
CACHE_TTL = 120  # 2 minutes


@router.get("/market/quote/{symbol}")
def get_quote(symbol: str):
    if not re.match(r"^[A-Z0-9\.\-\^]+$", symbol.upper()):
        raise HTTPException(status_code=400, detail="Invalid ticker symbol format")

    sym = symbol.upper()
    now = time.time()

    # Return cached result if still fresh
    cached = _QUOTE_CACHE.get(sym)
    if cached and now - cached["ts"] < CACHE_TTL:
        return cached["data"]

    try:
        ticker = yf.Ticker(sym)
        info   = ticker.info

        price = (
            info.get("currentPrice")
            or info.get("regularMarketPrice")
            or info.get("navPrice")
        )

        if price is None:
            fast       = ticker.fast_info
            price      = getattr(fast, "last_price",      None)
            prev_close = getattr(fast, "previous_close",  None)
            currency   = getattr(fast, "currency",        "INR")
            name       = sym
        else:
            prev_close = info.get("previousClose")
            currency   = info.get("currency", "INR")
            name       = info.get("shortName", sym)

        if price is None:
            return {"error": "no data found for symbol", "price": None, "prev_close": None}

        result = {
            "symbol":     sym,
            "price":      price,
            "prev_close": prev_close,
            "name":       name,
            "currency":   currency,
        }
        _QUOTE_CACHE[sym] = {"data": result, "ts": now}
        return result

    except Exception as e:
        # Return stale cache on error rather than failing
        if cached:
            return cached["data"]
        return {"error": str(e), "price": None, "prev_close": None}