import { memo, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Pause, Play, RotateCcw, Square, Trash2, Volume2, VolumeX } from "lucide-react";
import { PROJECT_COLORS, type ActiveTimer, type CurrencyCode } from "../types";
import { getTimerElapsedMs, useApp } from "../store/AppContext";
import { useNotifications } from "../store/NotificationContext";
import { CURRENCY_SYMBOLS, formatCurrency, formatStopwatch } from "../lib/analytics";
import { ThemedSelect } from "../components/ui/ThemedSelect";
import { PAGE_SIZE, Pagination, paginate } from "../components/ui/Pagination";

const IDLE_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

type PomodoroPhase = "focus" | "short_break" | "long_break";

const PHASE_LABELS: Record<PomodoroPhase, string> = {
  focus: "Focus",
  short_break: "Short Break",
  long_break: "Long Break",
};

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // ignore Web Audio restrictions
  }
}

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
    addEntry,
    startTimer,
    pauseTimer,
    resumeTimer,
    updateTimerMeta,
    trimTimerMs,
    stopAndSaveTimer,
    discardTimer,
  } = useApp();
  const { notify } = useNotifications();

  const [mode, setMode] = useState<"stopwatch" | "pomodoro">("stopwatch");
  const [draftProjectId, setDraftProjectId] = useState(() => state.projects[0]?.id ?? "");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftRate, setDraftRate] = useState(() => String(state.projects[0]?.defaultRate ?? 30));
  const [page, setPage] = useState(1);

  // Idle detection state
  const lastActivityRef = useRef<number>(Date.now());
  const [idleAlertMs, setIdleAlertMs] = useState<number | null>(null);

  // Pomodoro state
  const [pomoPhase, setPomoPhase] = useState<PomodoroPhase>("focus");
  const [focusMinutes, setFocusMinutes] = useState<25 | 50>(25);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoEndAt, setPomoEndAt] = useState<number | null>(null);
  const [pomoRemainingMs, setPomoRemainingMs] = useState<number>(25 * 60_000);
  const [pomoRounds, setPomoRounds] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const isNordic = state.settings.theme === "nordic";
  const isNordicDark = state.settings.theme === "nordic-dark";

  const getPhaseDurationMs = (phase: PomodoroPhase, focusMins: 25 | 50) => {
    if (phase === "focus") return focusMins * 60_000;
    if (phase === "short_break") return 5 * 60_000;
    return 15 * 60_000;
  };

  // Track user activity for idle detection while stopwatch is running
  useEffect(() => {
    if (!state.timer?.running) {
      setIdleAlertMs(null);
      return;
    }
    lastActivityRef.current = Date.now();

    const checkActivity = () => {
      const now = Date.now();
      const gap = now - lastActivityRef.current;
      if (gap >= IDLE_THRESHOLD_MS) {
        setIdleAlertMs(gap);
        const mins = Math.round(gap / 60_000);
        notify({
          title: "Idle Time Detected",
          body: `Your timer ran while inactive for ~${mins} min. Open Timer to trim or keep it.`,
          tone: "warning",
          dedupeKey: "timer-idle",
        });
      }
      lastActivityRef.current = now;
    };

    const events = ["mousemove", "keydown", "pointerdown", "scroll", "touchstart"] as const;
    events.forEach((evt) => window.addEventListener(evt, checkActivity, { passive: true }));
    const onVis = () => {
      if (document.visibilityState === "visible") checkActivity();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, checkActivity));
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [state.timer?.running]);

  // Pomodoro tick
  useEffect(() => {
    if (!pomoRunning || !pomoEndAt) return;
    const id = window.setInterval(() => {
      const left = Math.max(0, pomoEndAt - Date.now());
      setPomoRemainingMs(left);
      if (left === 0) {
        setPomoRunning(false);
        setPomoEndAt(null);
        if (soundEnabled) playChime();
        if (pomoPhase === "focus") {
          setPomoRounds((r) => r + 1);
          notify({
            title: "Focus Session Complete",
            body: "Great work! Time for a short break.",
            tone: "success",
            dedupeKey: "pomo-done",
          });
        } else {
          notify({
            title: "Break Finished",
            body: "Ready to start your next focus round?",
            tone: "info",
            dedupeKey: "pomo-break-done",
          });
        }
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoEndAt, soundEnabled, pomoPhase]);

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

  const switchPomoPhase = (nextPhase: PomodoroPhase, nextFocusMins: 25 | 50 = focusMinutes) => {
    setPomoRunning(false);
    setPomoEndAt(null);
    setPomoPhase(nextPhase);
    setPomoRemainingMs(getPhaseDurationMs(nextPhase, nextFocusMins));
  };

  const handlePomoToggle = () => {
    if (pomoRunning) {
      if (pomoEndAt) setPomoRemainingMs(Math.max(0, pomoEndAt - Date.now()));
      setPomoRunning(false);
      setPomoEndAt(null);
    } else {
      const dur = pomoRemainingMs > 0 ? pomoRemainingMs : getPhaseDurationMs(pomoPhase, focusMinutes);
      setPomoEndAt(Date.now() + dur);
      setPomoRunning(true);
    }
  };

  const handleLogPomodoro = () => {
    if (!draftProjectId) return;
    const totalMs = getPhaseDurationMs("focus", focusMinutes);
    const spentMs = pomoPhase === "focus" ? Math.max(60_000, totalMs - pomoRemainingMs) : totalMs;
    const hours = Number((spentMs / 3_600_000).toFixed(2));
    addEntry({
      projectId: draftProjectId,
      title: draftTitle.trim() || `Pomodoro Focus (${focusMinutes}m)`,
      date: new Date().toISOString().slice(0, 10),
      hours,
      quantity: 1,
      rate: Math.max(0, Number(draftRate) || 0),
      status: "pending_payout",
    });
    switchPomoPhase("short_break");
  };

  const pomoTotalMs = getPhaseDurationMs(pomoPhase, focusMinutes);
  const pomoProgressPct = Math.min(100, Math.round(((pomoTotalMs - pomoRemainingMs) / pomoTotalMs) * 100));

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Timer
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Track billable hours and log directly to payouts.
          </p>
        </div>

        <div className="inline-flex rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] p-1">
          {(["stopwatch", "pomodoro"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize cursor-pointer ${
                mode === m
                  ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                  : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Idle Alert */}
      {idleAlertMs !== null && state.timer?.running && (
        <div className="rounded-[20px] bg-[var(--t-warning-bg)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--t-warning)]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              Idle time detected (~{Math.round(idleAlertMs / 60_000)}m inactive). Keep or trim it from your timer?
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIdleAlertMs(null)}
              className="rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--t-ink)] cursor-pointer"
            >
              Keep All
            </button>
            <button
              type="button"
              onClick={() => {
                trimTimerMs(idleAlertMs);
                setIdleAlertMs(null);
              }}
              className="rounded-full bg-[var(--t-primary)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--t-primary-ink)] cursor-pointer"
            >
              Trim {Math.round(idleAlertMs / 60_000)}m
            </button>
          </div>
        </div>
      )}

      {/* Hero Card */}
      {mode === "stopwatch" ? (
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
                      backgroundColor: isNordic
                        ? "#EEF3FE"
                        : isNordicDark
                        ? "rgba(76, 139, 255, 0.22)"
                        : "#B8B3F7",
                      color: isNordic ? "#2F6FED" : isNordicDark ? "#9FC3FF" : "#18181B",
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
                    backgroundColor: isNordic ? "#16212C" : isNordicDark ? "#EEF4FA" : "#FFFFFF",
                    color: isNordic ? "#FFFFFF" : isNordicDark ? "#0E141B" : "#18181B",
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
      ) : (
        <div className="rounded-[28px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-6 sm:p-8 flex flex-col gap-6 gpu-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["focus", "short_break", "long_break"] as const).map((phase) => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => switchPomoPhase(phase)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                    pomoPhase === phase
                      ? "bg-[var(--t-hero-accent)] text-[var(--t-hero-accent-ink)]"
                      : "bg-[var(--t-hero-control)] text-[var(--t-hero-muted)] hover:text-[var(--t-hero-ink)]"
                  }`}
                >
                  {PHASE_LABELS[phase]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {([25, 50] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setFocusMinutes(mins);
                    if (pomoPhase === "focus") switchPomoPhase("focus", mins);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums cursor-pointer ${
                    focusMinutes === mins
                      ? "bg-[var(--t-hero-control-hover)] text-[var(--t-hero-ink)]"
                      : "text-[var(--t-hero-muted)]"
                  }`}
                >
                  {mins}m
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label="Toggle chime"
                className="h-8 w-8 rounded-full bg-[var(--t-hero-control)] flex items-center justify-center text-[var(--t-hero-ink)] cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-60" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--t-hero-muted)]">
                {PHASE_LABELS[pomoPhase]} · Round {pomoRounds + 1}
              </div>
              <div className="text-[52px] sm:text-[72px] font-bold tracking-tight leading-none tabular-nums mt-2">
                {formatStopwatch(pomoRemainingMs).slice(3)}
              </div>
            </div>
            <div className="rounded-3xl bg-[var(--t-hero-control)] px-6 py-4 text-right tabular-nums">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--t-hero-muted)]">
                Completed
              </div>
              <div className="text-3xl font-bold text-[var(--t-hero-accent)] mt-1">
                {pomoRounds}
              </div>
              <div className="text-xs text-[var(--t-hero-muted)]">rounds</div>
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[var(--t-hero-control)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--t-hero-accent)] transition-[width] duration-300"
              style={{ width: `${pomoProgressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ThemedSelect
              variant="hero"
              ariaLabel="Select project"
              value={draftProjectId}
              placeholder="Select project..."
              onChange={(nextId) => {
                setDraftProjectId(nextId);
                const p = projectMap.get(nextId);
                if (p) setDraftRate(String(p.defaultRate));
              }}
              options={projectOptions}
            />
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Focus task title..."
              className={`rounded-2xl bg-[var(--t-hero-control)] border px-4 py-3 text-sm font-medium text-[var(--t-hero-ink)] placeholder:text-[var(--t-hero-muted)] outline-none focus:border-[var(--t-hero-accent)] ${
                isNordic ? "border-[#E4E9EE]" : "border-white/10"
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePomoToggle}
              className="btn-primary inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-accent)] px-7 py-3 text-sm font-bold text-[var(--t-hero-accent-ink)] cursor-pointer"
            >
              {pomoRunning ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
              {pomoRunning ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              onClick={() => switchPomoPhase(pomoPhase)}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-control)] px-5 py-3 text-sm font-semibold text-[var(--t-hero-ink)] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
            <button
              type="button"
              disabled={!draftProjectId}
              onClick={handleLogPomodoro}
              className="inline-flex items-center gap-2 rounded-full bg-white text-[#18181B] disabled:opacity-40 px-5 py-3 text-sm font-bold cursor-pointer"
              style={
                isNordic
                  ? { backgroundColor: "#16212C", color: "#FFFFFF" }
                  : isNordicDark
                  ? { backgroundColor: "#EEF4FA", color: "#0E141B" }
                  : undefined
              }
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Log Focus Session
            </button>
          </div>
        </div>
      )}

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
                    {formatCurrency(e.netAmount, projectMap.get(e.projectId)?.currency ?? state.settings.currency, 2)}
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
