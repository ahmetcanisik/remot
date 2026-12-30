import type { CurrencyCode, Project, WorkEntry } from "../types";
import { convertCurrency, DEFAULT_FX_RATES } from "./fx";

export interface MonthForecast {
  mtdEarnings: number;
  daysElapsed: number;
  daysInMonth: number;
  daysRemaining: number;
  dailyAverage: number;
  projectedMonthEnd: number;
  goalGap: number;
  requiredDailyPace: number;
  projectedGoalPct: number;
  status: "ahead" | "on_track" | "behind";
}

export interface ScheduledPayoutGroup {
  expectedDate: string;
  totalAmount: number;
  count: number;
  projectNames: string[];
  entries: WorkEntry[];
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoLocal(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function computeMonthForecast(
  entries: WorkEntry[],
  projects: Project[],
  monthlyGoal: number,
  displayCurrency: CurrencyCode,
  fxRates: Record<CurrencyCode, number> = DEFAULT_FX_RATES,
  now: Date = new Date()
): MonthForecast {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysElapsed = Math.max(1, Math.min(daysInMonth, now.getDate()));
  const daysRemaining = Math.max(0, daysInMonth - daysElapsed);

  let mtdEarnings = 0;
  for (const e of entries) {
    if (!e.date.startsWith(ym)) continue;
    const prjCurrency = projectMap.get(e.projectId)?.currency ?? displayCurrency;
    mtdEarnings += convertCurrency(e.netAmount, prjCurrency, displayCurrency, fxRates);
  }

  const dailyAverage = mtdEarnings / daysElapsed;
  const projectedMonthEnd = Number((dailyAverage * daysInMonth).toFixed(2));
  const goalGap = Number(Math.max(0, monthlyGoal - mtdEarnings).toFixed(2));
  const requiredDailyPace =
    daysRemaining > 0 ? Number((goalGap / daysRemaining).toFixed(2)) : goalGap;
  const projectedGoalPct =
    monthlyGoal > 0 ? Math.round((projectedMonthEnd / monthlyGoal) * 100) : 0;

  let status: MonthForecast["status"] = "on_track";
  if (monthlyGoal > 0) {
    if (projectedMonthEnd >= monthlyGoal * 1.05) status = "ahead";
    else if (projectedMonthEnd < monthlyGoal * 0.9) status = "behind";
  }

  return {
    mtdEarnings: Number(mtdEarnings.toFixed(2)),
    daysElapsed,
    daysInMonth,
    daysRemaining,
    dailyAverage: Number(dailyAverage.toFixed(2)),
    projectedMonthEnd,
    goalGap,
    requiredDailyPace,
    projectedGoalPct,
    status,
  };
}

export function estimateExpectedPayoutDate(
  entry: WorkEntry,
  project: Project | undefined,
  todayIso: string
): string {
  if (entry.dueDate) return entry.dueDate.slice(0, 10);

  const base = parseIsoLocal(entry.date);
  const today = parseIsoLocal(todayIso);
  const cycle = project?.payoutCycle ?? "manual";

  let candidate: Date;
  if (cycle === "weekly") {
    candidate = new Date(base);
    const day = candidate.getDay(); // 0=Sun..5=Fri..6=Sat
    const daysToFriday = (5 - day + 7) % 7;
    candidate.setDate(candidate.getDate() + (daysToFriday === 0 ? 7 : daysToFriday));
    if (candidate < today) {
      const t = new Date(today);
      const tDaysToFri = (5 - t.getDay() + 7) % 7;
      t.setDate(t.getDate() + (tDaysToFri === 0 ? 0 : tDaysToFri));
      candidate = t;
    }
  } else if (cycle === "biweekly") {
    const dayOfMonth = base.getDate();
    if (dayOfMonth <= 15) {
      candidate = new Date(base.getFullYear(), base.getMonth(), 15, 12, 0, 0);
    } else {
      candidate = new Date(base.getFullYear(), base.getMonth() + 1, 1, 12, 0, 0);
    }
    if (candidate < today) {
      candidate =
        today.getDate() <= 15
          ? new Date(today.getFullYear(), today.getMonth(), 15, 12, 0, 0)
          : new Date(today.getFullYear(), today.getMonth() + 1, 1, 12, 0, 0);
    }
  } else if (cycle === "monthly") {
    candidate = new Date(base.getFullYear(), base.getMonth() + 1, 0, 12, 0, 0);
    if (candidate < today) {
      candidate = new Date(today.getFullYear(), today.getMonth() + 1, 0, 12, 0, 0);
    }
  } else {
    candidate = new Date(base);
    candidate.setDate(candidate.getDate() + 7);
    if (candidate < today) {
      candidate = today;
    }
  }

  return toIsoDate(candidate);
}

export function buildPayoutCalendar(
  entries: WorkEntry[],
  projects: Project[],
  displayCurrency: CurrencyCode,
  fxRates: Record<CurrencyCode, number> = DEFAULT_FX_RATES,
  now: Date = new Date()
): ScheduledPayoutGroup[] {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const todayIso = toIsoDate(now);
  const groups = new Map<string, ScheduledPayoutGroup>();

  for (const e of entries) {
    if (e.status === "paid") continue;
    const prj = projectMap.get(e.projectId);
    const expectedDate = estimateExpectedPayoutDate(e, prj, todayIso);
    const converted = convertCurrency(e.netAmount, prj?.currency ?? displayCurrency, displayCurrency, fxRates);
    const existing = groups.get(expectedDate);
    if (existing) {
      existing.totalAmount = Number((existing.totalAmount + converted).toFixed(2));
      existing.count += 1;
      existing.entries.push(e);
      if (prj && !existing.projectNames.includes(prj.name)) {
        existing.projectNames.push(prj.name);
      }
    } else {
      groups.set(expectedDate, {
        expectedDate,
        totalAmount: converted,
        count: 1,
        projectNames: prj ? [prj.name] : ["Unknown"],
        entries: [e],
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.expectedDate.localeCompare(b.expectedDate)
  );
}
