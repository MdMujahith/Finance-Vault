/**
 * SettingsPanel.tsx — Pro Redesign
 * ──────────────────────────────────
 * - Receives `user` prop (JWT auth user) → real name/email always shown
 * - Solid background via explicit hex fallback (no transparency bug)
 * - Currency pills show flag + code + symbol
 * - Premium split layout on desktop, full-sheet on mobile
 * - Pill selectors, segmented theme control, gradient avatar
 */
import { useEffect, useState, useRef } from "react";
import { useTheme } from "../../contexts/ThemeContext";
import "./SettingsPanel.css";
import {
  X,
  Check,
  Download,
  Trash2,
  Info,
  Database,
  Sun,
  Moon,
  ChevronRight,
  User,
  Globe,
  Palette,
  Bell,
  Shield,
} from "lucide-react";
import {
  useSettings,
  CURRENCIES,
  ACCENT_COLORS,
  type CurrencyCode,
  type AccentColor,
  type NumberFormat,
  type DateFormat,
  type FiscalStart,
} from "../../contexts/SettingsContext";
import type { AuthUser } from "../../types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user?: AuthUser | null; // real logged-in user from JWT
}

const APP_VERSION = "1.0.0";

const CURRENCY_CODES: CurrencyCode[] = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SGD",
  "JPY",
];
const NUM_FORMATS: { value: NumberFormat; label: string }[] = [
  { value: "indian", label: "1,23,456" },
  { value: "western", label: "1,234,567" },
];
const DATE_FORMATS: { value: DateFormat; label: string }[] = [
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
  { value: "YYYY-MM-DD", label: "ISO 8601" },
];
const FISCAL_STARTS: { value: FiscalStart; label: string }[] = [
  { value: 1, label: "January" },
  { value: 4, label: "April 🇮🇳" },
  { value: 7, label: "July" },
  { value: 10, label: "October" },
];

