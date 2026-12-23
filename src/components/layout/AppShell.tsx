import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  ChevronDown,
  Clock,
  Layers,
  LayoutGrid,
  ListChecks,
  Lock,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RefreshCw,
  Search,
  Settings,
  Square,
  UserPlus,
  Wallet,
} from "lucide-react";
import { AVATAR_COLORS, type NavTab } from "../../types";
import { getTimerElapsedMs, useApp } from "../../store/AppContext";
import { useAuth } from "../../store/AuthContext";
import { getInitials, getSeenBadgesStorageKey } from "../../lib/auth";
import { formatStopwatch } from "../../lib/analytics";
import { RemotLogo } from "../brand/RemotLogo";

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
  onOpenUpgradeModal?: () => void;
}

const SIDEBAR_COLLAPSED_KEY = "remot_sidebar_collapsed";

type BadgeTab = "platforms" | "tasks" | "payouts";
type SeenBadgeMap = Partial<Record<BadgeTab, number>>;

function loadSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function loadSeenBadges(storageKey: string): SeenBadgeMap {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SeenBadgeMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function AppShell({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  children,
  update,
  onOpenUpgradeModal,
}: AppShellProps) {
  const { state, stopAndSaveTimer } = useApp();
  const { accounts, currentUser, isGuest, lockWorkspace, signOut } = useAuth();
  const seenBadgesKey = getSeenBadgesStorageKey(currentUser?.id ?? null);
  const [elapsed, setElapsed] = useState(() => getTimerElapsedMs(state.timer));
  const [bellOpen, setBellOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(loadSidebarCollapsed);
  const [seenBadges, setSeenBadges] = useState<SeenBadgeMap>(() => loadSeenBadges(seenBadgesKey));

  useEffect(() => {
    setSeenBadges(loadSeenBadges(seenBadgesKey));
  }, [seenBadgesKey]);

  useEffect(() => {
    setElapsed(getTimerElapsedMs(state.timer));
    if (!state.timer?.running) return;
    const id = window.setInterval(() => setElapsed(getTimerElapsedMs(state.timer)), 500);
    return () => window.clearInterval(id);
  }, [state.timer]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {
      // ignore storage error
    }
  }, [collapsed]);

  const activeTasksCount = state.entries.filter((e) => e.status === "active").length;
  const pendingPayoutsCount = state.entries.filter(
    (e) => e.status === "pending_payout" || e.status === "review"
  ).length;

  const rawCounts = useMemo<Record<BadgeTab, number>>(
    () => ({
      platforms: state.platforms.length,
      tasks: activeTasksCount,
      payouts: pendingPayoutsCount,
    }),
    [state.platforms.length, activeTasksCount, pendingPayoutsCount]
  );

  // Sync seen counts when items are deleted/completed or while actively viewing a tab
  useEffect(() => {
    setSeenBadges((prev) => {
      let changed = false;
      const next: SeenBadgeMap = { ...prev };
      (["platforms", "tasks", "payouts"] as BadgeTab[]).forEach((key) => {
        const current = rawCounts[key];
        const seen = next[key];
        if (activeTab === key) {
          if (seen !== current) {
            next[key] = current;
            changed = true;
          }
        } else if (typeof seen === "number" && seen > current) {
          next[key] = current;
          changed = true;
        }
      });
      if (changed) {
        try {
          localStorage.setItem(seenBadgesKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      }
      return prev;
    });
  }, [activeTab, rawCounts, seenBadgesKey]);

  const handleSelectTab = (tab: NavTab) => {
    if (tab === "platforms" || tab === "tasks" || tab === "payouts") {
      setSeenBadges((prev) => {
        const next: SeenBadgeMap = { ...prev, [tab]: rawCounts[tab] };
        try {
          localStorage.setItem(seenBadgesKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
    onSelectTab(tab);
  };

  const getUnseenBadge = (tab: BadgeTab): number | undefined => {
    if (activeTab === tab) return undefined;
    const diff = rawCounts[tab] - (seenBadges[tab] ?? 0);
    return diff > 0 ? diff : undefined;
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: <LayoutGrid className="h-[18px] w-[18px] shrink-0" /> },
    { id: "chat", label: "Chat", icon: <MessageSquare className="h-[18px] w-[18px] shrink-0" /> },
    {
      id: "platforms",
      label: "Platforms",
      icon: <Layers className="h-[18px] w-[18px] shrink-0" />,
      badge: getUnseenBadge("platforms"),
    },
    {
      id: "tasks",
      label: "Tasks",
      icon: <ListChecks className="h-[18px] w-[18px] shrink-0" />,
      badge: getUnseenBadge("tasks"),
    },
    {
      id: "payouts",
      label: "Payouts",
      icon: <Wallet className="h-[18px] w-[18px] shrink-0" />,
      badge: getUnseenBadge("payouts"),
    },
    { id: "timer", label: "Timer", icon: <Clock className="h-[18px] w-[18px] shrink-0" /> },
    { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-[18px] w-[18px] shrink-0" /> },
    { id: "settings", label: "Settings", icon: <Settings className="h-[18px] w-[18px] shrink-0" /> },
  ];

  const displayName = currentUser?.name ?? state.settings.name;
  const displayEmail = currentUser?.email ?? state.settings.email;
  const initials = getInitials(displayName);
  const avatarStyle = currentUser
    ? {
        backgroundColor: (AVATAR_COLORS[currentUser.avatarColor] ?? AVATAR_COLORS.obsidian).hex,
        color: (AVATAR_COLORS[currentUser.avatarColor] ?? AVATAR_COLORS.obsidian).ink,
      }
    : undefined;
  const otherAccounts = accounts.filter((a) => a.id !== currentUser?.id);

  const timerPlatform = state.platforms.find((p) => p.id === state.timer?.platformId);
  const bellCount = pendingPayoutsCount + (update?.availableVersion ? 1 : 0);
  const isNordic = state.settings.theme === "nordic";

  const renderAccountPopover = (alignClass: string) => (
    <>
      <div className="fixed inset-0 z-30" onClick={() => setAccountMenuOpen(false)} />
      <div
        className={`absolute ${alignClass} mt-2 z-40 w-64 rounded-[20px] bg-[var(--t-surface)] p-3 shadow-xl border border-[var(--t-border)] flex flex-col gap-2 text-[var(--t-ink)]`}
      >
        <div className="flex items-center gap-2.5 px-2 py-1.5 border-b border-[var(--t-divider)] pb-2.5">
          <div
            className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
              currentUser ? "" : "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
            }`}
            style={avatarStyle}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[var(--t-ink)] truncate">
                {displayName}
              </span>
              {isGuest && (
                <span className="rounded-full bg-[var(--t-passive-bg)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--t-passive)] shrink-0">
                  Guest
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--t-muted)] truncate">{displayEmail}</div>
          </div>
        </div>

        {isGuest ? (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                onOpenUpgradeModal?.();
              }}
              className="flex items-center gap-2.5 rounded-xl bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-3 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                signOut();
              }}
              className="flex items-center gap-2.5 rounded-xl hover:bg-[var(--t-surface-hover)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign In
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                handleSelectTab("settings");
              }}
              className="flex items-center gap-2.5 rounded-xl hover:bg-[var(--t-surface-hover)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-[var(--t-muted)]" />
              Account Settings
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                lockWorkspace();
              }}
              className="flex items-center gap-2.5 rounded-xl hover:bg-[var(--t-surface-hover)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--t-muted)]" />
              Lock Workspace
            </button>

            {otherAccounts.length > 0 && (
              <div className="border-t border-[var(--t-divider)] pt-1.5 mt-1 flex flex-col gap-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-wide text-[var(--t-muted)]">
                  Switch Account
                </div>
                {otherAccounts.slice(0, 3).map((acc) => {
                  const c = AVATAR_COLORS[acc.avatarColor] ?? AVATAR_COLORS.obsidian;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        signOut(acc.email);
                      }}
                      className="flex items-center gap-2 rounded-xl hover:bg-[var(--t-surface-hover)] px-2.5 py-1.5 text-left cursor-pointer"
                    >
                      <span
                        className="h-6 w-6 rounded-full flex items-center justify-center text-[9px] font-extrabold shrink-0"
                        style={{ backgroundColor: c.hex, color: c.ink }}
                      >
                        {getInitials(acc.name)}
                      </span>
                      <span className="text-xs font-semibold text-[var(--t-ink)] truncate">
                        {acc.name}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    signOut();
                  }}
                  className="flex items-center gap-2 rounded-xl hover:bg-[var(--t-surface-hover)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-muted)] cursor-pointer"
                >
                  <UserPlus className="h-3 w-3" />
                  Add Account
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                signOut();
              }}
              className="mt-1 border-t border-[var(--t-divider)] pt-2 flex items-center gap-2.5 rounded-xl hover:bg-[var(--t-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--t-danger)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div
      className={`min-h-screen md:h-screen md:overflow-hidden bg-[var(--t-shell)] flex flex-col md:flex-row ${
        isNordic ? "p-0" : "p-0 md:p-2.5 lg:p-3 gap-0 md:gap-2.5"
      }`}
    >
      {/* Fixed Collapsible Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col justify-between md:h-full shrink-0 py-4 text-[var(--t-shell-ink)] transition-[width,padding] duration-200 overflow-hidden ${
          collapsed ? "w-[74px] px-2" : "w-[224px] lg:w-[236px] px-3"
        } ${isNordic ? "border-r border-[var(--t-shell-border)]" : ""}`}
      >
        <div className="flex flex-col gap-6 min-h-0">
          {/* Brand + Collapse Toggle */}
          <div
            className={`flex items-center ${
              collapsed ? "flex-col gap-3" : "justify-between px-1.5"
            }`}
          >
            <button
              onClick={() => handleSelectTab("overview")}
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
              title="remot"
            >
              <RemotLogo theme={state.settings.theme} size={30} />
              {!collapsed && (
                <span className="text-[21px] font-bold tracking-tight text-[var(--t-shell-ink)]">
                  remot
                </span>
              )}
            </button>

            <button
              onClick={() => setCollapsed((v) => !v)}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="h-8 w-8 rounded-full hover:bg-[var(--t-shell-hover)] flex items-center justify-center text-[var(--t-shell-muted)] hover:text-[var(--t-shell-ink)] transition-colors cursor-pointer shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-[17px] w-[17px]" />
              ) : (
                <PanelLeftClose className="h-[17px] w-[17px]" />
              )}
            </button>
          </div>

          {/* Nav */}
          <nav className="flex flex-col gap-1 overflow-y-auto no-scrollbar">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectTab(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  className={`relative flex items-center rounded-full text-[13.5px] font-semibold transition-all cursor-pointer shrink-0 ${
                    collapsed
                      ? "h-10 w-10 mx-auto justify-center px-0"
                      : "justify-between px-4 py-2.5"
                  } ${
                    active
                      ? "bg-[var(--t-nav-active-bg)] text-[var(--t-nav-active-ink)]"
                      : "text-[var(--t-shell-muted)] hover:text-[var(--t-shell-ink)] hover:bg-[var(--t-shell-hover)]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {item.badge !== undefined &&
                    (collapsed ? (
                      <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--t-nav-badge-bg)]" />
                    ) : (
                      <span className="h-5 min-w-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums bg-[var(--t-nav-badge-bg)] text-[var(--t-nav-badge-ink)]">
                        {item.badge}
                      </span>
                    ))}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Accent Card (Timer / Update) */}
        {collapsed ? (
          <div className="flex justify-center pt-2 shrink-0">
            {update?.availableVersion ? (
              <button
                onClick={update.onInstall}
                disabled={update.status === "downloading"}
                title={`Update v${update.availableVersion} available`}
                className="h-11 w-11 rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] flex items-center justify-center cursor-pointer hover:opacity-90 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${update.status === "downloading" ? "animate-spin" : ""}`} />
              </button>
            ) : state.timer ? (
              <button
                onClick={stopAndSaveTimer}
                title={`Stop & Log (${formatStopwatch(elapsed)})`}
                className="h-11 w-11 rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] flex items-center justify-center cursor-pointer hover:opacity-90 relative"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {state.timer.running && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--t-sidecard-btn-bg)] animate-pulse" />
                )}
              </button>
            ) : (
              <button
                onClick={() => handleSelectTab("timer")}
                title="Start Timer"
                className="h-11 w-11 rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] flex items-center justify-center cursor-pointer hover:opacity-90"
              >
                <Play className="h-4 w-4 fill-current" />
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-[22px] bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] p-4 flex flex-col gap-3 shrink-0 mt-3">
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
                  onClick={() => handleSelectTab("timer")}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-sidecard-btn-bg)] hover:opacity-90 py-2.5 text-xs font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Start Timer
                </button>
              </>
            )}
          </div>
        )}
      </aside>

      {/* Mobile Header */}
      <header
        className={`md:hidden pt-safe bg-[var(--t-shell)] text-[var(--t-shell-ink)] px-4 py-3 flex items-center justify-between gap-3 sticky top-0 z-30 ${
          isNordic ? "border-b border-[var(--t-shell-border)]" : ""
        }`}
      >
        <button
          onClick={() => handleSelectTab("overview")}
          className="flex items-center gap-2 shrink-0"
        >
          <RemotLogo theme={state.settings.theme} size={28} />
          <span className="text-lg font-bold tracking-tight">remot</span>
        </button>

        <div className="flex items-center gap-2">
          {state.timer && (
            <button
              onClick={() => handleSelectTab("timer")}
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
          <div className="relative">
            <button
              onClick={() => setAccountMenuOpen((v) => !v)}
              className={`h-9 w-9 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                currentUser ? "" : "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
              }`}
              style={avatarStyle}
              aria-label="Account menu"
            >
              {initials}
            </button>
            {accountMenuOpen && renderAccountPopover("right-0")}
          </div>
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

      {/* Main Scrollable Canvas */}
      <main
        className={`flex-1 md:h-full md:overflow-y-auto bg-[var(--t-canvas)] px-4 sm:px-6 lg:px-8 py-5 pb-28 md:pb-8 flex flex-col gap-5 min-w-0 ${
          isNordic ? "" : "md:rounded-[28px] rounded-t-[24px]"
        }`}
      >
        {/* Desktop Top Bar */}
        <div className="hidden md:flex items-center justify-between gap-4 shrink-0">
          <div className="relative">
            <button
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="flex items-center gap-3 group cursor-pointer"
              aria-label="Account menu"
            >
              <div
                className={`h-10 w-10 rounded-full flex items-center justify-center text-xs font-extrabold ${
                  currentUser ? "" : "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                }`}
                style={avatarStyle}
              >
                {initials}
              </div>
              <div className="text-left leading-tight">
                <div className="flex items-center gap-1.5 text-[14px] font-bold text-[var(--t-ink)]">
                  {displayName}
                  {isGuest && (
                    <span className="rounded-full bg-[var(--t-passive-bg)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--t-passive)]">
                      Guest
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--t-muted)]" />
                </div>
                <div className="text-[11px] font-medium text-[var(--t-muted)]">
                  {displayEmail}
                </div>
              </div>
            </button>
            {accountMenuOpen && renderAccountPopover("left-0")}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] px-4 py-2 w-[220px] lg:w-[270px] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <Search className="h-4 w-4 text-[var(--t-muted)] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeTab === "overview" && e.target.value.trim()) {
                    handleSelectTab("tasks");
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
                        handleSelectTab("payouts");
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
              { id: "chat", label: "Chat", icon: <MessageSquare className="h-[18px] w-[18px]" /> },
              { id: "tasks", label: "Tasks", icon: <ListChecks className="h-[18px] w-[18px]" /> },
              { id: "timer", label: "Timer", icon: <Clock className="h-[18px] w-[18px]" /> },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSelectTab(tab.id)}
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
              ["platforms", "payouts", "analytics", "settings"].includes(activeTab)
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
                { id: "platforms", label: "Platforms", icon: <Layers className="h-4 w-4" /> },
                { id: "payouts", label: "Payouts", icon: <Wallet className="h-4 w-4" /> },
                { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
                { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  handleSelectTab(item.id);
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
