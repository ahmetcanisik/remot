import { useEffect, useState } from "react";
import {
  BarChart3,
  Bell,
  ChevronDown,
  Clock,
  Layers,
  LayoutGrid,
  ListChecks,
  MoreHorizontal,
  Play,
  Search,
  Settings,
  Square,
  Wallet,
} from "lucide-react";
import type { AppTheme, NavTab } from "../../types";
import { getTimerElapsedMs, useApp } from "../../store/AppContext";
import { formatStopwatch } from "../../lib/analytics";

export interface UpdateBannerProps {
  availableVersion?: string | null;
  progress?: number | null;
  status?: string;
  onInstall?: () => void;
  onCheck?: () => void;
}

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  children: React.ReactNode;
  update?: UpdateBannerProps;
}

function RemotLogo({ theme }: { theme: AppTheme }) {
  const accent = theme === "nordic" ? "#2F6FED" : "#D4F35E";
  const tile = theme === "nordic" ? "#16212C" : "#FFFFFF";
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" className="shrink-0">
      <rect x="4" y="4" width="9" height="9" rx="4.5" fill={accent} />
      <rect x="15" y="4" width="9" height="9" rx="3" fill={tile} />
      <rect x="4" y="15" width="9" height="9" rx="3" fill={tile} fillOpacity="0.9" />
      <rect x="15" y="15" width="9" height="9" rx="4.5" fill={accent} />
    </svg>
  );
}

