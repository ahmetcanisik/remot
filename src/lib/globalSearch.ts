import type { AppState, NavTab } from "../types";

export type SearchResultCategory =
  | "Tabs"
  | "Settings"
  | "Features"
  | "Projects"
  | "Tasks"
  | "Todos"
  | "Notes"
  | "Expenses"
  | "Payouts"
  | "Chats";

export type SettingsSectionId =
  | "profile"
  | "goals"
  | "security"
  | "theme"
  | "ai"
  | "notifications"
  | "version"
  | "data"
  | "danger";

export type SearchFeatureId =
  | "quick_log"
  | "ai_import"
  | "start_timer"
  | "pomodoro"
  | "lock"
  | "check_updates"
  | "theme_obsidian"
  | "theme_nordic"
  | "theme_nordic_dark"
  | "theme_dark";

export type GlobalSearchAction =
  | { type: "tab"; tab: NavTab; filterQuery?: string }
  | { type: "settings"; sectionId: SettingsSectionId }
  | { type: "chat"; sessionId: string }
  | { type: "feature"; featureId: SearchFeatureId };

export interface GlobalSearchItem {
  id: string;
  category: SearchResultCategory;
  title: string;
  subtitle: string;
  keywords: string[];
  action: GlobalSearchAction;
}

export const SEARCH_CATEGORY_ORDER: readonly SearchResultCategory[] = [
  "Tabs",
  "Settings",
  "Features",
  "Notes",
  "Todos",
  "Tasks",
  "Projects",
  "Payouts",
  "Expenses",
  "Chats",
];

const STATIC_TAB_ITEMS: GlobalSearchItem[] = [
  {
    id: "tab-overview",
    category: "Tabs",
    title: "Overview",
    subtitle: "Dashboard summary, charts & quick actions",
    keywords: ["home", "dashboard", "summary", "metrics", "kpi"],
    action: { type: "tab", tab: "overview" },
  },
  {
    id: "tab-chat",
    category: "Tabs",
    title: "AI Chat",
    subtitle: "Ask questions about your earnings and tasks",
    keywords: ["assistant", "ai", "chat", "gpt", "claude", "gemini", "ask", "messages"],
    action: { type: "tab", tab: "chat" },
  },
  {
    id: "tab-projects",
    category: "Tabs",
    title: "Projects",
    subtitle: "Platforms, clients, hourly rates & billing rules",
    keywords: ["platforms", "clients", "rates", "fees", "upwork", "scale", "mercor"],
    action: { type: "tab", tab: "projects" },
  },
  {
    id: "tab-tasks",
    category: "Tabs",
    title: "Tasks",
    subtitle: "Work entries, logged hours & recurring rules",
    keywords: ["work", "entries", "logs", "hours", "recurring", "history"],
    action: { type: "tab", tab: "tasks" },
  },
  {
    id: "tab-todos",
    category: "Tabs",
    title: "Todos",
    subtitle: "Checklist, priorities & due dates",
    keywords: ["checklist", "todo", "to-do", "reminders", "tasks", "priority"],
    action: { type: "tab", tab: "todos" },
  },
  {
    id: "tab-notes",
    category: "Tabs",
    title: "Notes",
    subtitle: "Markdown notes, tags & pinned memos",
    keywords: ["markdown", "memo", "scratchpad", "docs", "writing", "journal"],
    action: { type: "tab", tab: "notes" },
  },
  {
    id: "tab-payouts",
    category: "Tabs",
    title: "Payouts",
    subtitle: "Pending payments, calendar & PDF invoices",
    keywords: ["payments", "invoice", "pdf", "money", "calendar", "ledger", "income"],
    action: { type: "tab", tab: "payouts" },
  },
  {
    id: "tab-expenses",
    category: "Tabs",
    title: "Expenses",
    subtitle: "Business costs & true net profit tracking",
    keywords: ["costs", "spending", "receipts", "tax", "deductions", "subscriptions"],
    action: { type: "tab", tab: "expenses" },
  },
  {
    id: "tab-timer",
    category: "Tabs",
    title: "Timer",
    subtitle: "Live stopwatch, Pomodoro & idle detection",
    keywords: ["stopwatch", "clock", "track", "pomodoro", "focus", "session", "time"],
    action: { type: "tab", tab: "timer" },
  },
  {
    id: "tab-analytics",
    category: "Tabs",
    title: "Analytics",
    subtitle: "Month-end forecast, sectors & effective rates",
    keywords: ["charts", "stats", "forecast", "profit", "tax", "goals", "reports"],
    action: { type: "tab", tab: "analytics" },
  },
  {
    id: "tab-settings",
    category: "Tabs",
    title: "Settings",
    subtitle: "Account, themes, AI model, updates & data",
    keywords: ["preferences", "config", "options", "profile", "account"],
    action: { type: "tab", tab: "settings" },
  },
];

