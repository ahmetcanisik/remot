export const VALID_AVATAR_COLORS = new Set([
  "obsidian",
  "lime",
  "lavender",
  "blue",
  "emerald",
  "rose",
]);

export const VALID_CURRENCIES = new Set(["USD", "EUR", "GBP", "TRY"]);
export const VALID_THEMES = new Set(["obsidian", "nordic", "nordic-dark", "dark"]);
export const VALID_BILLING_TYPES = new Set(["hourly", "task", "project"]);
export const VALID_PAYOUT_CYCLES = new Set(["weekly", "biweekly", "monthly", "per_task", "manual"]);
export const VALID_PROJECT_COLORS = new Set([
  "lavender",
  "charcoal",
  "lime",
  "slate",
  "indigo",
  "emerald",
]);
export const VALID_PROJECT_STATUS = new Set(["active", "paused"]);
export const VALID_WORK_STATUS = new Set(["active", "review", "pending_payout", "paid"]);
export const VALID_AI_PROVIDERS = new Set([
  "openai",
  "anthropic",
  "gemini",
  "openrouter",
  "ollama",
  "custom",
]);

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function normalizeName(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 80) : "";
}

export function isValidPassword(password: unknown): password is string {
  return typeof password === "string" && password.length >= 8 && password.length <= 128;
}

export function sanitizeAvatarColor(value: unknown): string {
  return typeof value === "string" && VALID_AVATAR_COLORS.has(value) ? value : "obsidian";
}

export function toFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function toSafeString(value: unknown, maxLen = 200, fallback = ""): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : fallback;
}
