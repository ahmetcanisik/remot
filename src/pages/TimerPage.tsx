import { memo, useEffect, useMemo, useState } from "react";
import { Pause, Play, Square, Trash2 } from "lucide-react";
import { PROJECT_COLORS, type ActiveTimer, type CurrencyCode } from "../types";
import { getTimerElapsedMs, useApp } from "../store/AppContext";
import { CURRENCY_SYMBOLS, formatCurrency, formatStopwatch } from "../lib/analytics";
import { ThemedSelect } from "../components/ui/ThemedSelect";
import { PAGE_SIZE, Pagination, paginate } from "../components/ui/Pagination";

const LiveTimerReadout = memo(function LiveTimerReadout({
  timer,
  activeRate,
  currency,
}: {
  timer: ActiveTimer | null;
  activeRate: number;
  currency: CurrencyCode;
}) {
  const [elapsed, setElapsed] = useState(() => getTimerElapsedMs(timer));

  useEffect(() => {
    setElapsed(getTimerElapsedMs(timer));
    if (!timer?.running) return;
    const id = window.setInterval(() => setElapsed(getTimerElapsedMs(timer)), 250);
    return () => window.clearInterval(id);
  }, [timer]);

  const liveEarn = (elapsed / 3_600_000) * activeRate;
  const sym = CURRENCY_SYMBOLS[currency];

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-control)] px-3 py-1 text-[11px] font-semibold">
          <span
            className={`h-2 w-2 rounded-full ${
              timer?.running
                ? "bg-[var(--t-hero-accent)] animate-pulse"
                : "bg-[var(--t-hero-muted)]"
            }`}
          />
          {timer?.running ? "Running" : timer ? "Paused" : "Ready"}
        </div>
        <div className="text-[52px] sm:text-[72px] font-bold tracking-tight leading-none tabular-nums mt-4">
          {formatStopwatch(elapsed)}
        </div>
      </div>

      <div className="rounded-3xl bg-[var(--t-hero-control)] px-6 py-4 text-right">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--t-hero-muted)]">
          Live Estimate
        </div>
        <div className="text-3xl sm:text-4xl font-bold text-[var(--t-hero-accent)] tabular-nums mt-1">
          {formatCurrency(liveEarn, currency, 2)}
        </div>
        <div className="text-xs text-[var(--t-hero-muted)] mt-0.5 tabular-nums">
          {sym}
          {activeRate}/hr
        </div>
      </div>
    </div>
  );
});

