import type { CurrencyCode } from "../types";

export const FX_STORAGE_KEY = "remot_fx_rates_v1";
const FX_REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

export const DEFAULT_FX_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  TRY: 36.5,
};

export interface CachedFxRates {
  rates: Record<CurrencyCode, number>;
  updatedAt: string | null;
}

function sanitizeRates(raw: unknown): Record<CurrencyCode, number> | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const eur = Number(obj.EUR);
  const gbp = Number(obj.GBP);
  const tryRate = Number(obj.TRY);
  if (
    !Number.isFinite(eur) ||
    eur <= 0 ||
    !Number.isFinite(gbp) ||
    gbp <= 0 ||
    !Number.isFinite(tryRate) ||
    tryRate <= 0
  ) {
    return null;
  }
  return {
    USD: 1,
    EUR: eur,
    GBP: gbp,
    TRY: tryRate,
  };
}

export function loadCachedFxRates(): CachedFxRates {
  try {
    const raw = localStorage.getItem(FX_STORAGE_KEY);
    if (!raw) return { rates: { ...DEFAULT_FX_RATES }, updatedAt: null };
    const parsed = JSON.parse(raw) as { rates?: unknown; updatedAt?: unknown };
    const rates = sanitizeRates(parsed.rates);
    if (!rates) return { rates: { ...DEFAULT_FX_RATES }, updatedAt: null };
    return {
      rates,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return { rates: { ...DEFAULT_FX_RATES }, updatedAt: null };
  }
}

export function isFxCacheStale(updatedAt: string | null): boolean {
  if (!updatedAt) return true;
  const ms = Date.parse(updatedAt);
  if (!Number.isFinite(ms)) return true;
  return Date.now() - ms > FX_REFRESH_INTERVAL_MS;
}

export async function fetchLiveFxRates(): Promise<{
  rates: Record<CurrencyCode, number>;
  updatedAt: string;
}> {
  const cached = loadCachedFxRates();
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`FX request failed (${res.status})`);
    const data = (await res.json()) as { rates?: unknown };
    const rates = sanitizeRates(data.rates);
    if (!rates) throw new Error("Invalid FX rate payload");
    const updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(FX_STORAGE_KEY, JSON.stringify({ rates, updatedAt }));
    } catch {
      // ignore storage errors
    }
    return { rates, updatedAt };
  } catch {
    return {
      rates: cached.rates,
      updatedAt: cached.updatedAt ?? new Date().toISOString(),
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode | undefined,
  to: CurrencyCode,
  rates: Record<CurrencyCode, number> = DEFAULT_FX_RATES
): number {
  if (!Number.isFinite(amount)) return 0;
  if (!from || from === to) return amount;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (!Number.isFinite(fromRate) || fromRate <= 0 || !Number.isFinite(toRate) || toRate <= 0) {
    return amount;
  }
  return Number(((amount / fromRate) * toRate).toFixed(2));
}