const STATIC_SETTINGS_ITEMS: GlobalSearchItem[] = [
  {
    id: "set-profile",
    category: "Settings",
    title: "Account & Profile",
    subtitle: "Display name, email & avatar color",
    keywords: ["account", "profile", "name", "email", "avatar", "user"],
    action: { type: "settings", sectionId: "profile" },
  },
  {
    id: "set-goals",
    category: "Settings",
    title: "Goals, Currency & Tax",
    subtitle: "Monthly target, weekly hours, FX currency & tax reserve",
    keywords: ["goal", "currency", "usd", "eur", "gbp", "try", "fx", "tax", "reserve", "target"],
    action: { type: "settings", sectionId: "goals" },
  },
  {
    id: "set-security",
    category: "Settings",
    title: "Security & Sessions",
    subtitle: "Password, recovery code & active devices",
    keywords: ["security", "password", "recovery", "sessions", "devices", "lock", "auth"],
    action: { type: "settings", sectionId: "security" },
  },
  {
    id: "set-theme",
    category: "Settings",
    title: "Themes & Appearance",
    subtitle: "Obsidian Lime, Nordic Calm, Nordic Dark & Dark Mode",
    keywords: ["theme", "appearance", "colors", "dark", "light", "nordic", "obsidian", "ui"],
    action: { type: "settings", sectionId: "theme" },
  },
  {
    id: "set-ai",
    category: "Settings",
    title: "AI Model & API Key",
    subtitle: "Configure provider, model, base URL & synced key",
    keywords: ["ai", "model", "api key", "openai", "anthropic", "gemini", "ollama", "openrouter"],
    action: { type: "settings", sectionId: "ai" },
  },
  {
    id: "set-notifications",
    category: "Settings",
    title: "Notifications & Alerts",
    subtitle: "System notifications, permission & test alert",
    keywords: ["notifications", "alerts", "toast", "banner", "bell", "system", "push", "sound"],
    action: { type: "settings", sectionId: "notifications" },
  },
  {
    id: "set-version",
    category: "Settings",
    title: "App Version & Updates",
    subtitle: "Check, download, install & restart for updates",
    keywords: ["version", "update", "upgrade", "release", "apk", "download", "restart", "changelog"],
    action: { type: "settings", sectionId: "version" },
  },
  {
    id: "set-data",
    category: "Settings",
    title: "Import & Export Data",
    subtitle: "JSON, CSV, XML, XLSX & PDF backup tools",
    keywords: ["export", "import", "backup", "json", "csv", "xml", "xlsx", "pdf", "data"],
    action: { type: "settings", sectionId: "data" },
  },
  {
    id: "set-danger",
    category: "Settings",
    title: "Delete Account",
    subtitle: "Permanently remove account and synced workspace",
    keywords: ["delete", "remove", "danger", "account", "wipe"],
    action: { type: "settings", sectionId: "danger" },
  },
];