export function TimerPage() {
  const {
    state,
    startTimer,
    pauseTimer,
    resumeTimer,
    updateTimerMeta,
    stopAndSaveTimer,
    discardTimer,
  } = useApp();

  const [draftProjectId, setDraftProjectId] = useState(() => state.projects[0]?.id ?? "");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftRate, setDraftRate] = useState(() => String(state.projects[0]?.defaultRate ?? 30));
  const [page, setPage] = useState(1);

  const isNordic = state.settings.theme === "nordic";

  useEffect(() => {
    if (!draftProjectId && state.projects[0]) {
      setDraftProjectId(state.projects[0].id);
      setDraftRate(String(state.projects[0].defaultRate));
    }
  }, [state.projects, draftProjectId]);

  const activeProjectId = state.timer?.projectId ?? draftProjectId;
  const activeTitle = state.timer?.title ?? draftTitle;
  const activeRate = state.timer ? state.timer.rate : Math.max(0, Number(draftRate) || 0);
  const sym = CURRENCY_SYMBOLS[state.settings.currency];

  const projectMap = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects]
  );

  const projectOptions = useMemo(
    () =>
      state.projects.map((p) => ({
        value: p.id,
        label: p.platform && p.platform !== p.name ? `${p.name} (${p.platform})` : p.name,
        dotColor: (PROJECT_COLORS[p.color] ?? PROJECT_COLORS.lavender).hex,
      })),
    [state.projects]
  );

  const handleStart = () => {
    if (!draftProjectId) return;
    startTimer(
      draftProjectId,
      draftTitle.trim() || "Focus Session",
      Math.max(0, Number(draftRate) || 0)
    );
  };

  const recent = useMemo(
    () =>
      state.entries
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.entries]
  );

  const pagedRecent = useMemo(() => paginate(recent, page, PAGE_SIZE), [recent, page]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
          Timer
        </h1>
        <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
          Track billable hours and log directly to payouts.
        </p>
      </div>

      {/* Hero Timer Card */}
      <div className="rounded-[28px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-6 sm:p-8 flex flex-col gap-6 gpu-card">
        <LiveTimerReadout
          timer={state.timer}
          activeRate={activeRate}
          currency={state.settings.currency}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <ThemedSelect
            variant="hero"
            ariaLabel="Select project"
            value={activeProjectId}
            placeholder="Select project..."
            onChange={(nextId) => {
              const p = projectMap.get(nextId);
              if (state.timer) {
                updateTimerMeta({
                  projectId: nextId,
                  rate: p ? p.defaultRate : state.timer.rate,
                });
              } else {
                setDraftProjectId(nextId);
                if (p) setDraftRate(String(p.defaultRate));
              }
            }}
            options={projectOptions}
          />

          <input
            type="text"
            value={activeTitle}
            onChange={(e) =>
              state.timer ? updateTimerMeta({ title: e.target.value }) : setDraftTitle(e.target.value)
            }
            placeholder="Session title..."
            className={`rounded-2xl bg-[var(--t-hero-control)] border px-4 py-3 text-sm font-medium text-[var(--t-hero-ink)] placeholder:text-[var(--t-hero-muted)] outline-none focus:border-[var(--t-hero-accent)] ${
              isNordic ? "border-[#E4E9EE]" : "border-white/10"
            }`}
          />

          <input
            type="number"
            step="0.5"
            min="0"
            value={state.timer ? state.timer.rate : draftRate}
            onChange={(e) => {
              if (state.timer) {
                updateTimerMeta({ rate: Math.max(0, Number(e.target.value) || 0) });
              } else {
                setDraftRate(e.target.value);
              }
            }}
            placeholder={`Rate (${sym}/hr)`}
            className={`rounded-2xl bg-[var(--t-hero-control)] border px-4 py-3 text-sm font-medium text-[var(--t-hero-ink)] tabular-nums outline-none focus:border-[var(--t-hero-accent)] ${
              isNordic ? "border-[#E4E9EE]" : "border-white/10"
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!state.timer ? (
            <button
              onClick={handleStart}
              disabled={!draftProjectId}
              className="btn-primary inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-accent)] hover:opacity-90 disabled:opacity-40 px-7 py-3 text-sm font-bold text-[var(--t-hero-accent-ink)] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Session
            </button>
          ) : (
            <>
              {state.timer.running ? (
                <button
                  onClick={pauseTimer}
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold cursor-pointer"
                  style={{
                    backgroundColor: isNordic ? "#EEF3FE" : "#B8B3F7",
                    color: isNordic ? "#2F6FED" : "#18181B",
                  }}
                >
                  <Pause className="h-4 w-4 fill-current" />
                  Pause
                </button>
              ) : (
                <button
                  onClick={resumeTimer}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-accent)] hover:opacity-90 px-6 py-3 text-sm font-bold text-[var(--t-hero-accent-ink)] cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume
                </button>
              )}

              <button
                onClick={stopAndSaveTimer}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold cursor-pointer"
                style={{
                  backgroundColor: isNordic ? "#16212C" : "#FFFFFF",
                  color: isNordic ? "#FFFFFF" : "#18181B",
                }}
              >
                <Square className="h-4 w-4 fill-current" />
                Stop & Log
              </button>

              <button
                onClick={discardTimer}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-control)] hover:bg-[var(--t-danger-bg)] px-4 py-3 text-sm font-semibold text-[var(--t-hero-muted)] hover:text-[var(--t-danger)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Discard
              </button>
            </>
          )}
        </div>
      </div>

      {/* Recent Sessions */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
        <h2 className="text-[15px] font-bold text-[var(--t-ink)] mb-3">Recent Sessions</h2>
        {recent.length === 0 ? (
          <div className="py-8 text-center text-xs font-medium text-[var(--t-muted)]">
            No sessions recorded yet.
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--t-divider)]">
              {pagedRecent.items.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--t-ink)] truncate">{e.title}</div>
                  <div className="text-[11px] text-[var(--t-muted)]">
                    {(() => {
                      const p = projectMap.get(e.projectId);
                      return p
                        ? p.platform && p.platform !== p.name
                          ? `${p.name} (${p.platform})`
                          : p.name
                        : "Unknown";
                    })()}{" "}
                    · {e.date}
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-sm font-bold text-[var(--t-ink)]">
                    {formatCurrency(e.netAmount, state.settings.currency, 2)}
                  </div>
                  <div className="text-[11px] text-[var(--t-muted)]">{e.hours.toFixed(2)}h</div>
                </div>
              </div>
            ))}
            </div>
            <Pagination
              page={pagedRecent.safePage}
              totalItems={recent.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              className="mt-2 pt-3.5"
            />
          </>
        )}
      </div>
    </div>
  );
}
