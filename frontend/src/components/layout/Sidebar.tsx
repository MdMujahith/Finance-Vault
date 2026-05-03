import { useEffect, useState } from "react";
import {
  LayoutDashboard, TrendingUp, TrendingDown, ArrowDown, ArrowUp, Target, Briefcase,
  ReceiptText, Plus, X, RefreshCw,
} from 'lucide-react';

import type { Page } from '../../types';

interface Props {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  investmentsTotal?: number;
  isOpen: boolean;
  onClose: () => void;
  onPageChange: (p: Page) => void;
  currentPage: Page;
  formatAmount: (n: number) => string;
}

const nav = [
  { label: "Dashboard", page: "dashboard" as Page, icon: LayoutDashboard },
  { label: "Net Worth History", page: "history" as Page, icon: TrendingUp },
  { label: "Assets", page: "assets" as Page, icon: Briefcase },
  { label: "Liabilities", page: "liabilities" as Page, icon: ReceiptText },
  { label: "Goals", page: "goals" as Page, icon: Target },
  { label: "Investments", page: "investments" as Page, icon: TrendingUp },
  { label: "Cash Flow", page: "cashflow" as Page, icon: ReceiptText },
];

interface WatchItem {
  sym: string;
  name: string;
  price: string;
  chg: string;
  up: boolean;
  loading: boolean;
}

const DEFAULT_WATCHLIST = [
  { sym: "GOLDBEES", name: "Nippon India ETF" },
  { sym: "INFY", name: "Infosys Ltd" },
  { sym: "TCS", name: "Tata Consultancy" },
  { sym: "WIPRO", name: "Wipro Ltd" },
  { sym: "NATCOPHARM", name: "Natco Pharma" },
];

const API_SB = import.meta.env.PROD ? '/api/v1' : 'http://localhost:8000/api/v1';

async function fetchStock(
  sym: string,
): Promise<{ price: string; chg: string; up: boolean }> {
  const symbol = sym.includes(".") ? sym : sym + ".NS";
  const encoded = encodeURIComponent(symbol);
  const res = await fetch(`${API_SB}/market/quote/${encoded}`);
  const json = await res.json();
  if (json.error || json.price == null)
    throw new Error(json.error ?? "no data");
  const price = json.price as number;
  const prev = json.prev_close as number;
  const chgPct = prev ? ((price - prev) / prev) * 100 : 0;
  return {
    price:
      "₹" +
      price.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    chg: `${chgPct >= 0 ? "+" : ""}${chgPct.toFixed(2)}%`,
    up: chgPct >= 0,
  };
}

const STORAGE_KEY = "fv_watchlist_syms";
function loadSaved(): { sym: string; name: string }[] {
  try {
    const r = localStorage.getItem(STORAGE_KEY);
    if (r) return JSON.parse(r) as { sym: string; name: string }[];
  } catch {
    /* storage unavailable — use defaults */
  }
  return DEFAULT_WATCHLIST;
}
function saveSaved(items: { sym: string; name: string }[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage quota exceeded */
  }
}

