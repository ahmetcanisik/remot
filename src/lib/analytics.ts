import type { CurrencyCode, Project, Timeframe, WorkEntry } from "../types";
import { convertCurrency, DEFAULT_FX_RATES } from "./fx";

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

export interface ProjectBreakdown {
  projectId: string;
  name: string;
  platform: string;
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
  breakdown: ProjectBreakdown[];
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
  projects: Project[],
  timeframe: Timeframe,
  monthlyGoal: number,
  targetCurrency?: CurrencyCode,
  fxRates: Record<CurrencyCode, number> = DEFAULT_FX_RATES
): OverviewMetrics {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const toTarget = (entry: WorkEntry): number => {
    if (!targetCurrency) return entry.netAmount;
    const fromCurrency = projectMap.get(entry.projectId)?.currency ?? targetCurrency;
    return convertCurrency(entry.netAmount, fromCurrency, targetCurrency, fxRates);
  };

  const currentEntries = filterEntriesByTimeframe(entries, timeframe);
  const { prevStart, prevEnd } = getTimeframeRange(timeframe);
  const prevEntries = filterEntriesInRange(entries, prevStart, prevEnd);

  const totalEarnings = currentEntries.reduce((s, e) => s + toTarget(e), 0);
  const prevEarnings = prevEntries.reduce((s, e) => s + toTarget(e), 0);
  const earningsDeltaPct =
    prevEarnings > 0
      ? Math.round(((totalEarnings - prevEarnings) / prevEarnings) * 100)
      : totalEarnings > 0
      ? 100
      : 0;

  const totalHours = currentEntries.reduce((s, e) => s + e.hours, 0);
  const effectiveRate = totalHours > 0 ? totalEarnings / totalHours : 0;

  const allHours = entries.reduce((s, e) => s + e.hours, 0);
  const allNet = entries.reduce((s, e) => s + toTarget(e), 0);
  const averageRate = allHours > 0 ? allNet / allHours : 0;

  // Project breakdown
  const byProject = new Map<string, { amount: number; hours: number }>();
  for (const e of currentEntries) {
    const prev = byProject.get(e.projectId) ?? { amount: 0, hours: 0 };
    byProject.set(e.projectId, {
      amount: prev.amount + toTarget(e),
      hours: prev.hours + e.hours,
    });
  }

  const breakdown: ProjectBreakdown[] = Array.from(byProject.entries())
    .map(([projectId, stats]) => {
      const p = projectMap.get(projectId);
      const style = COLOR_MAP[p?.color ?? "lavender"] ?? COLOR_MAP.lavender;
      return {
        projectId,
        name: p?.name ?? "Unknown",
        platform: p?.platform ?? p?.name ?? "Other",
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
    const earn = mEntries.reduce((s, e) => s + toTarget(e), 0);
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
    const earn = wEntries.reduce((s, e) => s + toTarget(e), 0);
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

export function entriesToCsv(entries: WorkEntry[], projects: Project[]): string {
  const map = new Map(projects.map((p) => [p.id, p]));
  const header = ["Date", "Project", "Platform", "Sector", "Title", "Hours", "Quantity", "Rate", "Gross", "Fee", "Net", "Status", "Paid At"];
  const rows = entries
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => {
      const p = map.get(e.projectId);
      const escape = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      return [
        e.date,
        p?.name ?? "Unknown",
        p?.platform ?? p?.name ?? "Other",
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

export function downloadBinaryFile(filename: string, data: Uint8Array, mime: string) {
  const blob = new Blob([data.slice()], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export type DataFormat = "json" | "csv" | "xml" | "xlsx" | "pdf";

function escapeXml(value: string | number): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function entriesToXml(
  entries: WorkEntry[],
  projects: Project[],
  currency: CurrencyCode
): string {
  const map = new Map(projects.map((p) => [p.id, p]));
  const sorted = entries.slice().sort((a, b) => b.date.localeCompare(a.date));
  const totalNet = sorted.reduce((s, e) => s + e.netAmount, 0);

  const items = sorted.map((e) => {
    const p = map.get(e.projectId);
    return [
      `  <entry date="${escapeXml(e.date)}" project="${escapeXml(p?.name ?? "Unknown")}" platform="${escapeXml(p?.platform ?? p?.name ?? "Other")}" sector="${escapeXml(p?.sector ?? "Other")}" status="${escapeXml(e.status)}">`,
      `    <title>${escapeXml(e.title)}</title>`,
      `    <hours>${e.hours}</hours>`,
      `    <quantity>${e.quantity}</quantity>`,
      `    <rate>${e.rate.toFixed(2)}</rate>`,
      `    <gross>${e.grossAmount.toFixed(2)}</gross>`,
      `    <fee>${e.feeAmount.toFixed(2)}</fee>`,
      `    <net>${e.netAmount.toFixed(2)}</net>`,
      `    <paidAt>${escapeXml(e.paidAt ?? "")}</paidAt>`,
      "  </entry>",
    ].join("\n");
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<statement currency="${escapeXml(currency)}" count="${sorted.length}">`,
    ...items,
    `  <summary totalNet="${totalNet.toFixed(2)}" />`,
    "</statement>",
  ].join("\n");
}

function crc32Bytes(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c ^= data[i];
    for (let j = 0; j < 8; j++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoredZip(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32Bytes(dataBytes);

    const lh = new Uint8Array(30);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);

    localParts.push(lh, nameBytes, dataBytes);

    const ch = new Uint8Array(46);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);

    centralParts.push(ch, nameBytes);
    offset += lh.length + nameBytes.length + dataBytes.length;
  }

  const cdLength = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdLength, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const allParts = [...localParts, ...centralParts, eocd];
  const totalLen = allParts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of allParts) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function colIndexToRef(idx: number): string {
  let n = idx + 1;
  let ref = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    ref = String.fromCharCode(65 + rem) + ref;
    n = Math.floor((n - 1) / 26);
  }
  return ref;
}

export function entriesToXlsxBytes(entries: WorkEntry[], projects: Project[]): Uint8Array {
  const map = new Map(projects.map((p) => [p.id, p]));
  const header = ["Date", "Project", "Platform", "Sector", "Title", "Hours", "Quantity", "Rate", "Gross", "Fee", "Net", "Status", "Paid At"];
  const sorted = entries.slice().sort((a, b) => b.date.localeCompare(a.date));
  const dataRows: Array<Array<string | number>> = [
    header,
    ...sorted.map((e) => {
      const p = map.get(e.projectId);
      return [
        e.date,
        p?.name ?? "Unknown",
        p?.platform ?? p?.name ?? "Other",
        p?.sector ?? "Other",
        e.title,
        e.hours,
        e.quantity,
        Number(e.rate.toFixed(2)),
        Number(e.grossAmount.toFixed(2)),
        Number(e.feeAmount.toFixed(2)),
        Number(e.netAmount.toFixed(2)),
        e.status,
        e.paidAt ?? "",
      ];
    }),
  ];

  const sharedStrings: string[] = [];
  const sharedMap = new Map<string, number>();
  const getSharedIndex = (s: string) => {
    const existing = sharedMap.get(s);
    if (existing !== undefined) return existing;
    const idx = sharedStrings.length;
    sharedStrings.push(s);
    sharedMap.set(s, idx);
    return idx;
  };

  const rowsXml = dataRows
    .map((row, rIdx) => {
      const cells = row
        .map((val, cIdx) => {
          const ref = `${colIndexToRef(cIdx)}${rIdx + 1}`;
          if (typeof val === "number" && Number.isFinite(val)) {
            return `<c r="${ref}"><v>${val}</v></c>`;
          }
          const idx = getSharedIndex(String(val));
          return `<c r="${ref}" t="s"><v>${idx}</v></c>`;
        })
        .join("");
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join("");

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Entries" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

  const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">${sharedStrings
    .map((s) => `<si><t>${escapeXml(s)}</t></si>`)
    .join("")}</sst>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`;

  return buildStoredZip([
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "xl/workbook.xml", content: workbook },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRels },
    { name: "xl/sharedStrings.xml", content: sharedStringsXml },
    { name: "xl/worksheets/sheet1.xml", content: sheetXml },
  ]);
}

function toPdfAscii(input: string): string {
  const map: Record<string, string> = {
    ğ: "g", Ğ: "G", ü: "u", Ü: "U", ş: "s", Ş: "S",
    ö: "o", Ö: "O", ç: "c", Ç: "C", ı: "i", İ: "I",
    "₺": "TRY ", "€": "EUR ", "£": "GBP ", "—": "-", "–": "-",
  };
  return input
    .replace(/[ğĞüÜşŞöÖçÇıİ₺€£—–]/g, (ch) => map[ch] ?? ch)
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function pad(text: string, width: number): string {
  const clean = text.length > width ? `${text.slice(0, width - 1)}.` : text;
  return clean.padEnd(width, " ");
}

export function entriesToPdfBytes(
  entries: WorkEntry[],
  projects: Project[],
  currency: CurrencyCode
): Uint8Array {
  const map = new Map(projects.map((p) => [p.id, p]));
  const sorted = entries.slice().sort((a, b) => b.date.localeCompare(a.date));
  const totalNet = sorted.reduce((s, e) => s + e.netAmount, 0);
  const totalHours = sorted.reduce((s, e) => s + e.hours, 0);
  const today = new Date().toISOString().slice(0, 10);

  const lines: string[] = [
    `REMOT EARNINGS STATEMENT (${today})`,
    `Currency: ${currency} | Entries: ${sorted.length} | Hours: ${totalHours.toFixed(2)} | Total Net: ${totalNet.toFixed(2)} ${currency}`,
    "-".repeat(88),
    `${pad("DATE", 11)} ${pad("PROJECT", 14)} ${pad("TITLE", 28)} ${pad("HRS", 6)} ${pad("NET", 11)} STATUS`,
    "-".repeat(88),
  ];

  for (const e of sorted) {
    const pName = map.get(e.projectId)?.name ?? "Unknown";
    lines.push(
      `${pad(e.date, 11)} ${pad(pName, 14)} ${pad(e.title, 28)} ${pad(e.hours.toFixed(1), 6)} ${pad(e.netAmount.toFixed(2), 11)} ${e.status}`
    );
  }

  lines.push("-".repeat(88));
  lines.push(`TOTAL NET: ${totalNet.toFixed(2)} ${currency}`);

  const linesPerPage = 40;
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push(["REMOT EARNINGS STATEMENT - No entries."]);

  const objects: string[] = [];
  const pageObjNums: number[] = [];
  const fontObjNum = 3;
  // Obj 1: Catalog, Obj 2: Pages, Obj 3: Font
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(""); // Placeholder for Pages
  objects.push("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n");

  for (const pageLines of pages) {
    const streamCommands = [
      "BT",
      "/F1 8.5 Tf",
      "36 756 Td",
      "14 TL",
      ...pageLines.map((ln) => `(${toPdfAscii(ln)}) Tj T*`),
      "ET",
    ].join("\n");

    const contentObjNum = objects.length + 1;
    const pageObjNum = contentObjNum + 1;
    pageObjNums.push(pageObjNum);

    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${streamCommands.length} >>\nstream\n${streamCommands}\nendstream\nendobj\n`
    );
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObjNum} 0 R /Resources << /Font << /F1 ${fontObjNum} 0 R >> >> >>\nendobj\n`
    );
  }

  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>\nendobj\n`;

  const encoder = new TextEncoder();
  const header = "%PDF-1.4\n";
  const parts: string[] = [header];
  const offsets: number[] = [0];
  let cursor = header.length;

  for (const obj of objects) {
    offsets.push(cursor);
    parts.push(obj);
    cursor += obj.length;
  }

  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${cursor}\n%%EOF\n`;
  parts.push(xref, trailer);

  return encoder.encode(parts.join(""));
}
