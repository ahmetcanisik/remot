import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  CheckSquare,
  Clock,
  FileText,
  Layers,
  LayoutGrid,
  ListChecks,
  Lock,
  MessageSquare,
  Palette,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  Square,
  Upload,
  Wallet,
} from "lucide-react";
import type { AppTheme, NavTab } from "../../types";
import { useApp } from "../../store/AppContext";
import { useAuth } from "../../store/AuthContext";

interface CommandItem {
  id: string;
  group: "Quick Actions" | "Navigation" | "Records";
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onQuickLog: () => void;
  onOpenImport: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onQuickLog,
  onOpenImport,
}: CommandPaletteProps) {
  const { state, pauseTimer, resumeTimer, stopAndSaveTimer, updateSettings } = useApp();
  const { lockWorkspace } = useAuth();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const closeAnd = (fn: () => void) => () => {
      onClose();
      fn();
    };

    const actions: CommandItem[] = [
      {
        id: "act-log",
        group: "Quick Actions",
        label: "Log Work Entry",
        subtitle: "Add a new task or session",
        icon: <Plus className="h-4 w-4" />,
        run: closeAnd(onQuickLog),
      },
      {
        id: "act-import",
        group: "Quick Actions",
        label: "AI Earnings Import",
        subtitle: "CSV, XLSX, XML, JSON, PDF",
        icon: <Upload className="h-4 w-4" />,
        run: closeAnd(onOpenImport),
      },
      {
        id: "act-todo",
        group: "Quick Actions",
        label: "New Todo",
        subtitle: "Jump to Todos checklist",
        icon: <CheckSquare className="h-4 w-4" />,
        run: closeAnd(() => onNavigate("todos")),
      },
      {
        id: "act-note",
        group: "Quick Actions",
        label: "New Note",
        subtitle: "Open Markdown Notes workspace",
        icon: <FileText className="h-4 w-4" />,
        run: closeAnd(() => onNavigate("notes")),
      },
    ];

    if (state.timer) {
      actions.unshift(
        state.timer.running
          ? {
              id: "act-timer-pause",
              group: "Quick Actions",
              label: "Pause Running Timer",
              subtitle: state.timer.title,
              icon: <Pause className="h-4 w-4" />,
              run: closeAnd(pauseTimer),
            }
          : {
              id: "act-timer-resume",
              group: "Quick Actions",
              label: "Resume Paused Timer",
              subtitle: state.timer.title,
              icon: <Play className="h-4 w-4" />,
              run: closeAnd(resumeTimer),
            },
        {
          id: "act-timer-stop",
          group: "Quick Actions",
          label: "Stop & Log Timer",
          subtitle: "Save session to pending payouts",
          icon: <Square className="h-4 w-4" />,
          run: closeAnd(stopAndSaveTimer),
        }
      );
    } else {
      actions.unshift({
        id: "act-timer-open",
        group: "Quick Actions",
        label: "Start Live Timer",
        subtitle: "Track billable time",
        icon: <Clock className="h-4 w-4" />,
        run: closeAnd(() => onNavigate("timer")),
      });
    }

    const themeChoices: Array<{ id: AppTheme; label: string }> = [
      { id: "obsidian", label: "Theme: Obsidian Lime" },
      { id: "dark", label: "Theme: Dark Mode" },
      { id: "nordic", label: "Theme: Nordic Calm" },
      { id: "nordic-dark", label: "Theme: Nordic Dark" },
    ];
    for (const t of themeChoices) {
      if (state.settings.theme !== t.id) {
        actions.push({
          id: `act-theme-${t.id}`,
          group: "Quick Actions",
          label: t.label,
          icon: <Palette className="h-4 w-4" />,
          run: closeAnd(() => updateSettings({ theme: t.id })),
        });
      }
    }

    actions.push({
      id: "act-lock",
      group: "Quick Actions",
      label: "Lock Workspace",
      icon: <Lock className="h-4 w-4" />,
      run: closeAnd(lockWorkspace),
    });

    const nav: CommandItem[] = [
      { id: "nav-overview", group: "Navigation", label: "Overview", icon: <LayoutGrid className="h-4 w-4" />, run: closeAnd(() => onNavigate("overview")) },
      { id: "nav-chat", group: "Navigation", label: "AI Chat", icon: <MessageSquare className="h-4 w-4" />, run: closeAnd(() => onNavigate("chat")) },
      { id: "nav-projects", group: "Navigation", label: "Projects", icon: <Layers className="h-4 w-4" />, run: closeAnd(() => onNavigate("projects")) },
      { id: "nav-tasks", group: "Navigation", label: "Tasks", icon: <ListChecks className="h-4 w-4" />, run: closeAnd(() => onNavigate("tasks")) },
      { id: "nav-todos", group: "Navigation", label: "Todos", icon: <CheckSquare className="h-4 w-4" />, run: closeAnd(() => onNavigate("todos")) },
      { id: "nav-notes", group: "Navigation", label: "Notes", icon: <FileText className="h-4 w-4" />, run: closeAnd(() => onNavigate("notes")) },
      { id: "nav-payouts", group: "Navigation", label: "Payouts", icon: <Wallet className="h-4 w-4" />, run: closeAnd(() => onNavigate("payouts")) },
      { id: "nav-expenses", group: "Navigation", label: "Expenses", icon: <Wallet className="h-4 w-4" />, run: closeAnd(() => onNavigate("expenses")) },
      { id: "nav-timer", group: "Navigation", label: "Timer", icon: <Clock className="h-4 w-4" />, run: closeAnd(() => onNavigate("timer")) },
      { id: "nav-analytics", group: "Navigation", label: "Analytics", icon: <BarChart3 className="h-4 w-4" />, run: closeAnd(() => onNavigate("analytics")) },
      { id: "nav-settings", group: "Navigation", label: "Settings", icon: <Settings className="h-4 w-4" />, run: closeAnd(() => onNavigate("settings")) },
    ];

    const records: CommandItem[] = [
      ...state.projects.slice(0, 10).map((p) => ({
        id: `rec-prj-${p.id}`,
        group: "Records" as const,
        label: p.name,
        subtitle: `${p.platform} · ${p.sector}`,
        icon: <Layers className="h-4 w-4" />,
        run: closeAnd(() => onNavigate("projects")),
      })),
      ...(state.todos ?? [])
        .filter((t) => !t.completed)
        .slice(0, 6)
        .map((t) => ({
          id: `rec-todo-${t.id}`,
          group: "Records" as const,
          label: t.title,
          subtitle: `Todo · ${t.priority}`,
          icon: <CheckSquare className="h-4 w-4" />,
          run: closeAnd(() => onNavigate("todos")),
        })),
      ...(state.notes ?? []).slice(0, 6).map((n) => ({
        id: `rec-note-${n.id}`,
        group: "Records" as const,
        label: n.title || "Untitled Note",
        subtitle: "Note",
        icon: <FileText className="h-4 w-4" />,
        run: closeAnd(() => onNavigate("notes")),
      })),
    ];

    return [...actions, ...nav, ...records];
  }, [
    state.timer,
    state.settings.theme,
    state.projects,
    state.todos,
    state.notes,
    onClose,
    onNavigate,
    onQuickLog,
    onOpenImport,
    pauseTimer,
    resumeTimer,
    stopAndSaveTimer,
    updateSettings,
    lockWorkspace,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-cmd-idx="${activeIndex}"]`) as HTMLElement | null;
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
      } else if (e.key === "Enter") {
        e.preventDefault();
        filtered[activeIndex]?.run();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  let globalIdx = 0;
  const groups = (["Quick Actions", "Navigation", "Records"] as const)
    .map((group) => ({
      group,
      rows: filtered.filter((item) => item.group === group),
    }))
    .filter((g) => g.rows.length > 0);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-[2px] animate-backdrop-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] overflow-hidden rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] shadow-2xl animate-modal-in flex flex-col max-h-[70vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--t-divider)]">
          <Search className="h-4 w-4 text-[var(--t-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search..."
            className="flex-1 min-w-0 bg-transparent text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none"
          />
          <kbd className="hidden sm:inline-flex rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--t-muted)]">
            ESC
          </kbd>
        </div>

        <div ref={listRef} className="overflow-y-auto smooth-scroll p-2 flex-1 min-h-0">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs font-medium text-[var(--t-muted)]">
              No matching commands found.
            </div>
          ) : (
            groups.map(({ group, rows }) => (
              <div key={group} className="mb-2 last:mb-0">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--t-muted)]">
                  {group}
                </div>
                {rows.map((item) => {
                  const idx = globalIdx++;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      data-cmd-idx={idx}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.run}
                      className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left cursor-pointer transition-colors ${
                        active
                          ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                          : "text-[var(--t-ink)] hover:bg-[var(--t-surface-hover)]"
                      }`}
                    >
                      <span className={active ? "opacity-95" : "text-[var(--t-muted)]"}>
                        {item.icon}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13px] font-semibold truncate">{item.label}</span>
                        {item.subtitle && (
                          <span
                            className={`block text-[11px] truncate ${
                              active ? "opacity-75" : "text-[var(--t-muted)]"
                            }`}
                          >
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
