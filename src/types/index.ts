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

export type PlatformColor = "lavender" | "charcoal" | "lime" | "slate" | "indigo" | "emerald";

export type PlatformStatus = "active" | "paused";

export interface Platform {
  id: string;
  name: string;
  sector: Sector;
  billingType: BillingType;
  defaultRate: number;
  feePercent: number;
  payoutCycle: PayoutCycle;
  color: PlatformColor;
  portalUrl?: string;
  status: PlatformStatus;
  createdAt: string;
}

export type WorkStatus = "active" | "review" | "pending_payout" | "paid";

export interface WorkEntry {
  id: string;
  platformId: string;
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
}

export interface ActiveTimer {
  platformId: string;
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
  | "platforms"
  | "tasks"
  | "payouts"
  | "timer"
  | "analytics"
  | "settings";

export type AppTheme = "obsidian" | "nordic";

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

export interface ExtractedImportItem {
  id: string;
  selected: boolean;
  platformName: string;
  platformId: string;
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
  theme: AppTheme;
  ai: AiSettings;
}

export interface AppState {
  platforms: Platform[];
  entries: WorkEntry[];
  timer: ActiveTimer | null;
  settings: UserSettings;
  setupCompleted: boolean;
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

export const PLATFORM_COLORS: Record<
  PlatformColor,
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

export type PasswordAlgo = "pbkdf2-sha256-v1" | "sha256-fallback-v1";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  passwordAlgo: PasswordAlgo;
  recoveryHash: string;
  recoverySalt: string;
  avatarColor: AvatarColor;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface AuthSession {
  accountId: string | null;
  isGuest: boolean;
  locked: boolean;
  remember: boolean;
  createdAt: string;
}

export interface AccountRegistry {
  version: 1;
  accounts: UserAccount[];
  legacyClaimedBy?: string;
}

export interface LegacyWorkspaceInfo {
  exists: boolean;
  claimed: boolean;
  platformCount: number;
  entryCount: number;
  name: string;
  email: string;
  setupCompleted: boolean;
}

export const AVATAR_COLORS: Record<AvatarColor, { label: string; hex: string; ink: string }> = {
  obsidian: { label: "Obsidian", hex: "#18181B", ink: "#FFFFFF" },
  lime: { label: "Lime", hex: "#D4F35E", ink: "#18181B" },
  lavender: { label: "Lavender", hex: "#B8B3F7", ink: "#16161A" },
  blue: { label: "Blue", hex: "#2F6FED", ink: "#FFFFFF" },
  emerald: { label: "Emerald", hex: "#2E7D61", ink: "#FFFFFF" },
  rose: { label: "Rose", hex: "#E11D48", ink: "#FFFFFF" },
};