const STATIC_FEATURE_ITEMS: GlobalSearchItem[] = [
  {
    id: "feat-log",
    category: "Features",
    title: "Log Work Entry",
    subtitle: "Quickly add a new completed or active work log",
    keywords: ["add", "new", "log", "work", "entry", "hours", "earnings"],
    action: { type: "feature", featureId: "quick_log" },
  },
  {
    id: "feat-import",
    category: "Features",
    title: "AI Earnings Import",
    subtitle: "Extract work entries from CSV, XLSX, XML, JSON or PDF",
    keywords: ["import", "ai", "statement", "upload", "csv", "xlsx", "pdf", "duplicates"],
    action: { type: "feature", featureId: "ai_import" },
  },
  {
    id: "feat-timer",
    category: "Features",
    title: "Start Live Timer",
    subtitle: "Open stopwatch to track billable hours",
    keywords: ["timer", "stopwatch", "start", "track", "live", "billing"],
    action: { type: "feature", featureId: "start_timer" },
  },
  {
    id: "feat-pomodoro",
    category: "Features",
    title: "Pomodoro Focus Mode",
    subtitle: "25/50m focus intervals with break alerts",
    keywords: ["pomodoro", "focus", "break", "chime", "countdown"],
    action: { type: "feature", featureId: "pomodoro" },
  },
  {
    id: "feat-updates",
    category: "Features",
    title: "Check for Updates",
    subtitle: "Look for a newer remot release and install in-app",
    keywords: ["check", "update", "latest", "release", "new version"],
    action: { type: "feature", featureId: "check_updates" },
  },
  {
    id: "feat-lock",
    category: "Features",
    title: "Lock Workspace",
    subtitle: "Require password to resume this session",
    keywords: ["lock", "privacy", "security", "screen"],
    action: { type: "feature", featureId: "lock" },
  },
  {
    id: "feat-theme-obsidian",
    category: "Features",
    title: "Switch Theme: Obsidian Lime",
    subtitle: "Dark shell with lime accent",
    keywords: ["theme", "obsidian", "lime", "switch"],
    action: { type: "feature", featureId: "theme_obsidian" },
  },
  {
    id: "feat-theme-nordic",
    category: "Features",
    title: "Switch Theme: Nordic Calm",
    subtitle: "Light shell with crisp blue accent",
    keywords: ["theme", "nordic", "calm", "light", "blue", "switch"],
    action: { type: "feature", featureId: "theme_nordic" },
  },
  {
    id: "feat-theme-nordic-dark",
    category: "Features",
    title: "Switch Theme: Nordic Dark",
    subtitle: "Deep slate dark Nordic shell with cobalt blue",
    keywords: ["theme", "nordic", "dark", "slate", "blue", "night", "switch"],
    action: { type: "feature", featureId: "theme_nordic_dark" },
  },
  {
    id: "feat-theme-dark",
    category: "Features",
    title: "Switch Theme: Dark Mode",
    subtitle: "Full dark studio with lime accent",
    keywords: ["theme", "dark", "night", "lime", "switch"],
    action: { type: "feature", featureId: "theme_dark" },
  },
];

