// SettingsContext.tsx — manages all settings EXCEPT theme
// Theme lives in ThemeContext so it can be loaded before any other provider.
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

// ── Types ──────────────────────────────────────────────────────────────
export type AccentColor  = 'blue' | 'green' | 'purple' | 'orange';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'JPY';
export type NumberFormat = 'indian' | 'western';
export type DateFormat   = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type FiscalStart  = 1 | 4 | 7 | 10;

export interface UserProfile {
  name:   string;
  email:  string;
  avatar: string;
}

export interface AppSettings {
  accent:       AccentColor;
  currency:     CurrencyCode;
  numberFormat: NumberFormat;
  dateFormat:   DateFormat;
  fiscalStart:  FiscalStart;
  profile:      UserProfile;
}

const DEFAULTS: AppSettings = {
  accent:       'blue',
  currency:     'INR',
  numberFormat: 'indian',
  dateFormat:   'DD/MM/YYYY',
  fiscalStart:  4,
  profile: { name: 'Finance User', email: '', avatar: 'FV' },
};

const STORAGE_KEY = 'fv_settings';

function load(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* localStorage unavailable (incognito, blocked, quota exceeded) - fall back to defaults */
  }
  return DEFAULTS;
}

// ── Currency config ────────────────────────────────────────────────────
export const CURRENCIES: Record<CurrencyCode, { symbol: string; name: string; flag: string }> = {
  INR: { symbol: '₹',   name: 'Indian Rupee',     flag: '🇮🇳' },
  USD: { symbol: '$',   name: 'US Dollar',         flag: '🇺🇸' },
  EUR: { symbol: '€',   name: 'Euro',              flag: '🇪🇺' },
  GBP: { symbol: '£',   name: 'British Pound',     flag: '🇬🇧' },
  AED: { symbol: 'د.إ', name: 'UAE Dirham',        flag: '🇦🇪' },
  SGD: { symbol: 'S$',  name: 'Singapore Dollar',  flag: '🇸🇬' },
  JPY: { symbol: '¥',   name: 'Japanese Yen',      flag: '🇯🇵' },
};

export const ACCENT_COLORS: Record<AccentColor, { hex: string; label: string }> = {
  blue:   { hex: '#4285f4', label: 'Google Blue' },
  green:  { hex: '#1e8e3e', label: 'Emerald'     },
  purple: { hex: '#9c27b0', label: 'Violet'       },
  orange: { hex: '#e65100', label: 'Amber'        },
};

// ── Context ────────────────────────────────────────────────────────────
interface SettingsCtx {
  settings:       AppSettings;
  update:         (patch: Partial<AppSettings>) => void;
  updateProfile:  (patch: Partial<UserProfile>) => void;
  formatAmount:   (n: number) => string;
  currencySymbol: string;
}

const Ctx = createContext<SettingsCtx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(load);

  // Apply accent color CSS variable
  useEffect(() => {
    const hex = ACCENT_COLORS[settings.accent]?.hex ?? '#4285f4';
    document.documentElement.style.setProperty('--blue', hex);
  }, [settings.accent]);

  // Persist
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* localStorage unavailable (incognito, blocked, quota exceeded) - settings won't persist but app continues */
    }
  }, [settings]);

  const update = (patch: Partial<AppSettings>) =>
    setSettings(prev => ({ ...prev, ...patch }));

  const updateProfile = (patch: Partial<UserProfile>) =>
    setSettings(prev => ({ ...prev, profile: { ...prev.profile, ...patch } }));

  const currencySymbol = CURRENCIES[settings.currency]?.symbol ?? '₹';

  const formatAmount = (n: number): string => {
    const abs = Math.abs(Math.round(n));
    const sym = currencySymbol;
    if (settings.numberFormat === 'indian')
      return (n < 0 ? '-' : '') + sym + abs.toLocaleString('en-IN');
    return (n < 0 ? '-' : '') + sym + abs.toLocaleString('en-US');
  };

  return (
    <Ctx.Provider value={{ settings, update, updateProfile, formatAmount, currencySymbol }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}