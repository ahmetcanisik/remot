import { useEffect, useState } from "react";
import { Pause, Play, Square, Trash2 } from "lucide-react";
import { getTimerElapsedMs, useApp } from "../store/AppContext";
import { CURRENCY_SYMBOLS, formatCurrency, formatStopwatch } from "../lib/analytics";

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

  const [elapsed, setElapsed] = useState(() => getTimerElapsedMs(state.timer));
  const [draftPlatformId, setDraftPlatformId] = useState(() => state.platforms[0]?.id ?? "");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftRate, setDraftRate] = useState(() => String(state.platforms[0]?.defaultRate ?? 30));

  useEffect(() => {
    setElapsed(getTimerElapsedMs(state.timer));
    if (!state.timer?.running) return;
    const id = window.setInterval(() => setElapsed(getTimerElapsedMs(state.timer)), 250);
    return () => window.clearInterval(id);
  }, [state.timer]);

  useEffect(() => {
    if (!draftPlatformId && state.platforms[0]) {
      setDraftPlatformId(state.platforms[0].id);
      setDraftRate(String(state.platforms[0].defaultRate));
    }
  }, [state.platforms, draftPlatformId]);

  const activePlatformId = state.timer?.platformId ?? draftPlatformId;
  const activeTitle = state.timer?.title ?? draftTitle;
  const activeRate = state.timer ? state.timer.rate : Math.max(0, Number(draftRate) || 0);
  const liveEarn = (elapsed / 3_600_000) * activeRate;
  const sym = CURRENCY_SYMBOLS[state.settings.currency];
  const platformMap = new Map(state.platforms.map((p) => [p.id, p]));

  const handleStart = () => {
    if (!draftPlatformId) return;
    startTimer(draftPlatformId, draftTitle.trim() || "Focus Session", Math.max(0, Number(draftRate) || 0));
  };

  const recent = state.entries.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-tight">
          Timer
        </h1>
        <p className="text-xs sm:text-[13px] font-medium text-[#787885] mt-0.5">
          Track billable hours and log directly to payouts.
        </p>
      </div>

      {/* Hero Dark Timer Card */}
      <div className="rounded-[28px] bg-[#1F1F23] text-white p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${
                  state.timer?.running ? "bg-[#D4F35E] animate-pulse" : "bg-white/40"
                }`}
              />
              {state.timer?.running ? "Running" : state.timer ? "Paused" : "Ready"}
            </div>
            <div className="text-[52px] sm:text-[72px] font-bold tracking-tight leading-none tabular-nums mt-4">
              {formatStopwatch(elapsed)}
            </div>
          </div>

          <div className="rounded-3xl bg-white/5 px-6 py-4 text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-white/55">
              Live Estimate
            </div>
            <div className="text-3xl sm:text-4xl font-bold text-[#D4F35E] tabular-nums mt-1">
              {formatCurrency(liveEarn, state.settings.currency, 2)}
            </div>
            <div className="text-xs text-white/55 mt-0.5 tabular-nums">
              {sym}
              {activeRate}/hr
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={activePlatformId}
            onChange={(e) => {
              const p = platformMap.get(e.target.value);
              if (state.timer) {
                updateTimerMeta({
                  platformId: e.target.value,
                  rate: p ? p.defaultRate : state.timer.rate,
                });
              } else {
                setDraftPlatformId(e.target.value);
                if (p) setDraftRate(String(p.defaultRate));
              }
            }}
            className="rounded-2xl bg-white/10 border border-white/10 px-4 py-3 text-sm font-medium text-white outline-none focus:border-[#D4F35E]"
          >
            {state.platforms.map((p) => (
              <option key={p.id} value={p.id} className="text-[#16161A]">
                {p.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={activeTitle}
            onChange={(e) =>
              state.timer ? updateTimerMeta({ title: e.target.value }) : setDraftTitle(e.target.value)
            }
            placeholder="Session title..."
            className="rounded-2xl bg-white/10 border border-white/10 px-4 py-3 text-sm font-medium text-white placeholder:text-white/40 outline-none focus:border-[#D4F35E]"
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
            className="rounded-2xl bg-white/10 border border-white/10 px-4 py-3 text-sm font-medium text-white tabular-nums outline-none focus:border-[#D4F35E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!state.timer ? (
            <button
              onClick={handleStart}
              disabled={!draftPlatformId}
              className="inline-flex items-center gap-2 rounded-full bg-[#D4F35E] hover:bg-[#c8eb45] disabled:opacity-40 px-7 py-3 text-sm font-bold text-[#18181B] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Session
            </button>
          ) : (
            <>
              {state.timer.running ? (
                <button
                  onClick={pauseTimer}
                  className="inline-flex items-center gap-2 rounded-full bg-[#B8B3F7] hover:bg-[#a6a0f5] px-6 py-3 text-sm font-bold text-[#18181B] cursor-pointer"
                >
                  <Pause className="h-4 w-4 fill-current" />
                  Pause
                </button>
              ) : (
                <button
                  onClick={resumeTimer}
                  className="inline-flex items-center gap-2 rounded-full bg-[#D4F35E] hover:bg-[#c8eb45] px-6 py-3 text-sm font-bold text-[#18181B] cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume
                </button>
              )}

              <button
                onClick={stopAndSaveTimer}
                className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-[#EFEFF1] px-6 py-3 text-sm font-bold text-[#18181B] cursor-pointer"
              >
                <Square className="h-4 w-4 fill-current" />
                Stop & Log
              </button>

              <button
                onClick={discardTimer}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-red-500/20 px-4 py-3 text-sm font-semibold text-white/80 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Discard
              </button>
            </>
          )}
        </div>
      </div>

      {/* Recent Sessions */}
      <div className="rounded-[24px] bg-white p-5">
        <h2 className="text-[15px] font-bold text-[#16161A] mb-3">Recent Sessions</h2>
        <div className="divide-y divide-[#EFEFF1]">
          {recent.map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#16161A] truncate">{e.title}</div>
                <div className="text-[11px] text-[#787885]">
                  {platformMap.get(e.platformId)?.name ?? "Unknown"} · {e.date}
                </div>
              </div>
              <div className="text-right tabular-nums shrink-0">
                <div className="text-sm font-bold text-[#16161A]">
                  {formatCurrency(e.netAmount, state.settings.currency, 2)}
                </div>
                <div className="text-[11px] text-[#787885]">{e.hours.toFixed(2)}h</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
