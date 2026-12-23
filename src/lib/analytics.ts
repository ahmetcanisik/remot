import type { CurrencyCode, Platform, Timeframe, WorkEntry } from "../types";

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  TRY: "₺",
};

export function formatCurrency(amount: number, currency: CurrencyCode = "USD", decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode = "USD"): string {
  const sym = CURRENCY_SYMBOLS[currency] || "$";
  if (Math.abs(amount) >= 1000) {
    const val = amount / 1000;
    return `${sym}${val >= 10 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return `${sym}${Math.round(amount)}`;
}

export function formatHours(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatStopwatch(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export function getTimeframeRange(timeframe: Timeframe): {
  start: Date | null;
  end: Date;
  prevStart: Date | null;
  prevEnd: Date | null;
} {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (timeframe === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const prevStart = new Date(start);
    prevStart.setDate(prevStart.getDate() - 1);
    const prevEnd = new Date(start.getTime() - 1);
    return { start, end, prevStart, prevEnd };
  }
  if (timeframe === "week") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(start);
    prevStart.setDate(prevStart.getDate() - 7);
    return { start, end, prevStart, prevEnd };
  }
  if (timeframe === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { start, end, prevStart, prevEnd };
  }
  if (timeframe === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(now.getFullYear() - 1, 0, 1);
    return { start, end, prevStart, prevEnd };
  }
  return { start: null, end, prevStart: null, prevEnd: null };
}

function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function filterEntriesByTimeframe(entries: WorkEntry[], timeframe: Timeframe): WorkEntry[] {
  const { start, end } = getTimeframeRange(timeframe);
  if (!start) return entries;
  return entries.filter((e) => {
    const d = parseLocalDate(e.date);
    return d >= start && d <= end;
  });
}

export function filterEntriesInRange(entries: WorkEntry[], start: Date | null, end: Date | null): WorkEntry[] {
  if (!start || !end) return [];
  return entries.filter((e) => {
    const d = parseLocalDate(e.date);
    return d >= start && d <= end;
  });
}

export interface PlatformBreakdown {
  platformId: string;
  name: string;
  sector: string;
  amount: number;
  hours: number;
  percent: number;
  colorHex: string;
  colorText: string;
  effectiveRate: number;
}

export interface SeriesPoint {
  key: string;
  label: string;
  earnings: number;
  hours: number;
  efficiency: number;
  isCurrent: boolean;
}

export interface OverviewMetrics {
  totalEarnings: number;
  earningsDeltaPct: number;
  totalHours: number;
  effectiveRate: number;
  averageRate: number;
  consistencyPct: number;
  consistencyDeltaPct: number;
  breakdown: PlatformBreakdown[];
  dotMatrix: number[];
  monthlySeries: SeriesPoint[];
  weeklySeries: SeriesPoint[];
}

const COLOR_MAP: Record<string, { hex: string; text: string }> = {
  lavender: { hex: "#B8B3F7", text: "#16161A" },
  charcoal: { hex: "#222226", text: "#FFFFFF" },
  lime: { hex: "#D4F35E", text: "#16161A" },
  slate: { hex: "#52525B", text: "#FFFFFF" },
  indigo: { hex: "#8E86F5", text: "#FFFFFF" },
  emerald: { hex: "#A3E635", text: "#16161A" },
};

export function computeOverviewMetrics(
  entries: WorkEntry[],
  platforms: Platform[],
  timeframe: Timeframe,
  monthlyGoal: number
): OverviewMetrics {
  const platformMap = new Map(platforms.map((p) => [p.id, p]));
  const currentEntries = filterEntriesByTimeframe(entries, timeframe);
  const { prevStart, prevEnd } = getTimeframeRange(timeframe);
  const prevEntries = filterEntriesInRange(entries, prevStart, prevEnd);

  const totalEarnings = currentEntries.reduce((s, e) => s + e.netAmount, 0);
  const prevEarnings = prevEntries.reduce((s, e) => s + e.netAmount, 0);
  const earningsDeltaPct =
    prevEarnings > 0
      ? Math.round(((totalEarnings - prevEarnings) / prevEarnings) * 100)
      : totalEarnings > 0
      ? 100
      : 0;

  const totalHours = currentEntries.reduce((s, e) => s + e.hours, 0);
  const effectiveRate = totalHours > 0 ? totalEarnings / totalHours : 0;

  const allHours = entries.reduce((s, e) => s + e.hours, 0);
  const allNet = entries.reduce((s, e) => s + e.netAmount, 0);
  const averageRate = allHours > 0 ? allNet / allHours : 0;

  // Platform breakdown
  const byPlatform = new Map<string, { amount: number; hours: number }>();
  for (const e of currentEntries) {
    const prev = byPlatform.get(e.platformId) ?? { amount: 0, hours: 0 };
    byPlatform.set(e.platformId, {
      amount: prev.amount + e.netAmount,
      hours: prev.hours + e.hours,
    });
  }

  const breakdown: PlatformBreakdown[] = Array.from(byPlatform.entries())
    .map(([platformId, stats]) => {
      const p = platformMap.get(platformId);
      const style = COLOR_MAP[p?.color ?? "lavender"] ?? COLOR_MAP.lavender;
      return {
        platformId,
        name: p?.name ?? "Unknown",
        sector: p?.sector ?? "Other",
        amount: stats.amount,
        hours: stats.hours,
        percent: totalEarnings > 0 ? Math.round((stats.amount / totalEarnings) * 100) : 0,
        colorHex: style.hex,
        colorText: style.text,
        effectiveRate: stats.hours > 0 ? stats.amount / stats.hours : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // Dot matrix (12 columns representing last 12 days)
  const dotMatrix: number[] = [];
  const today = new Date();
  let activeDaysRecent = 0;
  let activeDaysPrev = 0;
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const hrs = entries
      .filter((e) => e.date === key)
      .reduce((s, e) => s + e.hours, 0);
    if (hrs > 0) activeDaysRecent++;
    const level = hrs === 0 ? 1 : hrs < 2 ? 2 : hrs < 4 ? 3 : hrs < 6 ? 4 : hrs < 8 ? 5 : 6;
    dotMatrix.push(level);
  }
  for (let i = 23; i >= 12; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    if (entries.some((e) => e.date === key)) activeDaysPrev++;
  }
  const consistencyPct = Math.round((activeDaysRecent / 12) * 100);
  const prevConsistencyPct = Math.round((activeDaysPrev / 12) * 100);
  const consistencyDeltaPct = consistencyPct - prevConsistencyPct;

  // Monthly 7-point series
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthlySeries: SeriesPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const mEntries = entries.filter((e) => e.date.startsWith(ym));
    const earn = mEntries.reduce((s, e) => s + e.netAmount, 0);
    const hrs = mEntries.reduce((s, e) => s + e.hours, 0);
    const eff = monthlyGoal > 0 ? Math.min(100, Math.round((earn / monthlyGoal) * 100)) : 0;
    monthlySeries.push({
      key: ym,
      label: monthNames[d.getMonth()],
      earnings: Math.round(earn),
      hours: Number(hrs.toFixed(1)),
      efficiency: eff,
      isCurrent: i === 0,
    });
  }

  // Weekly 7-point series
  const weeklyGoal = monthlyGoal / 4.3;
  const weeklySeries: SeriesPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const wEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i * 7, 23, 59, 59, 999);
    const wStart = new Date(wEnd.getFullYear(), wEnd.getMonth(), wEnd.getDate() - 6, 0, 0, 0, 0);
    const wEntries = entries.filter((e) => {
      const ed = parseLocalDate(e.date);
      return ed >= wStart && ed <= wEnd;
    });
    const earn = wEntries.reduce((s, e) => s + e.netAmount, 0);
    const hrs = wEntries.reduce((s, e) => s + e.hours, 0);
    const eff = weeklyGoal > 0 ? Math.min(100, Math.round((earn / weeklyGoal) * 100)) : 0;
    weeklySeries.push({
      key: wEnd.toISOString().slice(0, 10),
      label: i === 0 ? "Now" : `W-${i}`,
      earnings: Math.round(earn),
      hours: Number(hrs.toFixed(1)),
      efficiency: eff,
      isCurrent: i === 0,
    });
  }

  return {
    totalEarnings,
    earningsDeltaPct,
    totalHours,
    effectiveRate,
    averageRate,
    consistencyPct,
    consistencyDeltaPct,
    breakdown,
    dotMatrix,
    monthlySeries,
    weeklySeries,
  };
}

export function entriesToCsv(entries: WorkEntry[], platforms: Platform[]): string {
  const map = new Map(platforms.map((p) => [p.id, p]));
  const header = ["Date", "Platform", "Sector", "Title", "Hours", "Quantity", "Rate", "Gross", "Fee", "Net", "Status", "Paid At"];
  const rows = entries
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => {
      const p = map.get(e.platformId);
      const escape = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      return [
        e.date,
        p?.name ?? "Unknown",
        p?.sector ?? "Other",
        e.title,
        e.hours,
        e.quantity,
        e.rate,
        e.grossAmount.toFixed(2),
        e.feeAmount.toFixed(2),
        e.netAmount.toFixed(2),
        e.status,
        e.paidAt ?? "",
      ]
        .map(escape)
        .join(",");
    });
  return [header.join(","), ...rows].join("\n");
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
