import { memo, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  CheckSquare,
  ChevronDown,
  Clock,
  FileText,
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
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Square,
  Wallet,
  X,
} from "lucide-react";
import type { ActiveTimer, NavTab } from "../../types";
import { getTimerElapsedMs, useApp } from "../../store/AppContext";
import { useAuth } from "../../store/AuthContext";
import { useNotifications } from "../../store/NotificationContext";
import { getInitials, getSeenBadgesStorageKey } from "../../lib/auth";
import {
  searchWorkspace,
  type GlobalSearchAction,
  type GlobalSearchItem,
} from "../../lib/globalSearch";
import { AVATAR_COLORS } from "../../types";
import { RemotLogo } from "../brand/RemotLogo";
import { GlobalSearchDropdown } from "../ui/GlobalSearchDropdown";

export interface UpdateBannerProps {
  availableVersion?: string | null;
  readyVersion?: string | null;
  platform?: string;
  progress?: number | null;
  status?: string;
  onInstall?: () => void;
  onRestart?: () => void;
  onCheck?: () => void;
}

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onExecuteSearchAction?: (action: GlobalSearchAction) => void;
  onOpenCommandPalette?: () => void;
  children: React.ReactNode;
  update?: UpdateBannerProps;
}

const SIDEBAR_COLLAPSED_KEY = "remot_sidebar_collapsed";

type BadgeTab = "projects" | "tasks" | "payouts";
type SeenBadgeMap = Partial<Record<BadgeTab | "notifications", number>>;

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
    const parsed = JSON.parse(raw) as SeenBadgeMap & { platforms?: number };
    if (!parsed || typeof parsed !== "object") return {};
    return {
      projects: typeof parsed.projects === "number" ? parsed.projects : parsed.platforms,
      tasks: parsed.tasks,
      payouts: parsed.payouts,
      notifications: typeof parsed.notifications === "number" ? parsed.notifications : undefined,
    };
  } catch {
    return {};
  }
}

import { formatStopwatch } from "../../lib/analytics";

