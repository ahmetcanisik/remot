import { useState } from "react";
import { ChevronDown, MoreVertical, Plus, Timer, Zap, Clock } from "lucide-react";
import type { Timeframe } from "../types";
import { useApp } from "../store/AppContext";
import { computeOverviewMetrics, formatCurrency, formatHours } from "../lib/analytics";
import { BubbleBreakdownChart, DotMatrixChart, MonthlyAnalysisChart } from "../components/charts/DashboardCharts";

const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  today: "Today",
  week: "This Week",
  month: "This Month",
  year: "This Year",
  all: "All Time",
};

interface OverviewPageProps {
  onQuickLog: () => void;
  onOpenTimer: () => void;
  onOpenPlatforms: () => void;
}

export function OverviewPage({ onQuickLog, onOpenTimer, onOpenPlatforms }: OverviewPageProps) {
  const { state } = useApp();
  const [timeframe, setTimeframe] = useState<Timeframe>("month");
  const [menuOpen, setMenuOpen] = useState(false);

  const metrics = computeOverviewMetrics(
    state.entries,
    state.platforms,
    timeframe,
    state.settings.monthlyGoal
  );

  const todayFormatted = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-[#16161A] leading-tight">
            Work Overview
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[#787885] mt-0.5">
            Track your remote income across every platform.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="hidden sm:inline text-xs font-medium text-[#787885] mr-1">
            {todayFormatted}
          </span>

          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-[#F7F7F9] px-4 py-2 text-xs sm:text-[13px] font-semibold text-[#16161A] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors cursor-pointer"
            >
              {TIMEFRAME_LABELS[timeframe]}
              <ChevronDown className="h-3.5 w-3.5 text-[#787885]" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-2 z-20 w-36 rounded-2xl bg-white p-1.5 shadow-lg border border-[#EFEFF1]">
                  {(Object.keys(TIMEFRAME_LABELS) as Timeframe[]).map((tf) => (
                    <button
                      key={tf}
                      onClick={() => {
                        setTimeframe(tf);
                        setMenuOpen(false);
                      }}
                      className={`w-full text-left rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                        tf === timeframe
                          ? "bg-[#18181B] text-white"
                          : "text-[#16161A] hover:bg-[#EFEFF1]"
                      }`}
                    >
                      {TIMEFRAME_LABELS[tf]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            onClick={onQuickLog}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] hover:bg-[#2A2A2F] px-4 py-2 text-xs sm:text-[13px] font-semibold text-white transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Log
          </button>
        </div>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Tall Card: Earnings + Bubbles + Bars */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-[24px] bg-white p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-[#EFEFF1] flex items-center justify-center text-[#16161A]">
                  <Zap className="h-4 w-4" />
                </div>
                <span className="text-[14px] font-semibold text-[#16161A]">Earnings</span>
              </div>
              <button
                onClick={onOpenPlatforms}
                title="View Platforms"
                className="h-7 w-7 rounded-full hover:bg-[#EFEFF1] flex items-center justify-center text-[#787885] cursor-pointer"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-baseline gap-2.5 mt-4 flex-wrap">
              <span className="text-[36px] sm:text-[40px] font-bold tracking-tight text-[#16161A] leading-none tabular-nums">
                {formatCurrency(metrics.totalEarnings, state.settings.currency, 0)}
              </span>
              <div className="flex flex-col items-start gap-0.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                    metrics.earningsDeltaPct >= 0
                      ? "bg-[#D4F35E] text-[#16161A]"
                      : "bg-[#18181B] text-white"
                  }`}
                >
                  {metrics.earningsDeltaPct >= 0 ? "+" : ""}
                  {metrics.earningsDeltaPct}%
                </span>
                <span className="text-[11px] font-medium text-[#787885]">
                  net {TIMEFRAME_LABELS[timeframe].toLowerCase()}
                </span>
              </div>
            </div>
          </div>

          <BubbleBreakdownChart
            items={metrics.breakdown}
            currency={state.settings.currency}
          />
        </div>

        {/* Right Side Area */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
          {/* Top Middle + Right Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Stacked Compact Cards */}
            <div className="flex flex-col gap-4">
              {/* Effective Rate */}
              <div className="rounded-[24px] bg-white p-5 flex flex-col justify-between flex-1 min-h-[126px]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-[#EFEFF1] flex items-center justify-center text-[#16161A]">
                      <Timer className="h-4 w-4" />
                    </div>
                    <span className="text-[14px] font-semibold text-[#16161A]">Effective Rate</span>
                  </div>
                  <MoreVertical className="h-4 w-4 text-[#787885]" />
                </div>

                <div className="flex items-end justify-between gap-2 mt-4">
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-[30px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-none">
                      {formatCurrency(metrics.effectiveRate, state.settings.currency, 0)}
                    </span>
                    <span className="text-xs font-medium text-[#787885]">/hr</span>
                  </div>
                  <div className="text-right leading-tight">
                    <div className="text-[11px] font-medium text-[#787885]">Avg</div>
                    <div className="text-xs font-bold text-[#16161A] tabular-nums">
                      {formatCurrency(metrics.averageRate, state.settings.currency, 0)}/hr
                    </div>
                  </div>
                </div>
              </div>

              {/* Billable Time */}
              <div
                onClick={onOpenTimer}
                className="rounded-[24px] bg-white p-5 flex flex-col justify-between flex-1 min-h-[126px] cursor-pointer hover:ring-1 hover:ring-[#18181B]/10 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-[#EFEFF1] flex items-center justify-center text-[#16161A]">
                      <Clock className="h-4 w-4" />
                    </div>
                    <span className="text-[14px] font-semibold text-[#16161A]">Billable Time</span>
                  </div>
                  <MoreVertical className="h-4 w-4 text-[#787885]" />
                </div>

                <div className="flex items-end justify-between gap-2 mt-4">
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-[30px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-none">
                      {metrics.totalHours.toFixed(1)}
                    </span>
                    <span className="text-xs font-medium text-[#787885]">hrs</span>
                  </div>
                  <div className="text-right leading-tight">
                    <div className="text-[11px] font-medium text-[#787885]">Active</div>
                    <div className="text-xs font-bold text-[#16161A] tabular-nums">
                      {formatHours(metrics.totalHours)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Consistency Dot Matrix */}
            <div className="rounded-[24px] bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-[#EFEFF1] flex items-center justify-center text-xs font-bold text-[#16161A]">
                      %
                    </div>
                    <span className="text-[14px] font-semibold text-[#16161A]">Consistency</span>
                  </div>
                  <MoreVertical className="h-4 w-4 text-[#787885]" />
                </div>

                <div className="flex items-start gap-2 mt-4">
                  <div className="flex items-baseline gap-1 tabular-nums">
                    <span className="text-[34px] sm:text-[38px] font-bold tracking-tight text-[#16161A] leading-none">
                      {metrics.consistencyPct}
                    </span>
                    <span className="text-xs font-medium text-[#787885]">%</span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums mt-0.5 ${
                      metrics.consistencyDeltaPct >= 0
                        ? "bg-[#D4F35E] text-[#16161A]"
                        : "bg-[#18181B] text-white"
                    }`}
                  >
                    {metrics.consistencyDeltaPct >= 0 ? "+" : ""}
                    {metrics.consistencyDeltaPct}%
                  </span>
                </div>
              </div>

              <DotMatrixChart values={metrics.dotMatrix} />
            </div>
          </div>

          {/* Bottom Wide Dark Card */}
          <div className="flex-1 min-h-[280px]">
            <MonthlyAnalysisChart
              monthlySeries={metrics.monthlySeries}
              weeklySeries={metrics.weeklySeries}
              currency={state.settings.currency}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
