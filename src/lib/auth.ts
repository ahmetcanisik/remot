import type { AppState, AppTheme, ChatSession, UserAccount } from "../types";

export const LEGACY_STATE_KEY = "remot_state_v1";
export const SEEN_BADGES_LEGACY_KEY = "remot_seen_badges_v1";
export const LOCAL_AI_KEY_PREFIX = "remot_ai_key_v1_";
export const CHAT_HISTORY_PREFIX = "remot_chats_v1_acc_";
export const LAST_THEME_KEY = "remot_last_theme_v1";
export const LOCK_KEY_PREFIX = "remot_locked_v1_";
export const LOCAL_DEV_SESSION_KEY = "remot_local_dev_admin_session";

export function getChatHistoryStorageKey(accountId: string): string {
  return `${CHAT_HISTORY_PREFIX}${accountId}`;
}

export function loadChatSessions(accountId: string): ChatSession[] {
  if (!accountId) return [];
  try {
    const raw = localStorage.getItem(getChatHistoryStorageKey(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatSession =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as ChatSession).id === "string" &&
        typeof (item as ChatSession).title === "string" &&
        Array.isArray((item as ChatSession).messages)
    );
  } catch {
    return [];
  }
}

export function saveChatSessions(accountId: string, sessions: ChatSession[]): void {
  if (!accountId) return;
  try {
    localStorage.setItem(getChatHistoryStorageKey(accountId), JSON.stringify(sessions));
  } catch {
    // ignore storage quota errors
  }
}

export function getWorkspaceStorageKey(accountId: string): string {
  return `${LEGACY_STATE_KEY}_acc_${accountId}`;
}

export function getSeenBadgesStorageKey(accountId: string): string {
  return `${SEEN_BADGES_LEGACY_KEY}_acc_${accountId}`;
}

export function getLocalAiKeyStorageKey(accountId: string): string {
  return `${LOCAL_AI_KEY_PREFIX}${accountId}`;
}

export function loadLocalAiKey(accountId: string): string {
  try {
    return localStorage.getItem(getLocalAiKeyStorageKey(accountId)) ?? "";
  } catch {
    return "";
  }
}

export function saveLocalAiKey(accountId: string, apiKey: string): void {
  try {
    const key = getLocalAiKeyStorageKey(accountId);
    if (apiKey) localStorage.setItem(key, apiKey);
    else localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function getLockStorageKey(accountId: string): string {
  return `${LOCK_KEY_PREFIX}${accountId}`;
}

export function loadLockState(accountId: string): boolean {
  try {
    return localStorage.getItem(getLockStorageKey(accountId)) === "1";
  } catch {
    return false;
  }
}

export function saveLockState(accountId: string, locked: boolean): void {
  try {
    const key = getLockStorageKey(accountId);
    if (locked) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized);
}

export function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return initials || "RM";
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Weak" | "Fair" | "Good" | "Strong";
  valid: boolean;
  reason?: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: "Weak", valid: false, reason: "Password is required." };
  }
  if (password.length < 8) {
    return {
      score: password.length >= 5 ? 1 : 0,
      label: "Weak",
      valid: false,
      reason: "Minimum 8 characters required.",
    };
  }

  let points = 1;
  if (password.length >= 12) points += 1;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const classes = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (classes >= 2) points += 1;
  if (classes >= 3) points += 1;
  if (classes === 4 && password.length >= 10) points += 1;

  const score = Math.min(4, Math.max(1, points)) as 1 | 2 | 3 | 4;
  const labels: Record<1 | 2 | 3 | 4, PasswordStrength["label"]> = {
    1: "Weak",
    2: "Fair",
    3: "Good",
    4: "Strong",
  };
  return { score, label: labels[score], valid: true };
}

export function deleteAccountWorkspace(accountId: string): void {
  // Strictly removes only isolated account keys — never LEGACY_STATE_KEY
  if (!accountId) return;
  try {
    localStorage.removeItem(getWorkspaceStorageKey(accountId));
    localStorage.removeItem(getSeenBadgesStorageKey(accountId));
    localStorage.removeItem(getLocalAiKeyStorageKey(accountId));
    localStorage.removeItem(getChatHistoryStorageKey(accountId));
    localStorage.removeItem(getLockStorageKey(accountId));
  } catch {
    // ignore storage errors
  }
}

export function isLocalDevEnvironment(): boolean {
  if (!import.meta.env.DEV) return false;
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1";
}

// Local-development-only admin credentials (100% tree-shaken in production builds)
export function getLocalDevAdminCredentials(): { email: string; password: string } | null {
  if (!import.meta.env.DEV) return null;
  if (!isLocalDevEnvironment()) return null;
  return {
    email: "admin@remot.local",
    password: "Admin1234!",
  };
}

export function createLocalDevAdminFallbackUser(): UserAccount | null {
  if (!import.meta.env.DEV) return null;
  if (!isLocalDevEnvironment()) return null;
  const now = new Date().toISOString();
  return {
    id: "usr-local-admin",
    name: "Local Admin",
    email: "admin@remot.local",
    role: "admin",
    avatarColor: "lime",
    hasPassword: true,
    googleLinked: false,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
    isLocalDevAdmin: true,
  };
}

function readWorkspaceRaw(key: string): Partial<AppState> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState> & { platforms?: unknown };
    if (
      parsed &&
      (Array.isArray(parsed.projects) || Array.isArray(parsed.platforms)) &&
      Array.isArray(parsed.entries) &&
      parsed.settings
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function loadLastTheme(): AppTheme {
  try {
    const stored = localStorage.getItem(LAST_THEME_KEY);
    if (stored === "nordic" || stored === "obsidian" || stored === "dark") return stored;
    const legacy = readWorkspaceRaw(LEGACY_STATE_KEY);
    const legacyTheme = legacy?.settings?.theme;
    if (legacyTheme === "nordic" || legacyTheme === "dark") return legacyTheme;
  } catch {
    // ignore
  }
  return "obsidian";
}

export function saveLastTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(LAST_THEME_KEY, theme);
  } catch {
    // ignore
  }
}