function stripSnippet(raw: string, maxLen = 72): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1).trimEnd()}…` : clean;
}

function scoreItem(item: GlobalSearchItem, lowerQuery: string, tokens: string[]): number {
  const titleLower = item.title.toLowerCase();
  const subLower = item.subtitle.toLowerCase();
  const kwLower = item.keywords.map((k) => k.toLowerCase());

  // Require every token to appear somewhere in title, subtitle, or keywords
  for (const tok of tokens) {
    const matched =
      titleLower.includes(tok) || subLower.includes(tok) || kwLower.some((k) => k.includes(tok));
    if (!matched) return 0;
  }

  let score = 10;
  if (titleLower === lowerQuery) score += 120;
  else if (titleLower.startsWith(lowerQuery)) score += 80;
  else if (titleLower.includes(lowerQuery)) score += 50;

  for (const tok of tokens) {
    if (titleLower.startsWith(tok)) score += 20;
    else if (titleLower.includes(tok)) score += 12;
    else if (kwLower.some((k) => k === tok)) score += 10;
    else if (kwLower.some((k) => k.includes(tok))) score += 6;
    else score += 3;
  }

  // Slight boost for navigation items when query is short
  if (item.category === "Tabs" || item.category === "Settings" || item.category === "Features") {
    score += 4;
  }

  return score;
}

export function buildSearchIndex(state: AppState): GlobalSearchItem[] {
  const projectMap = new Map(state.projects.map((p) => [p.id, p]));

  const projects: GlobalSearchItem[] = state.projects.map((p) => ({
    id: `prj-${p.id}`,
    category: "Projects",
    title: p.name,
    subtitle: `${p.platform} · ${p.sector}`,
    keywords: [p.platform, p.sector, p.billingType, p.status],
    action: { type: "tab", tab: "projects", filterQuery: p.name },
  }));

  const tasks: GlobalSearchItem[] = state.entries.map((e) => {
    const projectName = projectMap.get(e.projectId)?.name ?? "Project";
    const isPending = e.status === "pending_payout" || e.status === "review";
    return {
      id: `entry-${e.id}`,
      category: isPending ? "Payouts" : "Tasks",
      title: e.title || projectName,
      subtitle: `${projectName} · ${e.date} · ${e.status.replace("_", " ")}`,
      keywords: [projectName, e.date, e.status, e.dueDate ?? ""],
      action: isPending
        ? { type: "tab", tab: "payouts" }
        : { type: "tab", tab: "tasks", filterQuery: e.title },
    };
  });

  const todos: GlobalSearchItem[] = (state.todos ?? []).map((t) => ({
    id: `todo-${t.id}`,
    category: "Todos",
    title: t.title,
    subtitle: `${t.completed ? "Completed" : "Open"} · ${t.priority}${t.dueDate ? ` · Due ${t.dueDate}` : ""}`,
    keywords: [t.priority, t.dueDate ?? "", projectMap.get(t.projectId ?? "")?.name ?? "", t.completed ? "done" : "open"],
    action: { type: "tab", tab: "todos", filterQuery: t.title },
  }));

  const notes: GlobalSearchItem[] = (state.notes ?? []).map((n) => ({
    id: `note-${n.id}`,
    category: "Notes",
    title: n.title || "Untitled Note",
    subtitle: stripSnippet(n.content) || (n.tags.length > 0 ? n.tags.join(", ") : "Empty note"),
    keywords: [...n.tags, n.content.slice(0, 300), n.pinned ? "pinned" : ""],
    action: { type: "tab", tab: "notes", filterQuery: n.title || n.tags[0] || "" },
  }));

  const expenses: GlobalSearchItem[] = (state.expenses ?? []).map((x) => ({
    id: `exp-${x.id}`,
    category: "Expenses",
    title: x.title,
    subtitle: `${x.category} · ${x.date} · ${x.amount}`,
    keywords: [x.category, x.notes ?? "", x.date, x.currency ?? ""],
    action: { type: "tab", tab: "expenses", filterQuery: x.title },
  }));

  const chats: GlobalSearchItem[] = (state.chatSessions ?? []).map((c) => {
    const lastMsg = c.messages[c.messages.length - 1]?.content ?? "";
    return {
      id: `chat-${c.id}`,
      category: "Chats",
      title: c.title || "Untitled Chat",
      subtitle: stripSnippet(lastMsg) || `${c.messages.length} message(s)`,
      keywords: c.messages.slice(-4).map((m) => m.content.slice(0, 200)),
      action: { type: "chat", sessionId: c.id },
    };
  });

  return [
    ...STATIC_TAB_ITEMS,
    ...STATIC_SETTINGS_ITEMS,
    ...STATIC_FEATURE_ITEMS,
    ...notes,
    ...todos,
    ...tasks,
    ...projects,
    ...expenses,
    ...chats,
  ];
}

export function searchWorkspace(state: AppState, query: string, limit = 24): GlobalSearchItem[] {
  const lowerQuery = query.trim().toLowerCase();
  if (!lowerQuery) return [];
  const tokens = lowerQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const all = buildSearchIndex(state);
  const scored: Array<{ item: GlobalSearchItem; score: number }> = [];

  for (const item of all) {
    const s = scoreItem(item, lowerQuery, tokens);
    if (s > 0) scored.push({ item, score: s });
  }

  scored.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));

  // Cap per category so one big list doesn't crowd out other categories
  const perCategory = new Map<SearchResultCategory, number>();
  const picked: GlobalSearchItem[] = [];
  for (const { item } of scored) {
    const count = perCategory.get(item.category) ?? 0;
    const catCap = item.category === "Tabs" || item.category === "Settings" ? 5 : 4;
    if (count >= catCap) continue;
    perCategory.set(item.category, count + 1);
    picked.push(item);
    if (picked.length >= limit) break;
  }

  // Group nicely according to SEARCH_CATEGORY_ORDER while preserving within-category score order
  const orderIndex = (cat: SearchResultCategory) => SEARCH_CATEGORY_ORDER.indexOf(cat);
  picked.sort((a, b) => orderIndex(a.category) - orderIndex(b.category));
  return picked;
}