export function AppShell({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  children,
  update,
}: AppShellProps) {
  const { state, stopAndSaveTimer } = useApp();
  const [elapsed, setElapsed] = useState(() => getTimerElapsedMs(state.timer));
  const [bellOpen, setBellOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    setElapsed(getTimerElapsedMs(state.timer));
    if (!state.timer?.running) return;
    const id = window.setInterval(() => setElapsed(getTimerElapsedMs(state.timer)), 500);
    return () => window.clearInterval(id);
  }, [state.timer]);

  const activeTasksCount = state.entries.filter((e) => e.status === "active").length;
  const pendingPayoutsCount = state.entries.filter(
    (e) => e.status === "pending_payout" || e.status === "review"
  ).length;

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: <LayoutGrid className="h-[18px] w-[18px]" /> },
    {
      id: "platforms",
      label: "Platforms",
      icon: <Layers className="h-[18px] w-[18px]" />,
      badge: state.platforms.length || undefined,
    },
    {
      id: "tasks",
      label: "Tasks",
      icon: <ListChecks className="h-[18px] w-[18px]" />,
      badge: activeTasksCount || undefined,
    },
    {
      id: "payouts",
      label: "Payouts",
      icon: <Wallet className="h-[18px] w-[18px]" />,
      badge: pendingPayoutsCount || undefined,
    },
    { id: "timer", label: "Timer", icon: <Clock className="h-[18px] w-[18px]" /> },
    { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-[18px] w-[18px]" /> },
    { id: "settings", label: "Settings", icon: <Settings className="h-[18px] w-[18px]" /> },
  ];

  const initials = state.settings.name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const timerPlatform = state.platforms.find((p) => p.id === state.timer?.platformId);
  const bellCount = pendingPayoutsCount + (update?.availableVersion ? 1 : 0);
  const isNordic = state.settings.theme === "nordic";

  return (
    <div
      className={`min-h-screen bg-[var(--t-shell)] flex flex-col md:flex-row ${
        isNordic ? "p-0" : "p-0 md:p-2.5 lg:p-3 gap-0 md:gap-2.5"
      }`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col justify-between w-[224px] lg:w-[236px] shrink-0 px-3 py-4 text-[var(--t-shell-ink)] ${
          isNordic ? "border-r border-[var(--t-shell-border)]" : ""
        }`}
      >
        <div className="flex flex-col gap-7">
          {/* Brand */}
          <button
            onClick={() => onSelectTab("overview")}
            className="flex items-center gap-2.5 px-2.5 cursor-pointer w-fit"
          >
            <RemotLogo theme={state.settings.theme} />
            <span className="text-[22px] font-bold tracking-tight text-[var(--t-shell-ink)]">
              remot
            </span>
          </button>

          {/* Nav */}
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center justify-between rounded-full px-4 py-2.5 text-[13.5px] font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[var(--t-nav-active-bg)] text-[var(--t-nav-active-ink)]"
                      : "text-[var(--t-shell-muted)] hover:text-[var(--t-shell-ink)] hover:bg-[var(--t-shell-hover)]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="h-5 min-w-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums bg-[var(--t-nav-badge-bg)] text-[var(--t-nav-badge-ink)]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Accent Card (Timer / Update) */}
        <div className="rounded-[22px] bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] p-4 flex flex-col gap-3">
          {update?.availableVersion ? (
            <>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide opacity-70">
                  Update Ready
                </div>
                <div className="text-[17px] font-extrabold tracking-tight mt-0.5 tabular-nums">
                  v{update.availableVersion}
                </div>
                <div className="text-[11px] font-medium opacity-80 mt-0.5">
                  {update.status === "downloading"
                    ? `Downloading ${Math.round(update.progress ?? 0)}%...`
                    : "New release available."}
                </div>
              </div>
              <button
                onClick={update.onInstall}
                disabled={update.status === "downloading"}
                className="w-full rounded-full bg-[var(--t-sidecard-btn-bg)] hover:opacity-90 disabled:opacity-60 py-2.5 text-xs font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
              >
                {update.status === "downloading" ? "Updating..." : "Update Now"}
              </button>
            </>
          ) : state.timer ? (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                    {state.timer.running ? "Tracking" : "Paused"}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-[var(--t-sidecard-btn-bg)] animate-pulse" />
                </div>
                <div className="text-[22px] font-extrabold tracking-tight tabular-nums mt-0.5">
                  {formatStopwatch(elapsed)}
                </div>
                <div className="text-[11px] font-semibold opacity-80 truncate">
                  {timerPlatform?.name ?? "Session"}
                </div>
              </div>
              <button
                onClick={stopAndSaveTimer}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-sidecard-btn-bg)] hover:opacity-90 py-2.5 text-xs font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop & Log
              </button>
            </>
          ) : (
            <>
              <div>
                <div className="text-[15px] font-extrabold tracking-tight leading-snug">
                  Track Session
                </div>
                <div className="text-[11px] font-medium opacity-75 mt-1 leading-snug">
                  Log live billable hours across platforms.
                </div>
              </div>
              <button
                onClick={() => onSelectTab("timer")}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-sidecard-btn-bg)] hover:opacity-90 py-2.5 text-xs font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
              >
                <Play className="h-3 w-3 fill-current" />
                Start Timer
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Mobile Header */}
      <header
        className={`md:hidden pt-safe bg-[var(--t-shell)] text-[var(--t-shell-ink)] px-4 py-3 flex items-center justify-between gap-3 sticky top-0 z-30 ${
          isNordic ? "border-b border-[var(--t-shell-border)]" : ""
        }`}
      >
        <button
          onClick={() => onSelectTab("overview")}
          className="flex items-center gap-2 shrink-0"
        >
          <RemotLogo theme={state.settings.theme} />
          <span className="text-lg font-bold tracking-tight">remot</span>
        </button>

        <div className="flex items-center gap-2">
          {state.timer && (
            <button
              onClick={() => onSelectTab("timer")}
              className="rounded-full bg-[var(--t-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--t-accent-ink)] tabular-nums"
            >
              {formatStopwatch(elapsed)}
            </button>
          )}
          <button
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="h-9 w-9 rounded-full bg-[var(--t-shell-hover)] flex items-center justify-center"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={() => setBellOpen((v) => !v)}
            className="relative h-9 w-9 rounded-full bg-[var(--t-shell-hover)] flex items-center justify-center"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {bellCount > 0 && (
              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--t-accent)]" />
            )}
          </button>
        </div>
      </header>

      {mobileSearchOpen && (
        <div className="md:hidden bg-[var(--t-shell)] px-4 pb-3">
          <div className="flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] px-4 py-2">
            <Search className="h-4 w-4 text-[var(--t-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              autoFocus
              className="w-full text-sm text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none bg-transparent"
            />
          </div>
        </div>
      )}

      {/* Main Canvas */}
      <main
        className={`flex-1 bg-[var(--t-canvas)] px-4 sm:px-6 lg:px-8 py-5 pb-28 md:pb-8 flex flex-col gap-5 min-w-0 ${
          isNordic ? "" : "md:rounded-[28px] rounded-t-[24px]"
        }`}
      >
        {/* Desktop Top Bar */}
        <div className="hidden md:flex items-center justify-between gap-4">
          <button
            onClick={() => onSelectTab("settings")}
            className="flex items-center gap-3 group cursor-pointer"
          >
            <div className="h-10 w-10 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center text-xs font-extrabold">
              {initials || "RM"}
            </div>
            <div className="text-left leading-tight">
              <div className="flex items-center gap-1.5 text-[14px] font-bold text-[var(--t-ink)]">
                {state.settings.name}
                <ChevronDown className="h-3.5 w-3.5 text-[var(--t-muted)]" />
              </div>
              <div className="text-[11px] font-medium text-[var(--t-muted)]">
                {state.settings.email}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] px-4 py-2 w-[220px] lg:w-[270px] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <Search className="h-4 w-4 text-[var(--t-muted)] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeTab === "overview" && e.target.value.trim()) {
                    onSelectTab("tasks");
                  }
                }}
                placeholder="Search..."
                className="w-full text-[13px] font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none bg-transparent"
              />
            </div>

            <div className="relative">
              <button
                onClick={() => setBellOpen((v) => !v)}
                className="relative h-10 w-10 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-[18px] w-[18px]" />
                {bellCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[var(--t-accent)] text-[9px] font-extrabold text-[var(--t-accent-ink)] flex items-center justify-center tabular-nums">
                    {bellCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setBellOpen(false)} />
                  <div className="absolute right-0 mt-2 z-40 w-72 rounded-[20px] bg-[var(--t-surface)] p-4 shadow-xl border border-[var(--t-border)] flex flex-col gap-3">
                    <div className="text-xs font-bold uppercase tracking-wide text-[var(--t-muted)]">
                      Alerts
                    </div>
                    {update?.availableVersion && (
                      <div className="rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] p-3 text-[var(--t-sidecard-ink)]">
                        <div className="text-xs font-bold">
                          remot v{update.availableVersion} available
                        </div>
                        <button
                          onClick={() => {
                            setBellOpen(false);
                            update.onInstall?.();
                          }}
                          className="mt-2 rounded-full bg-[var(--t-sidecard-btn-bg)] px-3 py-1 text-[11px] font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
                        >
                          Update Now
                        </button>
                      </div>
                    )}
                    <button
                      onClick={() => {
                        setBellOpen(false);
                        onSelectTab("payouts");
                      }}
                      className="rounded-2xl bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)] p-3 text-left cursor-pointer"
                    >
                      <div className="text-xs font-bold text-[var(--t-ink)]">
                        {pendingPayoutsCount} pending payout{pendingPayoutsCount === 1 ? "" : "s"}
                      </div>
                      <div className="text-[11px] text-[var(--t-muted)] mt-0.5">
                        Open Payouts ledger
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Page Content */}
        <div className="flex-1 min-w-0">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--t-shell)]/95 backdrop-blur-md border-t border-[var(--t-shell-border)] px-2 pt-2 pb-safe">
        <div className="flex items-center justify-around pb-1.5">
          {(
            [
              { id: "overview", label: "Home", icon: <LayoutGrid className="h-[18px] w-[18px]" /> },
              { id: "platforms", label: "Sites", icon: <Layers className="h-[18px] w-[18px]" /> },
              { id: "tasks", label: "Tasks", icon: <ListChecks className="h-[18px] w-[18px]" /> },
              { id: "timer", label: "Timer", icon: <Clock className="h-[18px] w-[18px]" /> },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`flex flex-col items-center gap-0.5 rounded-full px-3.5 py-1.5 text-[10px] font-bold transition-colors ${
                  active
                    ? "bg-[var(--t-nav-active-bg)] text-[var(--t-nav-active-ink)]"
                    : "text-[var(--t-shell-muted)]"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex flex-col items-center gap-0.5 rounded-full px-3.5 py-1.5 text-[10px] font-bold ${
              ["payouts", "analytics", "settings"].includes(activeTab)
                ? "bg-[var(--t-nav-active-bg)] text-[var(--t-nav-active-ink)]"
                : "text-[var(--t-shell-muted)]"
            }`}
          >
            <MoreHorizontal className="h-[18px] w-[18px]" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 flex items-end bg-black/50"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-[28px] bg-[var(--t-shell)] text-[var(--t-shell-ink)] p-5 pb-8 flex flex-col gap-2 border-t border-[var(--t-shell-border)]"
            onClick={(e) => e.stopPropagation()}
          >
            {(
              [
                { id: "payouts", label: "Payouts", icon: <Wallet className="h-4 w-4" /> },
                { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
                { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setMoreOpen(false);
                }}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold ${
                  activeTab === item.id
                    ? "bg-[var(--t-nav-active-bg)] text-[var(--t-nav-active-ink)]"
                    : "bg-[var(--t-shell-hover)] text-[var(--t-shell-ink)]"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
