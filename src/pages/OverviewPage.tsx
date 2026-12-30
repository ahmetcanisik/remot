import { useMemo, useState } from "react";
import { ChevronDown, Clock, MoreVertical, Plus, Timer, Upload, Zap } from "lucide-react";
import type { Timeframe } from "../types";
import { useApp } from "../store/AppContext";
import { computeOverviewMetrics, formatCurrency, formatHours } from "../lib/analytics";
import {
  BubbleBreakdownChart,
  DotMatrixChart,
  MonthlyAnalysisChart,
} from "../components/charts/DashboardCharts";
import { AiChatBar } from "../components/ai/AiChatBar";
import { AnimatedNumber } from "../components/ui/AnimatedNumber";

const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  today: "Today",
  week: "This Week",
  month: "This Month",
  year: "This Year",
  all: "All Time",
};

interface OverviewPageProps {
  chatMessageCount: number;
  chatLoading: boolean;
  onSubmitChat: (prompt: string) => void;
  onOpenChat: () => void;
  onQuickLog: () => void;
  onOpenTimer: () => void;
  onOpenProjects: () => void;
  onOpenImport: (file?: File) => void;
  onOpenSettings: () => void;
}

export function OverviewPage({
  chatMessageCount,
  chatLoading,
  onSubmitChat,
  onOpenChat,
  onQuickLog,
  onOpenTimer,
  onOpenProjects,
  onOpenImport,
  onOpenSettings,
}: OverviewPageProps) {
  const { state, syncStatus, fxRates } = useApp();
  const [timeframe, setTimeframe] = useState<Timeframe>("month");
  const [menuOpen, setMenuOpen] = useState(false);

  const isHydrating =
    syncStatus === "syncing" && state.entries.length === 0 && state.projects.length === 0;

  const metrics = useMemo(
    () =>
      computeOverviewMetrics(
        state.entries,
        state.projects,
        timeframe,
        state.settings.monthlyGoal,
        state.settings.currency,
        fxRates
      ),
    [state.entries, state.projects, timeframe, state.settings.monthlyGoal, state.settings.currency, fxRates]
  );

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date()),
    []
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Fixed-Height Single-Row AI Launcher */}
      <AiChatBar
        messageCount={chatMessageCount}
        loading={chatLoading}
        onSubmitPrompt={onSubmitChat}
        onOpenChat={onOpenChat}
        onOpenImport={onOpenImport}
        onOpenSettings={onOpenSettings}
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Work Overview
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Track your remote income across every project.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="hidden sm:inline text-xs font-medium text-[var(--t-muted)] mr-1">
            {todayFormatted}
          </span>

          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-subtle)] px-4 py-2 text-xs sm:text-[13px] font-semibold text-[var(--t-ink)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors cursor-pointer"
            >
              {TIMEFRAME_LABELS[timeframe]}
              <ChevronDown className="h-3.5 w-3.5 text-[var(--t-muted)]" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-2 z-20 w-36 rounded-2xl bg-[var(--t-surface)] p-1.5 shadow-lg border border-[var(--t-border)] animate-popover-in">
                  {(Object.keys(TIMEFRAME_LABELS) as Timeframe[]).map((tf) => (
                    <button
                      key={tf}
                      onClick={() => {
                        setTimeframe(tf);
                        setMenuOpen(false);
                      }}
                      className={`w-full text-left rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                        tf === timeframe
                          ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                          : "text-[var(--t-ink)] hover:bg-[var(--t-surface-hover)]"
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
            onClick={() => onOpenImport()}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-4 py-2 text-xs sm:text-[13px] font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>

          <button
            onClick={onQuickLog}
            className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-4 py-2 text-xs sm:text-[13px] font-semibold text-[var(--t-primary-ink)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Log
          </button>
        </div>
      </div>

      {/* Bento Grid */}
      {isHydrating ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" aria-busy="true">
          <div className="lg:col-span-5 xl:col-span-4 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-5 min-h-[420px]">
            <div className="h-5 w-28 rounded-full skeleton-shimmer" />
            <div className="h-11 w-44 rounded-2xl skeleton-shimmer" />
            <div className="flex-1 rounded-2xl skeleton-shimmer" />
          </div>
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-4">
                <div className="h-[126px] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] skeleton-shimmer" />
                <div className="h-[126px] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] skeleton-shimmer" />
              </div>
              <div className="min-h-[268px] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] skeleton-shimmer" />
            </div>
            <div className="flex-1 min-h-[280px] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] skeleton-shimmer" />
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Tall Card: Earnings + Bubbles + Bars */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 sm:p-6 flex flex-col justify-between gpu-card">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)]">
                  <Zap className="h-4 w-4" />
                </div>
                <span className="text-[14px] font-semibold text-[var(--t-ink)]">Earnings</span>
              </div>
              <button
                onClick={onOpenProjects}
                title="View Projects"
                className="h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-baseline gap-2.5 mt-4 flex-wrap">
              <AnimatedNumber
                value={metrics.totalEarnings}
                format={(n) => formatCurrency(n, state.settings.currency, 0)}
                className="text-[36px] sm:text-[40px] font-bold tracking-tight text-[var(--t-ink)] leading-none tabular-nums"
              />
              <div className="flex flex-col items-start gap-0.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                    metrics.earningsDeltaPct >= 0
                      ? "bg-[var(--t-success-bg)] text-[var(--t-success)]"
                      : "bg-[var(--t-danger-bg)] text-[var(--t-danger)]"
                  }`}
                >
                  {metrics.earningsDeltaPct >= 0 ? "+" : ""}
                  {metrics.earningsDeltaPct}%
                </span>
                <span className="text-[11px] font-medium text-[var(--t-muted)]">
                  net {TIMEFRAME_LABELS[timeframe].toLowerCase()}
                </span>
              </div>
            </div>
            {(state.settings.taxRatePercent ?? 0) > 0 && (
              <div className="text-[11px] font-semibold text-[var(--t-muted)] mt-2 tabular-nums">
                Est. take-home:{" "}
                <span className="text-[var(--t-ink)] font-bold">
                  {formatCurrency(
                    metrics.totalEarnings * (1 - (state.settings.taxRatePercent ?? 0) / 100),
                    state.settings.currency,
                    0
                  )}
                </span>{" "}
                ({state.settings.taxRatePercent}% tax reserve)
              </div>
            )}
          </div>

          <BubbleBreakdownChart items={metrics.breakdown} currency={state.settings.currency} />
        </div>

        {/* Right Side Area */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
          {/* Top Middle + Right Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Stacked Compact Cards */}
            <div className="flex flex-col gap-4">
              {/* Effective Rate */}
              <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 flex flex-col justify-between flex-1 min-h-[126px]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)]">
                      <Timer className="h-4 w-4" />
                    </div>
                    <span className="text-[14px] font-semibold text-[var(--t-ink)]">
                      Effective Rate
                    </span>
                  </div>
                  <MoreVertical className="h-4 w-4 text-[var(--t-muted)]" />
                </div>

                <div className="flex items-end justify-between gap-2 mt-4">
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <AnimatedNumber
                      value={metrics.effectiveRate}
                      format={(n) => formatCurrency(n, state.settings.currency, 0)}
                      className="text-[30px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-none"
                    />
                    <span className="text-xs font-medium text-[var(--t-muted)]">/hr</span>
                  </div>
                  <div className="text-right leading-tight">
                    <div className="text-[11px] font-medium text-[var(--t-muted)]">Avg</div>
                    <div className="text-xs font-bold text-[var(--t-ink)] tabular-nums">
                      {formatCurrency(metrics.averageRate, state.settings.currency, 0)}/hr
                    </div>
                  </div>
                </div>
              </div>

              {/* Billable Time */}
              <div
                onClick={onOpenTimer}
                className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 flex flex-col justify-between flex-1 min-h-[126px] cursor-pointer hover:border-[var(--t-border-hover)] transition-colors gpu-card"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)]">
                      <Clock className="h-4 w-4" />
                    </div>
                    <span className="text-[14px] font-semibold text-[var(--t-ink)]">
                      Billable Time
                    </span>
                  </div>
                  <MoreVertical className="h-4 w-4 text-[var(--t-muted)]" />
                </div>

                <div className="flex items-end justify-between gap-2 mt-4">
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <AnimatedNumber
                      value={metrics.totalHours}
                      format={(n) => n.toFixed(1)}
                      className="text-[30px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-none"
                    />
                    <span className="text-xs font-medium text-[var(--t-muted)]">hrs</span>
                  </div>
                  <div className="text-right leading-tight">
                    <div className="text-[11px] font-medium text-[var(--t-muted)]">Active</div>
                    <div className="text-xs font-bold text-[var(--t-ink)] tabular-nums">
                      {formatHours(metrics.totalHours)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Consistency Dot Matrix */}
            <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] flex items-center justify-center text-xs font-bold text-[var(--t-ink)]">
                      %
                    </div>
                    <span className="text-[14px] font-semibold text-[var(--t-ink)]">
                      Consistency
                    </span>
                  </div>
                  <MoreVertical className="h-4 w-4 text-[var(--t-muted)]" />
                </div>

                <div className="flex items-start gap-2 mt-4">
                  <div className="flex items-baseline gap-1 tabular-nums">
                    <AnimatedNumber
                      value={metrics.consistencyPct}
                      format={(n) => String(Math.round(n))}
                      className="text-[34px] sm:text-[38px] font-bold tracking-tight text-[var(--t-ink)] leading-none"
                    />
                    <span className="text-xs font-medium text-[var(--t-muted)]">%</span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums mt-0.5 ${
                      metrics.consistencyDeltaPct >= 0
                        ? "bg-[var(--t-success-bg)] text-[var(--t-success)]"
                        : "bg-[var(--t-danger-bg)] text-[var(--t-danger)]"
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

          {/* Bottom Wide Hero Card */}
          <div className="flex-1 min-h-[280px]">
            <MonthlyAnalysisChart
              monthlySeries={metrics.monthlySeries}
              weeklySeries={metrics.weeklySeries}
              currency={state.settings.currency}
            />
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
