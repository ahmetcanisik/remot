import { useApp } from "../store/AppContext";
import { computeOverviewMetrics, formatCurrency, formatHours } from "../lib/analytics";

export function AnalyticsPage() {
  const { state } = useApp();
  const monthMetrics = computeOverviewMetrics(
    state.entries,
    state.platforms,
    "month",
    state.settings.monthlyGoal
  );
  const weekMetrics = computeOverviewMetrics(
    state.entries,
    state.platforms,
    "week",
    state.settings.monthlyGoal
  );
  const allMetrics = computeOverviewMetrics(
    state.entries,
    state.platforms,
    "all",
    state.settings.monthlyGoal
  );

  // Sector breakdown
  const sectorTotals = new Map<string, { net: number; hours: number }>();
  const platformMap = new Map(state.platforms.map((p) => [p.id, p]));
  for (const e of state.entries) {
    const sec = platformMap.get(e.platformId)?.sector ?? "Other";
    const cur = sectorTotals.get(sec) ?? { net: 0, hours: 0 };
    sectorTotals.set(sec, { net: cur.net + e.netAmount, hours: cur.hours + e.hours });
  }
  const sectors = Array.from(sectorTotals.entries())
    .map(([sector, v]) => ({
      sector,
      net: v.net,
      hours: v.hours,
      rate: v.hours > 0 ? v.net / v.hours : 0,
      pct: allMetrics.totalEarnings > 0 ? Math.round((v.net / allMetrics.totalEarnings) * 100) : 0,
    }))
    .sort((a, b) => b.net - a.net);

  const monthGoalPct =
    state.settings.monthlyGoal > 0
      ? Math.min(100, Math.round((monthMetrics.totalEarnings / state.settings.monthlyGoal) * 100))
      : 0;
  const weekHoursPct =
    state.settings.weeklyHoursGoal > 0
      ? Math.min(100, Math.round((weekMetrics.totalHours / state.settings.weeklyHoursGoal) * 100))
      : 0;

  const maxRate = Math.max(10, ...allMetrics.breakdown.map((b) => b.effectiveRate));
  const barColors = ["#B8B3F7", "#222226", "#D4F35E", "#8E86F5", "#52525B"];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-tight">
          Analytics
        </h1>
        <p className="text-xs sm:text-[13px] font-medium text-[#787885] mt-0.5">
          Sector distribution, hourly efficiency, and goals.
        </p>
      </div>

      {/* Goal Progress */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-[24px] bg-[#1F1F23] text-white p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white/80">Monthly Revenue Goal</span>
            <span className="rounded-full bg-[#D4F35E] px-2.5 py-0.5 text-[11px] font-bold text-[#18181B] tabular-nums">
              {monthGoalPct}%
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-4 tabular-nums">
            <span className="text-3xl sm:text-4xl font-bold">
              {formatCurrency(monthMetrics.totalEarnings, state.settings.currency, 0)}
            </span>
            <span className="text-xs text-white/50">
              / {formatCurrency(state.settings.monthlyGoal, state.settings.currency, 0)}
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-white/10 mt-5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#D4F35E] transition-all duration-500"
              style={{ width: `${monthGoalPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-[24px] bg-white p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#16161A]">Weekly Hours Goal</span>
            <span className="rounded-full bg-[#B8B3F7] px-2.5 py-0.5 text-[11px] font-bold text-[#18181B] tabular-nums">
              {weekHoursPct}%
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-4 tabular-nums">
            <span className="text-3xl sm:text-4xl font-bold text-[#16161A]">
              {formatHours(weekMetrics.totalHours)}
            </span>
            <span className="text-xs text-[#787885]">/ {state.settings.weeklyHoursGoal}h</span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#EFEFF1] mt-5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#B8B3F7] transition-all duration-500"
              style={{ width: `${weekHoursPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-[24px] bg-white p-6">
          <h2 className="text-[15px] font-bold text-[#16161A] mb-4">Earnings by Sector</h2>
          <div className="flex flex-col gap-4">
            {sectors.map((s, idx) => (
              <div key={s.sector} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#16161A]">{s.sector}</span>
                  <span className="font-bold text-[#16161A] tabular-nums">
                    {formatCurrency(s.net, state.settings.currency, 0)}{" "}
                    <span className="text-[#787885] font-medium">({s.pct}%)</span>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#EFEFF1] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, s.pct)}%`,
                      backgroundColor: barColors[idx % barColors.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] bg-white p-6">
          <h2 className="text-[15px] font-bold text-[#16161A] mb-4">Effective Hourly Rate</h2>
          <div className="flex flex-col gap-4">
            {allMetrics.breakdown
              .slice()
              .sort((a, b) => b.effectiveRate - a.effectiveRate)
              .map((b, idx) => (
                <div key={b.platformId} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#16161A]">{b.name}</span>
                    <span className="font-bold text-[#16161A] tabular-nums">
                      {formatCurrency(b.effectiveRate, state.settings.currency, 2)}/hr
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EFEFF1] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(6, Math.round((b.effectiveRate / maxRate) * 100))}%`,
                        backgroundColor: barColors[idx % barColors.length],
                      }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