const SidebarTimerSection = memo(function SidebarTimerSection({
  collapsed,
  timer,
  timerProjectName,
  update,
  onStopAndSave,
  onOpenTimer,
}: {
  collapsed: boolean;
  timer: ActiveTimer | null;
  timerProjectName?: string;
  update?: UpdateBannerProps;
  onStopAndSave: () => void;
  onOpenTimer: () => void;
}) {
  const [elapsed, setElapsed] = useState(() => getTimerElapsedMs(timer));

  useEffect(() => {
    setElapsed(getTimerElapsedMs(timer));
    if (!timer?.running) return;
    const id = window.setInterval(() => setElapsed(getTimerElapsedMs(timer)), 500);
    return () => window.clearInterval(id);
  }, [timer]);

  if (collapsed) {
    return (
      <div className="flex justify-center pt-2 shrink-0">
        {update?.availableVersion ? (
          <button
            onClick={
              update.status === "ready" || update.status === "permission_required"
                ? (update.onRestart ?? update.onInstall)
                : update.onInstall
            }
            disabled={update.status === "downloading"}
            title={
              update.status === "ready"
                ? `Restart to apply v${update.readyVersion ?? update.availableVersion}`
                : update.status === "permission_required"
                ? `Install update v${update.availableVersion}`
                : `Update v${update.availableVersion} available`
            }
            className="h-11 w-11 rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] flex items-center justify-center cursor-pointer hover:opacity-90 disabled:opacity-60 relative"
          >
            <RefreshCw className={`h-4 w-4 ${update.status === "downloading" ? "animate-spin" : ""}`} />
            {update.status === "ready" && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--t-sidecard-btn-bg)]" />
            )}
          </button>
        ) : timer ? (
          <button
            onClick={onStopAndSave}
            title={`Stop & Log (${formatStopwatch(elapsed)})`}
            className="h-11 w-11 rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] flex items-center justify-center cursor-pointer hover:opacity-90 relative"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            {timer.running && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--t-sidecard-btn-bg)] animate-pulse" />
            )}
          </button>
        ) : (
          <button
            onClick={onOpenTimer}
            title="Start Timer"
            className="h-11 w-11 rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] flex items-center justify-center cursor-pointer hover:opacity-90"
          >
            <Play className="h-4 w-4 fill-current" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[22px] bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] text-[var(--t-sidecard-ink)] p-4 flex flex-col gap-3 shrink-0 mt-3">
      {update?.availableVersion ? (
        <>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide opacity-70">
              {update.status === "ready"
                ? "Restart Required"
                : update.status === "permission_required"
                ? "Permission Needed"
                : update.status === "downloading"
                ? "Updating"
                : "Update Available"}
            </div>
            <div className="text-[17px] font-extrabold tracking-tight mt-0.5 tabular-nums">
              v{update.readyVersion ?? update.availableVersion}
            </div>
            <div className="text-[11px] font-medium opacity-80 mt-0.5">
              {update.status === "downloading"
                ? `Downloading ${Math.round(update.progress ?? 0)}%...`
                : update.status === "ready"
                ? update.platform === "android"
                  ? "Ready to install."
                  : "Installed. Restart to apply."
                : update.status === "permission_required"
                ? "Allow installs, then tap below."
                : "New release ready."}
            </div>
            {update.status === "downloading" && (
              <div className="mt-2 h-1.5 w-full rounded-full bg-black/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--t-sidecard-btn-bg)] transition-all duration-200"
                  style={{ width: `${Math.max(4, Math.round(update.progress ?? 0))}%` }}
                />
              </div>
            )}
          </div>
          <button
            onClick={
              update.status === "ready" || update.status === "permission_required"
                ? (update.onRestart ?? update.onInstall)
                : update.onInstall
            }
            disabled={update.status === "downloading"}
            className="w-full rounded-full bg-[var(--t-sidecard-btn-bg)] hover:opacity-90 disabled:opacity-60 py-2.5 text-xs font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
          >
            {update.status === "downloading"
              ? "Downloading..."
              : update.status === "ready"
              ? update.platform === "android"
                ? "Install Update"
                : "Restart Now"
              : update.status === "permission_required"
              ? "Install Update"
              : "Download & Install"}
          </button>
        </>
      ) : timer ? (
        <>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                {timer.running ? "Tracking" : "Paused"}
              </span>
              <span className="h-2 w-2 rounded-full bg-[var(--t-sidecard-btn-bg)] animate-pulse" />
            </div>
            <div className="text-[22px] font-extrabold tracking-tight tabular-nums mt-0.5">
              {formatStopwatch(elapsed)}
            </div>
            <div className="text-[11px] font-semibold opacity-80 truncate">
              {timerProjectName ?? "Session"}
            </div>
          </div>
          <button
            onClick={onStopAndSave}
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
              Log live billable hours across projects.
            </div>
          </div>
          <button
            onClick={onOpenTimer}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-sidecard-btn-bg)] hover:opacity-90 py-2.5 text-xs font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" />
            Start Timer
          </button>
        </>
      )}
    </div>
  );
});

const MobileTimerPill = memo(function MobileTimerPill({
  timer,
  onClick,
}: {
  timer: ActiveTimer | null;
  onClick: () => void;
}) {
  const [elapsed, setElapsed] = useState(() => getTimerElapsedMs(timer));

  useEffect(() => {
    setElapsed(getTimerElapsedMs(timer));
    if (!timer?.running) return;
    const id = window.setInterval(() => setElapsed(getTimerElapsedMs(timer)), 500);
    return () => window.clearInterval(id);
  }, [timer]);

  if (!timer) return null;
  return (
    <button
      onClick={onClick}
      className="rounded-full bg-[var(--t-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--t-accent-ink)] tabular-nums"
    >
      {formatStopwatch(elapsed)}
    </button>
  );
});

