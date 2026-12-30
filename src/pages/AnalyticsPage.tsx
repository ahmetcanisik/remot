import { useMemo } from "react";
import { useApp } from "../store/AppContext";
import { computeOverviewMetrics, formatCurrency, formatHours } from "../lib/analytics";
import { convertCurrency } from "../lib/fx";
import { computeMonthForecast } from "../lib/forecast";
import { AnimatedNumber } from "../components/ui/AnimatedNumber";

export function AnalyticsPage() {
  const { state, fxRates } = useApp();
  const isNordic = state.settings.theme === "nordic";
  const isNordicDark = state.settings.theme === "nordic-dark";
  const isDark = state.settings.theme === "dark";

  const { monthMetrics, weekMetrics, allMetrics } = useMemo(
    () => ({
      monthMetrics: computeOverviewMetrics(
        state.entries,
        state.projects,
        "month",
        state.settings.monthlyGoal,
        state.settings.currency,
        fxRates
      ),
      weekMetrics: computeOverviewMetrics(
        state.entries,
        state.projects,
        "week",
        state.settings.monthlyGoal,
        state.settings.currency,
        fxRates
      ),
      allMetrics: computeOverviewMetrics(
        state.entries,
        state.projects,
        "all",
        state.settings.monthlyGoal,
        state.settings.currency,
        fxRates
      ),
    }),
    [state.entries, state.projects, state.settings.monthlyGoal, state.settings.currency, fxRates]
  );

  // Sector breakdown
  const sectors = useMemo(() => {
    const sectorTotals = new Map<string, { net: number; hours: number }>();
    const projectMap = new Map(state.projects.map((p) => [p.id, p]));
    for (const e of state.entries) {
      const prj = projectMap.get(e.projectId);
      const sec = prj?.sector ?? "Other";
      const converted = convertCurrency(e.netAmount, prj?.currency, state.settings.currency, fxRates);
      const cur = sectorTotals.get(sec) ?? { net: 0, hours: 0 };
      sectorTotals.set(sec, { net: cur.net + converted, hours: cur.hours + e.hours });
    }
    return Array.from(sectorTotals.entries())
      .map(([sector, v]) => ({
        sector,
        net: v.net,
        hours: v.hours,
        rate: v.hours > 0 ? v.net / v.hours : 0,
        pct: allMetrics.totalEarnings > 0 ? Math.round((v.net / allMetrics.totalEarnings) * 100) : 0,
      }))
      .sort((a, b) => b.net - a.net);
  }, [state.entries, state.projects, state.settings.currency, fxRates, allMetrics.totalEarnings]);

  const sortedByRate = useMemo(
    () => allMetrics.breakdown.slice().sort((a, b) => b.effectiveRate - a.effectiveRate),
    [allMetrics.breakdown]
  );

  const monthGoalPct =
    state.settings.monthlyGoal > 0
      ? Math.min(100, Math.round((monthMetrics.totalEarnings / state.settings.monthlyGoal) * 100))
      : 0;
  const weekHoursPct =
    state.settings.weeklyHoursGoal > 0
      ? Math.min(100, Math.round((weekMetrics.totalHours / state.settings.weeklyHoursGoal) * 100))
      : 0;

  const maxRate = Math.max(10, ...allMetrics.breakdown.map((b) => b.effectiveRate));
  const barColors = isNordic
    ? ["#2F6FED", "#16212C", "#2E7D61", "#56657A", "#A66A12"]
    : isNordicDark
    ? ["#4C8BFF", "#34D399", "#6482A1", "#7EB0FF", "#FBBF24"]
    : isDark
    ? ["#B8B3F7", "#D4F35E", "#8E86F5", "#A3E635", "#71717A"]
    : ["#B8B3F7", "#222226", "#D4F35E", "#8E86F5", "#52525B"];

  const forecast = useMemo(
    () =>
      computeMonthForecast(
        state.entries,
        state.projects,
        state.settings.monthlyGoal,
        state.settings.currency,
        fxRates
      ),
    [state.entries, state.projects, state.settings.monthlyGoal, state.settings.currency, fxRates]
  );

  const ym = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const { monthExpenses, allExpenses } = useMemo(() => {
    let m = 0;
    let a = 0;
    for (const x of state.expenses ?? []) {
      const converted = convertCurrency(x.amount, x.currency, state.settings.currency, fxRates);
      a += converted;
      if (x.date.startsWith(ym)) m += converted;
    }
    return { monthExpenses: m, allExpenses: a };
  }, [state.expenses, ym, state.settings.currency, fxRates]);

  const taxRate = Math.min(60, Math.max(0, state.settings.taxRatePercent ?? 0));
  const monthTaxReserve = (Math.max(0, monthMetrics.totalEarnings - monthExpenses) * taxRate) / 100;
  const monthTrueProfit = monthMetrics.totalEarnings - monthExpenses - monthTaxReserve;
  const monthMarginPct =
    monthMetrics.totalEarnings > 0
      ? Math.round((monthTrueProfit / monthMetrics.totalEarnings) * 100)
      : 0;
  const allTaxReserve = (Math.max(0, allMetrics.totalEarnings - allExpenses) * taxRate) / 100;
  const allTrueProfit = allMetrics.totalEarnings - allExpenses - allTaxReserve;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
          Analytics
        </h1>
        <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
          Sector distribution, hourly efficiency, and goals.
        </p>
      </div>

      {/* Month-End Forecast */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Month-End Forecast</h2>
            <p className="text-[11px] font-medium text-[var(--t-muted)]">
              Based on your current daily pace ({forecast.daysElapsed}/{forecast.daysInMonth} days elapsed).
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              forecast.status === "ahead"
                ? "bg-[var(--t-success-bg)] text-[var(--t-success)]"
                : forecast.status === "behind"
                ? "bg-[var(--t-danger-bg)] text-[var(--t-danger)]"
                : "bg-[var(--t-info-bg)] text-[var(--t-info)]"
            }`}
          >
            {forecast.status === "ahead"
              ? "Ahead"
              : forecast.status === "behind"
              ? "Behind"
              : "On Track"}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">Projected Month</div>
            <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums mt-1">
              {formatCurrency(forecast.projectedMonthEnd, state.settings.currency, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">Daily Pace</div>
            <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums mt-1">
              {formatCurrency(forecast.dailyAverage, state.settings.currency, 0)}/day
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">Needed / Day</div>
            <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums mt-1">
              {forecast.goalGap > 0
                ? `${formatCurrency(forecast.requiredDailyPace, state.settings.currency, 0)}/day`
                : "Goal met"}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">Days Left</div>
            <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums mt-1">
              {forecast.daysRemaining}d · {forecast.projectedGoalPct}%
            </div>
          </div>
        </div>
      </div>

      {/* True Net Profit & Tax Reserve */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--t-ink)]">True Net Profit & Tax Reserve</h2>
            <p className="text-[11px] font-medium text-[var(--t-muted)]">
              Net earnings minus logged expenses and {taxRate}% estimated tax reserve.
            </p>
          </div>
          <span className="rounded-full bg-[var(--t-success-bg)] px-3 py-1 text-[11px] font-bold text-[var(--t-success)] tabular-nums">
            {monthMarginPct}% margin
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">Monthly Net</div>
            <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums mt-1">
              {formatCurrency(monthMetrics.totalEarnings, state.settings.currency, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">Expenses</div>
            <div className="text-lg font-bold text-[var(--t-danger)] tabular-nums mt-1">
              -{formatCurrency(monthExpenses, state.settings.currency, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">Tax Reserve ({taxRate}%)</div>
            <div className="text-lg font-bold text-[var(--t-warning)] tabular-nums mt-1">
              -{formatCurrency(monthTaxReserve, state.settings.currency, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--t-accent-soft)] p-3.5">
            <div className="text-[10px] font-bold uppercase text-[var(--t-accent-soft-ink)]">True Profit</div>
            <div className="text-lg font-bold text-[var(--t-accent-soft-ink)] tabular-nums mt-1">
              {formatCurrency(monthTrueProfit, state.settings.currency, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] p-3.5 col-span-2 lg:col-span-1">
            <div className="text-[10px] font-bold uppercase text-[var(--t-muted)]">All-Time Profit</div>
            <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums mt-1">
              {formatCurrency(allTrueProfit, state.settings.currency, 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Goal Progress */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-[24px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--t-hero-muted)]">
              Monthly Revenue Goal
            </span>
            <span className="rounded-full bg-[var(--t-hero-accent)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--t-hero-accent-ink)] tabular-nums">
              {monthGoalPct}%
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-4 tabular-nums">
            <AnimatedNumber
              value={monthMetrics.totalEarnings}
              format={(n) => formatCurrency(n, state.settings.currency, 0)}
              className="text-3xl sm:text-4xl font-bold"
            />
            <span className="text-xs text-[var(--t-hero-muted)]">
              / {formatCurrency(state.settings.monthlyGoal, state.settings.currency, 0)}
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-[var(--t-hero-control)] mt-5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--t-hero-accent)] chart-progress-in transition-[width] duration-500"
              style={{ width: `${monthGoalPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--t-ink)]">Weekly Hours Goal</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
              style={{
                backgroundColor: isNordic
                  ? "#E9F5F0"
                  : isNordicDark
                  ? "rgba(52, 211, 153, 0.16)"
                  : "#B8B3F7",
                color: isNordic ? "#2E7D61" : isNordicDark ? "#34D399" : "#18181B",
              }}
            >
              {weekHoursPct}%
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-4 tabular-nums">
            <AnimatedNumber
              value={weekMetrics.totalHours}
              format={(n) => formatHours(n)}
              className="text-3xl sm:text-4xl font-bold text-[var(--t-ink)]"
            />
            <span className="text-xs text-[var(--t-muted)]">/ {state.settings.weeklyHoursGoal}h</span>
          </div>
          <div className="h-3 w-full rounded-full bg-[var(--t-divider)] mt-5 overflow-hidden">
            <div
              className="h-full rounded-full chart-progress-in transition-[width] duration-500"
              style={{
                width: `${weekHoursPct}%`,
                backgroundColor: isNordic ? "#2E7D61" : isNordicDark ? "#34D399" : "#B8B3F7",
                animationDelay: "120ms",
              }}
            />
          </div>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6">
          <h2 className="text-[15px] font-bold text-[var(--t-ink)] mb-4">Earnings by Sector</h2>
          {sectors.length === 0 ? (
            <div className="py-8 text-center text-xs font-medium text-[var(--t-muted)]">
              No data yet.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {sectors.map((s, idx) => (
                <div key={s.sector} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--t-ink)]">{s.sector}</span>
                    <span className="font-bold text-[var(--t-ink)] tabular-nums">
                      {formatCurrency(s.net, state.settings.currency, 0)}{" "}
                      <span className="text-[var(--t-muted)] font-medium">({s.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[var(--t-divider)] overflow-hidden">
                    <div
                      className="h-full rounded-full chart-progress-in"
                      style={{
                        width: `${Math.max(4, s.pct)}%`,
                        backgroundColor: barColors[idx % barColors.length],
                        animationDelay: `${idx * 65}ms`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6">
          <h2 className="text-[15px] font-bold text-[var(--t-ink)] mb-4">
            Effective Hourly Rate
          </h2>
          {allMetrics.breakdown.length === 0 ? (
            <div className="py-8 text-center text-xs font-medium text-[var(--t-muted)]">
              No data yet.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {sortedByRate.map((b, idx) => (
                  <div key={b.projectId} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--t-ink)]">{b.name}</span>
                      <span className="font-bold text-[var(--t-ink)] tabular-nums">
                        {formatCurrency(b.effectiveRate, state.settings.currency, 2)}/hr
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--t-divider)] overflow-hidden">
                      <div
                        className="h-full rounded-full chart-progress-in"
                        style={{
                          width: `${Math.max(6, Math.round((b.effectiveRate / maxRate) * 100))}%`,
                          backgroundColor: barColors[idx % barColors.length],
                          animationDelay: `${idx * 65}ms`,
                        }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