// All CSS preserved exactly from original
const CSS = `
  .sb-nav-section { display: block; }
  @media (min-width: 851px) { .sb-nav-section { display: none; } }

  .sb-handle {
    display: none; width: 40px; height: 4px;
    background: var(--border-md); border-radius: 2px;
    margin: 10px auto 2px;
  }
  @media (max-width: 768px) { .sb-handle { display: block; } }

  @media (max-width: 768px) {
    .sb-nav-item    { padding: 14px 20px !important; }
    .sb-port-row    { padding: 12px 20px !important; }
    .sb-watch-row   { padding: 12px 20px !important; }
    .sidebar-section-label { padding: 16px 20px 6px !important; }
  }

  .sb-inp {
    width: 100%; background: var(--bg-input);
    border: 1px solid var(--border-md); border-radius: 8px;
    padding: 9px 12px; color: var(--text-1);
    font-family: 'Google Sans Text', sans-serif; font-size: 13px;
    outline: none; box-sizing: border-box;
    -webkit-appearance: none; transition: border-color .15s;
  }
  .sb-inp:focus { border-color: var(--blue); }
  @media (max-width: 768px) { .sb-inp { font-size: 16px; padding: 11px 12px; } }

  .sb-x {
    background: none; border: none; color: var(--text-2);
    cursor: pointer; padding: 4px; border-radius: 4px;
    display: flex; align-items: center;
    min-width: 28px; min-height: 28px; justify-content: center;
    opacity: 0; transition: opacity .15s, color .15s;
    -webkit-tap-highlight-color: transparent; flex-shrink: 0;
  }
  .sidebar-item:hover .sb-x, .sb-x:focus { opacity: 1; }
  .sb-x:hover, .sb-x:active { color: var(--red-text); opacity: 1; }
  @media (max-width: 768px) { .sb-x { opacity: 0.5; } }

  .sb-icon-btn {
    background: none; border: none; cursor: pointer;
    color: var(--text-2); padding: 4px; display: flex;
    align-items: center; min-width: 28px; min-height: 28px;
    justify-content: center; border-radius: 4px;
    opacity: .6; transition: opacity .15s;
    -webkit-tap-highlight-color: transparent;
  }
  .sb-icon-btn:hover, .sb-icon-btn:active { opacity: 1; }

  @keyframes spin { to { transform: rotate(360deg); } }
  .spinning { animation: spin 0.8s linear infinite; }
`;