export function AppShell({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  onExecuteSearchAction,
  onOpenCommandPalette,
  children,
  update,
}: AppShellProps) {
  const { state, syncStatus, stopAndSaveTimer } = useApp();
  const { currentUser, lockWorkspace, signOut } = useAuth();
  const {
    notifications,
    unreadCount,
    systemEnabled,
    permission: notifPermission,
    markAllRead,
    clearNotifications,
    enableSystemNotifications,
  } = useNotifications();
  const seenBadgesKey = getSeenBadgesStorageKey(currentUser?.id ?? "default");
  const [bellOpen, setBellOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState(0);
  const [collapsed, setCollapsed] = useState<boolean>(loadSidebarCollapsed);
  const [seenBadges, setSeenBadges] = useState<SeenBadgeMap>(() => loadSeenBadges(seenBadgesKey));

  const searchResults = useMemo(
    () => searchWorkspace(state, searchQuery),
    [state, searchQuery]
  );

  useEffect(() => {
    setSearchActiveIndex(0);
  }, [searchQuery]);

  const handleSelectSearchItem = (item: GlobalSearchItem) => {
    setSearchFocused(false);
    setMobileSearchOpen(false);
    if (onExecuteSearchAction) {
      onExecuteSearchAction(item.action);
    } else if (item.action.type === "tab") {
      handleSelectTab(item.action.tab);
      onSearchChange(item.action.filterQuery ?? "");
    } else if (item.action.type === "settings") {
      handleSelectTab("settings");
      onSearchChange("");
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchQuery.trim()) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setSearchFocused(false);
      setMobileSearchOpen(false);
      onSearchChange("");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (searchResults.length > 0) {
        setSearchActiveIndex((prev) => (prev + 1) % searchResults.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (searchResults.length > 0) {
        setSearchActiveIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
      }
    } else if (e.key === "Enter") {
      const target = searchResults[searchActiveIndex];
      if (target) {
        e.preventDefault();
        handleSelectSearchItem(target);
      }
    }
  };

  useEffect(() => {
    setSeenBadges(loadSeenBadges(seenBadgesKey));
  }, [seenBadgesKey]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {
      // ignore storage error
    }
  }, [collapsed]);

  const activeTasksCount = state.entries.filter((e) => e.status === "active").length;
  const activeTodosCount = (state.todos ?? []).filter((t) => !t.completed).length;
  const pendingPayoutsCount = state.entries.filter(
    (e) => e.status === "pending_payout" || e.status === "review"
  ).length;
  const bellRawCount =
    pendingPayoutsCount + (update?.availableVersion ? 1 : 0) + unreadCount;

  const rawCounts = useMemo<Record<BadgeTab, number>>(
    () => ({
      projects: state.projects.length,
      tasks: activeTasksCount,
      payouts: pendingPayoutsCount,
    }),
    [state.projects.length, activeTasksCount, pendingPayoutsCount]
  );

  // Sync seen counts when items are deleted/completed or while actively viewing a tab/bell
  useEffect(() => {
    setSeenBadges((prev) => {
      let changed = false;
      const next: SeenBadgeMap = { ...prev };
      (["projects", "tasks", "payouts"] as BadgeTab[]).forEach((key) => {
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
      if (bellOpen) {
        if (next.notifications !== bellRawCount) {
          next.notifications = bellRawCount;
          changed = true;
        }
      } else if (typeof next.notifications === "number" && next.notifications > bellRawCount) {
        next.notifications = bellRawCount;
        changed = true;
      }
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
  }, [activeTab, rawCounts, seenBadgesKey, bellOpen, bellRawCount]);

  const handleToggleBell = () => {
    const opening = !bellOpen;
    setBellOpen(opening);
    if (opening) {
      markAllRead();
      setSeenBadges((prev) => {
        const next: SeenBadgeMap = { ...prev, notifications: bellRawCount };
        try {
          localStorage.setItem(seenBadgesKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab === "projects" || tab === "tasks" || tab === "payouts") {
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
      id: "projects",
      label: "Projects",
      icon: <Layers className="h-[18px] w-[18px] shrink-0" />,
      badge: getUnseenBadge("projects"),
    },
    {
      id: "tasks",
      label: "Tasks",
      icon: <ListChecks className="h-[18px] w-[18px] shrink-0" />,
      badge: getUnseenBadge("tasks"),
    },
    {
      id: "todos",
      label: "Todos",
      icon: <CheckSquare className="h-[18px] w-[18px] shrink-0" />,
      badge: activeTab === "todos" || activeTodosCount === 0 ? undefined : activeTodosCount,
    },
    {
      id: "notes",
      label: "Notes",
      icon: <FileText className="h-[18px] w-[18px] shrink-0" />,
    },
    {
      id: "payouts",
      label: "Payouts",
      icon: <Wallet className="h-[18px] w-[18px] shrink-0" />,
      badge: getUnseenBadge("payouts"),
    },
    {
      id: "expenses",
      label: "Expenses",
      icon: <Receipt className="h-[18px] w-[18px] shrink-0" />,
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

  const syncDotClass =
    syncStatus === "synced"
      ? "bg-emerald-500"
      : syncStatus === "syncing"
      ? "bg-amber-400 animate-pulse"
      : syncStatus === "offline"
      ? "bg-red-400"
      : "bg-transparent";

  const timerProject = state.projects.find((p) => p.id === state.timer?.projectId);
  const bellCount = bellOpen
    ? 0
    : Math.max(unreadCount, bellRawCount - (seenBadges.notifications ?? 0));
  const isNordic =
    state.settings.theme === "nordic" || state.settings.theme === "nordic-dark";

  const renderAccountPopover = (alignClass: string) => (
    <>
      <div className="fixed inset-0 z-30" onClick={() => setAccountMenuOpen(false)} />
      <div
        className={`absolute ${alignClass} mt-2 z-40 w-64 rounded-[20px] bg-[var(--t-surface)] p-3 shadow-xl border border-[var(--t-border)] flex flex-col gap-2 text-[var(--t-ink)] animate-popover-in`}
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
            <div className="text-xs font-bold text-[var(--t-ink)] truncate">
              {displayName}
            </div>
            <div className="text-[11px] text-[var(--t-muted)] truncate">{displayEmail}</div>
          </div>
        </div>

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

          <button
            type="button"
            onClick={() => {
              setAccountMenuOpen(false);
              void signOut();
            }}
            className="mt-1 border-t border-[var(--t-divider)] pt-2 flex items-center gap-2.5 rounded-xl hover:bg-[var(--t-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--t-danger)] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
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
          {collapsed ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                title="Expand sidebar"
                aria-label="Expand sidebar"
                className="group relative h-10 w-10 mx-auto rounded-2xl flex items-center justify-center cursor-pointer focus-visible:outline-none"
              >
                <span className="flex items-center justify-center transition-[opacity,transform] duration-200 group-hover:opacity-0 group-hover:scale-90 group-focus-visible:opacity-0 group-focus-visible:scale-90">
                  <RemotLogo theme={state.settings.theme} size={30} />
                </span>
                <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-[var(--t-shell-hover)] text-[var(--t-shell-ink)] opacity-0 scale-90 transition-[opacity,transform] duration-200 group-hover:opacity-100 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:scale-100">
                  <PanelLeftOpen className="h-[18px] w-[18px]" />
                </span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between px-1.5">
              <button
                onClick={() => handleSelectTab("overview")}
                className="flex items-center gap-2.5 cursor-pointer shrink-0"
                title="remot"
              >
                <RemotLogo theme={state.settings.theme} size={30} />
                <span className="text-[21px] font-bold tracking-tight text-[var(--t-shell-ink)]">
                  remot
                </span>
              </button>

              <button
                onClick={() => setCollapsed(true)}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="h-8 w-8 rounded-full hover:bg-[var(--t-shell-hover)] flex items-center justify-center text-[var(--t-shell-muted)] hover:text-[var(--t-shell-ink)] transition-colors cursor-pointer shrink-0"
              >
                <PanelLeftClose className="h-[17px] w-[17px]" />
              </button>
            </div>
          )}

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
                  className={`relative flex items-center rounded-full text-[13.5px] font-semibold transition-colors cursor-pointer shrink-0 ${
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
        <SidebarTimerSection
          collapsed={collapsed}
          timer={state.timer}
          timerProjectName={timerProject?.name}
          update={update}
          onStopAndSave={stopAndSaveTimer}
          onOpenTimer={() => handleSelectTab("timer")}
        />
      </aside>

      {/* Mobile Header */}
      <header
        className={`md:hidden pt-safe-header pb-3 bg-[var(--t-shell)] text-[var(--t-shell-ink)] px-4 flex items-center justify-between gap-3 sticky top-0 z-30 ${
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
          <MobileTimerPill timer={state.timer} onClick={() => handleSelectTab("timer")} />
          <button
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="h-9 w-9 rounded-full bg-[var(--t-shell-hover)] flex items-center justify-center"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={handleToggleBell}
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
        <div className="md:hidden bg-[var(--t-shell)] px-4 pb-3 border-b border-[var(--t-shell-border)] relative z-30">
          <div className="flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] px-4 py-2">
            <Search className="h-4 w-4 text-[var(--t-muted)] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              onFocus={() => setSearchFocused(true)}
              placeholder="Search notes, tasks, settings..."
              autoFocus
              className="w-full text-sm text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none bg-transparent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="h-6 w-6 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(false);
                setSearchFocused(false);
              }}
              className="text-[11px] font-semibold text-[var(--t-muted)] shrink-0"
            >
              Done
            </button>
          </div>
          {searchQuery.trim().length > 0 && (
            <GlobalSearchDropdown
              query={searchQuery}
              results={searchResults}
              activeIndex={searchActiveIndex}
              onHoverIndex={setSearchActiveIndex}
              onSelect={handleSelectSearchItem}
              isMobile
            />
          )}
        </div>
      )}

      {/* Main Scrollable Canvas */}
      <main
        className={`flex-1 md:h-full md:overflow-y-auto smooth-scroll bg-[var(--t-canvas)] px-4 sm:px-6 lg:px-8 py-5 pb-28 md:pb-8 flex flex-col gap-5 min-w-0 ${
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
                  {syncStatus !== "idle" && (
                    <span
                      title={`Sync: ${syncStatus}`}
                      className={`h-2 w-2 rounded-full ${syncDotClass}`}
                    />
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
            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title="Command Palette (Ctrl/Cmd + K)"
                className="btn-secondary hidden lg:inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-3 py-2 text-[11px] font-bold text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              >
                <span className="font-mono">⌘K</span>
              </button>
            )}
            <div className="relative">
              <div className="flex items-center gap-2 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] focus-within:border-[var(--t-primary)] px-4 py-2 w-[230px] lg:w-[290px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors">
                <Search className="h-4 w-4 text-[var(--t-muted)] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setSearchFocused(true);
                  }}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search notes, tasks, settings..."
                  aria-label="Global search"
                  className="w-full text-[13px] font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none bg-transparent"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSearchChange("");
                    }}
                    aria-label="Clear search"
                    className="h-5 w-5 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {searchFocused && searchQuery.trim().length > 0 && (
                <GlobalSearchDropdown
                  query={searchQuery}
                  results={searchResults}
                  activeIndex={searchActiveIndex}
                  onHoverIndex={setSearchActiveIndex}
                  onSelect={handleSelectSearchItem}
                />
              )}
            </div>

            <div className="relative">
              <button
                onClick={handleToggleBell}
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
            </div>
          </div>
        </div>

        {/* Page Content */}
        <div key={activeTab} className="flex-1 min-w-0 animate-page-in">
          {children}
        </div>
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
              ["projects", "todos", "notes", "payouts", "expenses", "analytics", "settings"].includes(activeTab)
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
          className="md:hidden fixed inset-0 z-40 flex items-end bg-black/55 backdrop-blur-[1px] animate-backdrop-in"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-[28px] bg-[var(--t-shell)] text-[var(--t-shell-ink)] px-5 pt-3 pb-safe-drawer flex flex-col gap-2 border-t border-[var(--t-shell-border)] shadow-2xl animate-drawer-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-[var(--t-shell-muted)]/40" />
            <div className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--t-shell-muted)]">
              More
            </div>
            {(
              [
                { id: "projects", label: "Projects", icon: <Layers className="h-4 w-4" /> },
                { id: "todos", label: "Todos", icon: <CheckSquare className="h-4 w-4" /> },
                { id: "notes", label: "Notes", icon: <FileText className="h-4 w-4" /> },
                { id: "payouts", label: "Payouts", icon: <Wallet className="h-4 w-4" /> },
                { id: "expenses", label: "Expenses", icon: <Receipt className="h-4 w-4" /> },
                { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
                { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    handleSelectTab(item.id);
                    setMoreOpen(false);
                  }}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[var(--t-nav-active-bg)] text-[var(--t-nav-active-ink)] border-transparent"
                      : "bg-[var(--t-shell-hover)] text-[var(--t-shell-ink)] border-[var(--t-shell-border)]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {/* Shared Responsive Notification Panel (Desktop Popover + Mobile Sheet) */}
      {bellOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-start md:justify-end bg-black/50 md:bg-transparent animate-backdrop-in"
          onClick={() => setBellOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[340px] md:mt-[72px] md:mr-8 rounded-t-[28px] md:rounded-[22px] bg-[var(--t-surface)] border border-[var(--t-border)] shadow-2xl p-4 pb-safe-drawer md:pb-4 flex flex-col gap-3 max-h-[82vh] md:max-h-[480px] animate-drawer-up md:animate-popover-in text-[var(--t-ink)]"
          >
            <div className="mx-auto md:hidden h-1 w-10 rounded-full bg-[var(--t-muted)]/35 -mt-1 mb-0.5" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--t-primary)]" />
                <span className="text-xs font-bold uppercase tracking-wide text-[var(--t-ink)]">
                  Notifications
                </span>
              </div>
              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotifications}
                    className="text-[11px] font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBellOpen(false)}
                  aria-label="Close notifications"
                  className="h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto smooth-scroll flex flex-col gap-2.5 pr-0.5">
              {update?.availableVersion && (
                <div className="rounded-2xl bg-[var(--t-sidecard-bg)] border border-[var(--t-sidecard-border)] p-3 text-[var(--t-sidecard-ink)]">
                  <div className="text-xs font-bold">
                    {update.status === "ready"
                      ? update.platform === "android"
                        ? `v${update.readyVersion ?? update.availableVersion} downloaded — ready to install`
                        : `v${update.readyVersion ?? update.availableVersion} installed — restart to apply`
                      : update.status === "permission_required"
                      ? `v${update.availableVersion} downloaded — permission needed`
                      : update.status === "downloading"
                      ? `Downloading v${update.availableVersion} (${Math.round(update.progress ?? 0)}%)`
                      : `remot v${update.availableVersion} available`}
                  </div>
                  <button
                    type="button"
                    disabled={update.status === "downloading"}
                    onClick={() => {
                      setBellOpen(false);
                      if (update.status === "ready" || update.status === "permission_required") {
                        (update.onRestart ?? update.onInstall)?.();
                      } else {
                        update.onInstall?.();
                      }
                    }}
                    className="mt-2 rounded-full bg-[var(--t-sidecard-btn-bg)] disabled:opacity-60 px-3.5 py-1.5 text-[11px] font-bold text-[var(--t-sidecard-btn-ink)] cursor-pointer"
                  >
                    {update.status === "ready"
                      ? update.platform === "android"
                        ? "Install Update"
                        : "Restart Now"
                      : update.status === "permission_required"
                      ? "Install Update"
                      : update.status === "downloading"
                      ? "Downloading..."
                      : "Download & Install"}
                  </button>
                </div>
              )}

              {pendingPayoutsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    handleSelectTab("payouts");
                  }}
                  className="rounded-2xl bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)] border border-[var(--t-border)] p-3 text-left cursor-pointer"
                >
                  <div className="text-xs font-bold text-[var(--t-ink)] tabular-nums">
                    {pendingPayoutsCount} pending payout{pendingPayoutsCount === 1 ? "" : "s"}
                  </div>
                  <div className="text-[11px] text-[var(--t-muted)] mt-0.5">
                    Open Payouts ledger
                  </div>
                </button>
              )}

              {notifications.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-divider)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-[var(--t-ink)]">{n.title}</div>
                        <span className="text-[10px] font-medium text-[var(--t-muted)] tabular-nums shrink-0">
                          {new Date(n.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--t-muted)] mt-0.5 leading-snug">
                        {n.body}
                      </div>
                      {n.actionLabel && n.onAction && (
                        <button
                          type="button"
                          onClick={() => {
                            setBellOpen(false);
                            n.onAction?.();
                          }}
                          className="mt-2 rounded-full bg-[var(--t-primary)] px-3 py-1 text-[10.5px] font-bold text-[var(--t-primary-ink)] cursor-pointer"
                        >
                          {n.actionLabel}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                !update?.availableVersion &&
                pendingPayoutsCount === 0 && (
                  <div className="py-8 text-center text-xs font-medium text-[var(--t-muted)]">
                    All caught up — no new alerts.
                  </div>
                )
              )}
            </div>

            {notifPermission !== "granted" && notifPermission !== "unsupported" && systemEnabled && (
              <button
                type="button"
                onClick={() => void enableSystemNotifications()}
                className="w-full rounded-full bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)] border border-[var(--t-border)] py-2 text-[11px] font-bold text-[var(--t-ink)] cursor-pointer"
              >
                Enable OS System Notifications
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
