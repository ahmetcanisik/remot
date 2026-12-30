export type Sector =
  | "AI Training"
  | "Data Annotation"
  | "Freelance"
  | "Development"
  | "Consulting"
  | "Testing"
  | "Design"
  | "Content"
  | "Other";

export type BillingType = "hourly" | "task" | "project";

export type PayoutCycle = "weekly" | "biweekly" | "monthly" | "per_task" | "manual";

export type ProjectColor = "lavender" | "charcoal" | "lime" | "slate" | "indigo" | "emerald";

export type ProjectStatus = "active" | "paused";

export interface Project {
  id: string;
  name: string;
  platform: string;
  sector: Sector;
  billingType: BillingType;
  defaultRate: number;
  feePercent: number;
  payoutCycle: PayoutCycle;
  color: ProjectColor;
  currency?: CurrencyCode;
  portalUrl?: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt?: string;
}

export type WorkStatus = "active" | "review" | "pending_payout" | "paid";

export interface WorkEntry {
  id: string;
  projectId: string;
  title: string;
  date: string;
  dueDate?: string;
  hours: number;
  quantity: number;
  rate: number;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  status: WorkStatus;
  paidAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type TodoPriority = "low" | "medium" | "high";

export interface TodoItem {
  id: string;
  title: string;
  completed: boolean;
  priority: TodoPriority;
  dueDate?: string;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  projectId?: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveTimer {
  projectId: string;
  title: string;
  rate: number;
  startedAt: number | null;
  accumulatedMs: number;
  running: boolean;
}

export type CurrencyCode = "USD" | "EUR" | "GBP" | "TRY";

export type Timeframe = "today" | "week" | "month" | "year" | "all";

export type NavTab =
  | "overview"
  | "chat"
  | "projects"
  | "tasks"
  | "todos"
  | "notes"
  | "payouts"
  | "expenses"
  | "timer"
  | "analytics"
  | "settings";

export type AppTheme = "obsidian" | "nordic" | "nordic-dark" | "dark";

export type AiProviderId =
  | "openai"
  | "anthropic"
  | "gemini"
  | "openrouter"
  | "ollama"
  | "custom";

export interface AiSettings {
  provider: AiProviderId;
  model: string;
  customModel: string;
  useCustomModel: boolean;
  apiKey: string;
  baseUrl: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedImportItem {
  id: string;
  selected: boolean;
  projectName: string;
  projectId: string;
  platform: string;
  sector: Sector;
  title: string;
  date: string;
  hours: number;
  quantity: number;
  rate: number;
  status: WorkStatus;
}

export interface UserSettings {
  name: string;
  email: string;
  currency: CurrencyCode;
  monthlyGoal: number;
  weeklyHoursGoal: number;
  taxRatePercent?: number;
  theme: AppTheme;
  ai: AiSettings;
  customPlatforms?: string[];
}

export type RecurringFrequency = "weekly" | "biweekly" | "monthly";

export interface RecurringRule {
  id: string;
  kind: "entry" | "todo";
  title: string;
  frequency: RecurringFrequency;
  nextRunDate: string; // YYYY-MM-DD
  active: boolean;
  projectId?: string;
  hours?: number;
  quantity?: number;
  rate?: number;
  priority?: TodoPriority;
  createdAt: string;
  updatedAt: string;
}

export const EXPENSE_CATEGORIES = [
  "Software & AI",
  "Hardware",
  "Internet & Utilities",
  "Platform & Bank Fees",
  "Workspace",
  "Tax & Legal",
  "Other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface ExpenseItem {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  currency: CurrencyCode;
  date: string;
  projectId?: string;
  deductible: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppState {
  projects: Project[];
  entries: WorkEntry[];
  todos: TodoItem[];
  notes: NoteItem[];
  chatSessions: ChatSession[];
  recurringRules: RecurringRule[];
  expenses: ExpenseItem[];
  timer: ActiveTimer | null;
  timerUpdatedAt?: string | null;
  settings: UserSettings;
  setupCompleted: boolean;
}

export const PLATFORMS: string[] = [
  "Outlier",
  "DataAnnotation",
  "AppenExperts",
  "Scale AI",
  "Remotasks",
  "Alignerr",
  "Stellar AI",
  "Mercor",
  "TELUS Digital",
  "OneForma",
  "Welocalize",
  "Upwork",
  "Fiverr",
  "Toptal",
  "Freelancer",
  "Prolific",
  "UserTesting",
  "uTest",
  "Clickworker",
  "Direct Client",
];

export function mergeCustomPlatform(
  existing: string[] | undefined,
  platform: string
): string[] {
  const clean = platform.trim().slice(0, 60);
  const current = Array.isArray(existing) ? existing.filter(Boolean) : [];
  if (!clean) return current;
  const lower = clean.toLowerCase();
  if (PLATFORMS.some((p) => p.toLowerCase() === lower)) return current;
  if (current.some((p) => p.toLowerCase() === lower)) return current;
  return [...current, clean].slice(0, 50);
}

export function getAvailablePlatforms(
  projects: Project[],
  customPlatforms?: string[]
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const add = (value: string | undefined) => {
    if (!value) return;
    const clean = value.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };
  for (const p of PLATFORMS) add(p);
  if (Array.isArray(customPlatforms)) {
    for (const p of customPlatforms) add(p);
  }
  for (const prj of projects) add(prj.platform);
  return result;
}

export const SECTORS: Sector[] = [
  "AI Training",
  "Data Annotation",
  "Freelance",
  "Development",
  "Consulting",
  "Testing",
  "Design",
  "Content",
  "Other",
];

export const PROJECT_COLORS: Record<
  ProjectColor,
  { bg: string; hex: string; text: string; bar: string }
> = {
  lavender: { bg: "bg-[#B8B3F7]", hex: "#B8B3F7", text: "text-[#16161A]", bar: "#B8B3F7" },
  charcoal: { bg: "bg-[#222226]", hex: "#222226", text: "text-white", bar: "#222226" },
  lime: { bg: "bg-[#D4F35E]", hex: "#D4F35E", text: "text-[#16161A]", bar: "#D4F35E" },
  slate: { bg: "bg-[#52525B]", hex: "#52525B", text: "text-white", bar: "#52525B" },
  indigo: { bg: "bg-[#8E86F5]", hex: "#8E86F5", text: "text-white", bar: "#8E86F5" },
  emerald: { bg: "bg-[#A3E635]", hex: "#A3E635", text: "text-[#16161A]", bar: "#A3E635" },
};

export type AvatarColor = "obsidian" | "lime" | "lavender" | "blue" | "emerald" | "rose";

export type UserRole = "user" | "admin";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarColor: AvatarColor;
  avatarUrl?: string;
  hasPassword: boolean;
  googleLinked: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
  isLocalDevAdmin?: boolean;
}

export interface ActiveSessionInfo {
  id: string;
  platform: string;
  userAgent: string;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

export interface AuthProviders {
  googleEnabled: boolean;
  localAdminEnabled: boolean;
}

export type SyncStatus = "idle" | "syncing" | "synced" | "offline";

export const AVATAR_COLORS: Record<AvatarColor, { label: string; hex: string; ink: string }> = {
  obsidian: { label: "Obsidian", hex: "#18181B", ink: "#FFFFFF" },
  lime: { label: "Lime", hex: "#D4F35E", ink: "#18181B" },
  lavender: { label: "Lavender", hex: "#B8B3F7", ink: "#16161A" },
  blue: { label: "Blue", hex: "#2F6FED", ink: "#FFFFFF" },
  emerald: { label: "Emerald", hex: "#2E7D61", ink: "#FFFFFF" },
  rose: { label: "Rose", hex: "#E11D48", ink: "#FFFFFF" },
};