export default function SettingsPanel({ isOpen, onClose, user }: Props) {
  const { settings, update, updateProfile } = useSettings();
  const { theme, toggle: toggleTheme } = useTheme();

  // ── Use JWT user data as source of truth for display ─────────────────
  // Falls back to SettingsContext profile if user prop not available
  const authName = user?.name || settings.profile.name || "";
  const authEmail = user?.email || settings.profile.email || "";

  const [editName, setEditName] = useState(() => authName);
  const [editEmail, setEditEmail] = useState(() => authEmail);
  const [saved, setSaved] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const [budgetAlerts, setBudgetAlerts] = useState(true);
  const [goalReminders, setGoalReminders] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    // Always re-sync from JWT user when panel opens
    setEditName(user?.name || settings.profile.name || "");
    setEditEmail(user?.email || settings.profile.email || "");
    setSaved(false);
    setTimeout(() => nameRef.current?.focus(), 120);
  }, [isOpen]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const saveProfile = () => {
    const name = editName.trim();
    const email = editEmail.trim();
    const avatar =
      name
        .split(" ")
        .filter(Boolean)
        .map((w: string) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2) || "FV";
    updateProfile({ name, email, avatar });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const exportData = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          { exportedAt: new Date().toISOString(), settings },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), {
      href: url,
      download: `fv-settings-${new Date().toISOString().slice(0, 10)}.json`,
    }).click();
    URL.revokeObjectURL(url);
  };

  const clearSettings = () => {
    if (
      !window.confirm(
        "Reset all preferences? Your financial data is NOT affected.",
      )
    )
      return;
    localStorage.removeItem("fv_settings");
    localStorage.removeItem("fv-theme");
    window.location.reload();
  };

  const accentHex = ACCENT_COLORS[settings.accent]?.hex ?? "#4285f4";
  const avatarText =
    editName
      .trim()
      .split(" ")
      .filter(Boolean)
      .map((w: string) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "FV";

  // Live preview: show what user is typing
  const displayName = editName.trim() || authName || "Finance User";
  const displayEmail = editEmail.trim() || authEmail || "No email set";

  return (
    <>
      <div
        className={`sp3-overlay${isOpen ? " open" : ""}`}
        onClick={onClose}
      />

      <aside
        className={`sp3-drawer${isOpen ? " open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
      >
        {/* ── Header ── */}
        <div className="sp3-header">
          <div className="sp3-header-left">
            <span className="sp3-header-title">Settings</span>
            <span className="sp3-version-badge">v{APP_VERSION}</span>
          </div>
          <button
            className="sp3-close"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={15} />
          </button>
        </div>

        <div className="sp3-body">
          {/* ══ PROFILE ══ */}
          <div className="sp3-section">Profile</div>
          <div className="sp3-profile">
            <div className="sp3-profile-top">
              <div
                className="sp3-avatar"
                style={{
                  background: `linear-gradient(135deg, ${accentHex}, ${accentHex}77)`,
                }}
              >
                {avatarText}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="sp3-profile-name">{displayName}</div>
                <div className="sp3-profile-email">{displayEmail}</div>
              </div>
              <span className="sp3-profile-badge">Active</span>
            </div>

            <div className="sp3-edit-field">
              <div className="sp3-edit-lbl">Display Name</div>
              <input
                ref={nameRef}
                className="sp3-edit-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Your name"
                onKeyDown={(e) => e.key === "Enter" && saveProfile()}
              />
            </div>
            <div className="sp3-edit-field">
              <div className="sp3-edit-lbl">Email Address</div>
              <input
                className="sp3-edit-input"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="your@email.com"
                onKeyDown={(e) => e.key === "Enter" && saveProfile()}
              />
            </div>
            <div className="sp3-save-row">
              <button
                className="sp3-save-btn"
                onClick={saveProfile}
                style={{
                  background: saved ? "rgba(52,168,83,.15)" : accentHex,
                  color: saved ? "#34a853" : "#fff",
                }}
              >
                {saved ? (
                  <>
                    <Check size={12} /> Saved
                  </>
                ) : (
                  "Save profile"
                )}
              </button>
            </div>
          </div>

          {/* ══ APPEARANCE ══ */}
          <div className="sp3-section">Appearance</div>
          <div className="sp3-card">
            {/* Theme */}
            <div className="sp3-row">
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(156,39,176,.15)" }}
              >
                {theme === "dark" ? (
                  <Moon size={16} color="#ce93d8" />
                ) : (
                  <Sun size={16} color="#ce93d8" />
                )}
              </div>
              <div style={{ flex: 1 }}>
                <div className="sp3-row-label">Theme</div>
              </div>
              <div className="sp3-seg">
                <button
                  className={`sp3-seg-btn ${theme === "dark" ? "sp3-seg-on" : "sp3-seg-off"}`}
                  onClick={() => theme !== "dark" && toggleTheme()}
                >
                  <Moon size={11} /> Dark
                </button>
                <button
                  className={`sp3-seg-btn ${theme === "light" ? "sp3-seg-on" : "sp3-seg-off"}`}
                  onClick={() => theme !== "light" && toggleTheme()}
                >
                  <Sun size={11} /> Light
                </button>
              </div>
            </div>

            {/* Accent */}
            <div className="sp3-swatches-wrap">
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(66,133,244,.12)" }}
              >
                <Palette size={15} color="#90caf9" />
              </div>
              <span className="sp3-swatch-lbl">Accent colour</span>
              {(
                Object.entries(ACCENT_COLORS) as [
                  AccentColor,
                  { hex: string; label: string },
                ][]
              ).map(([k, v]) => (
                <button
                  key={k}
                  className={`sp3-swatch${settings.accent === k ? " active" : ""}`}
                  style={{ background: v.hex }}
                  onClick={() => update({ accent: k })}
                  title={v.label}
                  aria-label={v.label}
                >
                  {settings.accent === k && (
                    <Check size={12} color="#fff" strokeWidth={3} />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* ══ CURRENCY & REGIONAL ══ */}
          <div className="sp3-section">Currency & Regional</div>
          <div className="sp3-card">
            {/* Currency — shows flag + code + symbol */}
            <div className="sp3-pills-wrap">
              <div className="sp3-pills-lbl">Base Currency</div>
              <div className="sp3-pills">
                {CURRENCY_CODES.map((code) => {
                  const c = CURRENCIES[code];
                  return (
                    <button
                      key={code}
                      className={`sp3-pill${settings.currency === code ? " active" : ""}`}
                      onClick={() => update({ currency: code })}
                    >
                      {c.flag} {code}{" "}
                      <span style={{ opacity: 0.7 }}>{c.symbol}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sp3-pills-wrap">
              <div className="sp3-pills-lbl">Number Format</div>
              <div className="sp3-pills">
                {NUM_FORMATS.map((f) => (
                  <button
                    key={f.value}
                    className={`sp3-pill${settings.numberFormat === f.value ? " active" : ""}`}
                    onClick={() => update({ numberFormat: f.value })}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sp3-pills-wrap">
              <div className="sp3-pills-lbl">Date Format</div>
              <div className="sp3-pills">
                {DATE_FORMATS.map((f) => (
                  <button
                    key={f.value}
                    className={`sp3-pill${settings.dateFormat === f.value ? " active" : ""}`}
                    onClick={() => update({ dateFormat: f.value })}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sp3-pills-wrap">
              <div className="sp3-pills-lbl">Fiscal Year Start</div>
              <div className="sp3-pills">
                {FISCAL_STARTS.map((f) => (
                  <button
                    key={f.value}
                    className={`sp3-pill${settings.fiscalStart === f.value ? " active" : ""}`}
                    onClick={() => update({ fiscalStart: f.value })}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ══ NOTIFICATIONS ══ */}
          <div className="sp3-section">Notifications</div>
          <div className="sp3-card">
            <div className="sp3-row">
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(249,168,37,.12)" }}
              >
                <Bell size={15} color="#ffe082" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="sp3-row-label">Budget alerts</div>
                <div className="sp3-row-sub">
                  Notify when near spending limit
                </div>
              </div>
              <button
                className={`sp3-toggle${budgetAlerts ? " on" : ""}`}
                onClick={() => setBudgetAlerts((v) => !v)}
                aria-label="Budget alerts"
              />
            </div>
            <div className="sp3-row">
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(66,133,244,.12)" }}
              >
                <Shield size={15} color="#90caf9" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="sp3-row-label">Goal reminders</div>
                <div className="sp3-row-sub">Monthly progress updates</div>
              </div>
              <button
                className={`sp3-toggle${goalReminders ? " on" : ""}`}
                onClick={() => setGoalReminders((v) => !v)}
                aria-label="Goal reminders"
              />
            </div>
          </div>

          {/* ══ DATA ══ */}
          <div className="sp3-section">Data</div>
          <div className="sp3-card">
            <div className="sp3-action" onClick={exportData}>
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(52,168,83,.12)" }}
              >
                <Download size={15} color="#81c784" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="sp3-row-label">Export settings</div>
                <div className="sp3-row-sub">Download as JSON</div>
              </div>
              <ChevronRight
                size={14}
                style={{ color: "rgba(255,255,255,0.2)", flexShrink: 0 }}
              />
            </div>

            <div className="sp3-row" style={{ cursor: "default" }}>
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(66,133,244,.12)" }}
              >
                <Database size={15} color="#90caf9" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="sp3-row-label">Cloud backup</div>
                <div className="sp3-row-sub">Sync across devices</div>
              </div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: 5,
                  background: "rgba(255,255,255,0.06)",
                  color: "rgba(255,255,255,0.25)",
                  letterSpacing: ".07em",
                  textTransform: "uppercase",
                }}
              >
                Soon
              </span>
            </div>

            <div className="sp3-action" onClick={clearSettings}>
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(229,57,53,.1)" }}
              >
                <Trash2 size={15} color="#ef9a9a" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="sp3-row-label">Reset preferences</div>
                <div className="sp3-row-sub">Financial data stays intact</div>
              </div>
              <button
                className="sp3-danger-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  clearSettings();
                }}
              >
                Reset
              </button>
            </div>
          </div>

          {/* ══ ABOUT ══ */}
          <div className="sp3-section">About</div>
          <div className="sp3-card">
            <div className="sp3-row" style={{ cursor: "default" }}>
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(66,133,244,.12)" }}
              >
                <Info size={15} color="#90caf9" />
              </div>
              <div style={{ flex: 1 }}>
                <div className="sp3-row-label">Finance Vault</div>
                <div className="sp3-row-sub">
                  v{APP_VERSION} · Built with ❤️
                </div>
              </div>
            </div>
            <div className="sp3-row" style={{ cursor: "default" }}>
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(52,168,83,.12)" }}
              >
                <Shield size={15} color="#81c784" />
              </div>
              <div style={{ flex: 1 }}>
                <div className="sp3-row-label">Security</div>
                <div className="sp3-row-sub">
                  JWT auth · Data encrypted in transit
                </div>
              </div>
            </div>
            <div className="sp3-row" style={{ cursor: "default" }}>
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(249,168,37,.1)" }}
              >
                <User size={15} color="#ffe082" />
              </div>
              <div style={{ flex: 1 }}>
                <div className="sp3-row-label">Signed in as</div>
                <div className="sp3-row-sub">{authEmail || "Unknown"}</div>
              </div>
            </div>
            <div className="sp3-row" style={{ cursor: "default" }}>
              <div
                className="sp3-row-icon"
                style={{ background: "rgba(0,172,193,.1)" }}
              >
                <Globe size={15} color="#80deea" />
              </div>
              <div style={{ flex: 1 }}>
                <div className="sp3-row-label">Active currency</div>
                <div className="sp3-row-sub">
                  {CURRENCIES[settings.currency]?.flag} {settings.currency} —{" "}
                  {CURRENCIES[settings.currency]?.symbol}{" "}
                  {CURRENCIES[settings.currency]?.name}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="sp3-footer">
          <div className="sp3-footer-status">
            <div className="sp3-pulse" />
            All systems operational
          </div>
          <span
            style={{
              fontSize: 11,
              color: "rgba(255,255,255,0.2)",
              fontFamily: "'Google Sans', sans-serif",
            }}
          >
            Finance Vault
          </span>
        </div>
      </aside>
    </>
  );
}