export default function Sidebar({
  totalAssets,
  totalLiabilities,
  netWorth,
  isOpen,
  onClose,
  onPageChange,
  currentPage,
  formatAmount,
}: Props) {
  const [watchlist, setWatchlist] = useState<WatchItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addSym, setAddSym] = useState("");
  const [addName, setAddName] = useState("");
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const id = "sb-styles";
    if (!document.getElementById(id)) {
      const s = document.createElement("style");
      s.id = id;
      s.textContent = CSS;
      document.head.appendChild(s);
    }
  }, []);

  const fetchAll = async (syms: { sym: string; name: string }[]) => {
    const results = await Promise.allSettled(
      syms.map((s) => fetchStock(s.sym)),
    );
    return syms.map((s, i) => {
      const r = results[i];
      return r.status === "fulfilled"
        ? { ...s, ...r.value, loading: false }
        : { ...s, price: "—", chg: "—", up: true, loading: false };
    });
  };

  useEffect(() => {
    const syms = loadSaved();
    setWatchlist(
      syms.map((s) => ({
        ...s,
        price: "—",
        chg: "—",
        up: true,
        loading: true,
      })),
    );
    fetchAll(syms).then(setWatchlist);
    const id = setInterval(async () => {
      const updated = await fetchAll(loadSaved());
      setWatchlist(updated);
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    const updated = await fetchAll(loadSaved());
    setWatchlist(updated);
    setRefreshing(false);
  };

  const addItem = async () => {
    const sym = addSym.trim().toUpperCase();
    const name = addName.trim() || sym;
    if (!sym) {
      setAddError("Enter a symbol");
      return;
    }
    if (watchlist.some((w) => w.sym === sym)) {
      setAddError("Already added");
      return;
    }
    setAdding(true);
    setAddError("");
    try {
      const data = await fetchStock(sym);
      const newItem: WatchItem = { sym, name, ...data, loading: false };
      const newList = [...watchlist, newItem];
      setWatchlist(newList);
      saveSaved(newList.map((w) => ({ sym: w.sym, name: w.name })));
      setAddSym("");
      setAddName("");
      setShowAdd(false);
    } catch {
      setAddError(`"${sym}" not found on NSE`);
    } finally {
      setAdding(false);
    }
  };

  const removeItem = (sym: string) => {
    const updated = watchlist.filter((w) => w.sym !== sym);
    setWatchlist(updated);
    saveSaved(updated.map((w) => ({ sym: w.sym, name: w.name })));
  };

  return (
    <aside
      className={`sidebar${isOpen ? " open" : ""}`}
      style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }}
    >
      <div className="sb-handle" />

      {/* ── Navigation — mobile only via CSS ── */}
      <div className="sb-nav-section">
        <div className="sidebar-section-label">Navigation</div>
        {nav.map((n) => {
          const Icon = n.icon;
          const isActive = currentPage === n.page;
          return (
            <div
              key={n.page}
              className={`sidebar-item sb-nav-item${isActive ? " active" : ""}`}
              onClick={() => {
                onPageChange(n.page);
                onClose();
              }}
              style={{
                gap: 12,
                padding: "12px 16px",
                display: "flex",
                alignItems: "center",
                cursor: "pointer",
              }}
            >
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  color: isActive ? "var(--blue-text)" : "var(--text-2)",
                }}
              >
                <Icon size={18} strokeWidth={2} />
              </span>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  flex: 1,
                  color: isActive ? "var(--blue-text)" : "var(--text-1)",
                }}
              >
                {n.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* ── Portfolio Summary ── */}
      <div className="sidebar-section-label" style={{ marginTop: 12 }}>
        Portfolio
      </div>

      <div
        className="sidebar-item sb-port-row"
        style={{
          margin: "8px 12px",
          borderRadius: 8,
          padding: "12px 14px",
          background: "var(--bg-hover)",
        }}
      >
        <div>
          <div
            style={{ fontSize: 13, fontWeight: 500, color: "var(--text-1)" }}
          >
            Net Worth
          </div>
          <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 2 }}>
            Overall health
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: netWorth >= 0 ? "var(--green-text)" : "var(--red-text)",
              fontFamily: "'Google Sans Mono', monospace",
            }}
          >
            {formatAmount(netWorth)}
          </div>
        </div>
      </div>

      <div
        className="sidebar-item sb-port-row"
        style={{ padding: "10px 16px", cursor: "pointer" }}
        onClick={() => {
          onPageChange("assets");
          onClose();
        }}
      >
        <div>
          <div
            style={{ fontSize: 13, fontWeight: 500, color: "var(--text-1)" }}
          >
            Assets
          </div>
          <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 2 }}>
            Holdings
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 500,
              color: "var(--green-text)",
              fontFamily: "'Google Sans Mono', monospace",
            }}
          >
            {formatAmount(totalAssets)}
          </div>
          {totalAssets >= 0 ? (
            <ArrowUp
              size={11}
              style={{ color: "var(--green-text)", flexShrink: 0 }}
            />
          ) : (
            <ArrowDown
              size={11}
              style={{ color: "var(--red-text)", flexShrink: 0 }}
            />
          )}
        </div>
      </div>

      <div
        className="sidebar-item sb-port-row"
        style={{ padding: "10px 16px", cursor: "pointer" }}
        onClick={() => {
          onPageChange("liabilities");
          onClose();
        }}
      >
        <div>
          <div
            style={{ fontSize: 13, fontWeight: 500, color: "var(--text-1)" }}
          >
            Liabilities
          </div>
          <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 2 }}>
            Obligations
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 500,
              color: "var(--red-text)",
              fontFamily: "'Google Sans Mono', monospace",
            }}
          >
            {formatAmount(totalLiabilities)}
          </div>
          <ArrowDown
            size={11}
            style={{ color: "var(--red-text)", flexShrink: 0 }}
          />
        </div>
      </div>
      {/* ── Watchlist ── */}
      <div
        className="sidebar-section-label"
        style={{
          marginTop: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingRight: 12,
        }}
      >
        <span>Watchlist</span>
        <div style={{ display: "flex", gap: 2 }}>
          <button className="sb-icon-btn" onClick={refresh} title="Refresh">
            <RefreshCw size={12} className={refreshing ? "spinning" : ""} />
          </button>
          <button
            className="sb-icon-btn"
            onClick={() => {
              setShowAdd((f) => !f);
              setAddError("");
            }}
            title="Add symbol"
            style={{
              color: showAdd ? "var(--blue-text)" : undefined,
              opacity: showAdd ? 1 : undefined,
            }}
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {showAdd && (
        <div
          style={{
            margin: "4px 12px 8px",
            padding: "12px",
            background: "var(--bg-hover)",
            borderRadius: 10,
            border: "1px solid var(--border-md)",
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: "var(--text-2)",
              marginBottom: 8,
              fontWeight: 500,
            }}
          >
            NSE Symbol
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <input
              className="sb-inp"
              value={addSym}
              onChange={(e) => setAddSym(e.target.value.toUpperCase())}
              placeholder="e.g. RELIANCE"
              maxLength={20}
              onKeyDown={(e) => e.key === "Enter" && addItem()}
            />
            <input
              className="sb-inp"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder="Display name (optional)"
              onKeyDown={(e) => e.key === "Enter" && addItem()}
            />
            {addError && (
              <div style={{ fontSize: 11, color: "var(--red-text)" }}>
                {addError}
              </div>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={addItem}
                disabled={adding}
                style={{
                  flex: 1,
                  background: "var(--blue)",
                  border: "none",
                  color: "#fff",
                  borderRadius: 8,
                  padding: "10px 0",
                  cursor: "pointer",
                  fontSize: 13,
                  fontFamily: "'Google Sans', sans-serif",
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  opacity: adding ? 0.7 : 1,
                }}
              >
                {adding ? (
                  "Checking…"
                ) : (
                  <>
                    <Plus size={13} /> Add
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  setShowAdd(false);
                  setAddError("");
                  setAddSym("");
                  setAddName("");
                }}
                style={{
                  background: "var(--bg-input)",
                  border: "1px solid var(--border-md)",
                  borderRadius: 8,
                  padding: "10px 14px",
                  cursor: "pointer",
                  color: "var(--text-2)",
                  fontSize: 13,
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✨ ALIGNMENT FIX APPLIED HERE ✨ */}
      {watchlist.map((w) => (
        <div
          key={w.sym}
          className="sidebar-item sb-watch-row"
          style={{ 
            padding: "10px 16px", 
            gap: 8, 
            position: "relative" // Added to allow absolute positioning of the X button
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: "var(--text-1)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {w.sym}
            </div>
            <div
              style={{
                fontSize: 11,
                color: "var(--text-2)",
                marginTop: 2,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {w.name}
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            {w.loading ? (
              <div style={{ fontSize: 11, color: "var(--text-2)" }}>—</div>
            ) : (
              <>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: "var(--text-1)",
                    fontFamily: "'Google Sans Mono', monospace",
                  }}
                >
                  {w.price}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 500,
                    color: w.up ? "var(--green-text)" : "var(--red-text)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 2,
                  }}
                >
                  {w.up ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                  {w.chg}
                </div>
              </>
            )}
          </div>
          
          {/* Pulled out of the layout flow so the amounts stay perfectly right-aligned */}
          <button
            className="sb-x"
            onClick={() => removeItem(w.sym)}
            title={`Remove ${w.sym}`}
            style={{ 
              position: "absolute", 
              right: 8, 
              top: "50%", 
              transform: "translateY(-50%)",
              backgroundColor: "var(--bg-hover)", 
              boxShadow: "-4px 0 8px var(--bg-hover)" // Soft edge so it doesn't cut off text harshly
            }}
          >
            <X size={12} />
          </button>
        </div>
      ))}

      {watchlist.length === 0 && !showAdd && (
        <div
          style={{
            padding: "16px",
            fontSize: 12,
            color: "var(--text-2)",
            textAlign: "center",
          }}
        >
          No items — tap + to add
        </div>
      )}
    </aside>
  );
}