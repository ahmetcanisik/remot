import type {
  AccountRegistry,
  AppState,
  AppTheme,
  AuthSession,
  LegacyWorkspaceInfo,
  PasswordAlgo,
  UserAccount,
} from "../types";
import { createEmptyState } from "../data/seed";

export const LEGACY_STATE_KEY = "remot_state_v1";
export const SEEN_BADGES_LEGACY_KEY = "remot_seen_badges_v1";
export const ACCOUNTS_STORAGE_KEY = "remot_accounts_v1";
export const SESSION_LOCAL_KEY = "remot_session_v1";
export const SESSION_TEMP_KEY = "remot_session_temp_v1";
export const LAST_THEME_KEY = "remot_last_theme_v1";

const PBKDF2_ITERATIONS = 120_000;
const FALLBACK_ROUNDS = 10_000;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function getWorkspaceStorageKey(accountId: string | null): string {
  return accountId ? `${LEGACY_STATE_KEY}_acc_${accountId}` : LEGACY_STATE_KEY;
}

export function getSeenBadgesStorageKey(accountId: string | null): string {
  return accountId ? `${SEEN_BADGES_LEGACY_KEY}_acc_${accountId}` : SEEN_BADGES_LEGACY_KEY;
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

function getRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === "function") {
    c.getRandomValues(bytes);
    return bytes;
  }
  // Last-resort fallback for unusual non-browser runtimes
  for (let i = 0; i < length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

export function generateSalt(byteLength = 16): string {
  return bytesToHex(getRandomBytes(byteLength));
}

export function generateAccountId(): string {
  const rand = bytesToHex(getRandomBytes(4));
  return `acc-${Date.now().toString(36)}-${rand}`;
}

export function generateRecoveryCode(): string {
  const bytes = getRandomBytes(12);
  let chars = "";
  for (let i = 0; i < 12; i += 1) {
    chars += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `REMOT-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// Pure-TS SHA-256 fallback (FIPS 180-4) for origins without crypto.subtle
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Bytes(data: Uint8Array): Uint8Array {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return bytesToHex(sha256Bytes(bytes));
}

function hashFallbackIterative(secret: string, saltHex: string): string {
  const encoder = new TextEncoder();
  const secretBytes = encoder.encode(secret);
  const saltBytes = hexToBytes(saltHex);
  let state = new Uint8Array(saltBytes.length + secretBytes.length);
  state.set(saltBytes, 0);
  state.set(secretBytes, saltBytes.length);

  let digest = sha256Bytes(state);
  const roundBuf = new Uint8Array(32 + saltBytes.length + secretBytes.length);
  for (let i = 0; i < FALLBACK_ROUNDS; i += 1) {
    roundBuf.set(digest, 0);
    roundBuf.set(saltBytes, 32);
    roundBuf.set(secretBytes, 32 + saltBytes.length);
    digest = sha256Bytes(roundBuf);
  }
  return bytesToHex(digest);
}

function hasSubtleCrypto(): boolean {
  return (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.subtle !== "undefined" &&
    typeof globalThis.crypto.subtle.importKey === "function" &&
    typeof globalThis.crypto.subtle.deriveBits === "function"
  );
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashSecret(
  secret: string,
  saltHex: string,
  forcedAlgo?: PasswordAlgo
): Promise<{ hash: string; algo: PasswordAlgo }> {
  const usePbkdf2 = forcedAlgo !== "sha256-fallback-v1" && hasSubtleCrypto();
  if (usePbkdf2) {
    const encoder = new TextEncoder();
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "PBKDF2" },
      false,
      ["deriveBits"]
    );
    const saltBytes = hexToBytes(saltHex);
    const saltBuffer = saltBytes.buffer.slice(
      saltBytes.byteOffset,
      saltBytes.byteOffset + saltBytes.byteLength
    ) as ArrayBuffer;
    const derived = await globalThis.crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: saltBuffer,
        iterations: PBKDF2_ITERATIONS,
        hash: "SHA-256",
      },
      keyMaterial,
      256
    );
    return { hash: bytesToHex(new Uint8Array(derived)), algo: "pbkdf2-sha256-v1" };
  }

  return { hash: hashFallbackIterative(secret, saltHex), algo: "sha256-fallback-v1" };
}

export async function verifySecret(
  secret: string,
  expectedHash: string,
  saltHex: string,
  algo: PasswordAlgo
): Promise<boolean> {
  if (algo === "pbkdf2-sha256-v1" && !hasSubtleCrypto()) {
    return false;
  }
  const { hash } = await hashSecret(secret, saltHex, algo);
  return constantTimeEqual(hash, expectedHash);
}

export function loadAccountRegistry(): AccountRegistry {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return { version: 1, accounts: [] };
    const parsed = JSON.parse(raw) as Partial<AccountRegistry>;
    if (!parsed || !Array.isArray(parsed.accounts)) {
      return { version: 1, accounts: [] };
    }
    const accounts = parsed.accounts.filter(
      (a): a is UserAccount =>
        Boolean(a) &&
        typeof a.id === "string" &&
        typeof a.email === "string" &&
        typeof a.passwordHash === "string" &&
        typeof a.passwordSalt === "string"
    );
    return {
      version: 1,
      accounts,
      legacyClaimedBy: typeof parsed.legacyClaimedBy === "string" ? parsed.legacyClaimedBy : undefined,
    };
  } catch {
    return { version: 1, accounts: [] };
  }
}

export function saveAccountRegistry(registry: AccountRegistry): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(registry));
  } catch {
    // Ignore storage quota errors
  }
}

function parseSession(raw: string | null, registry: AccountRegistry): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.isGuest) {
      return {
        accountId: null,
        isGuest: true,
        locked: false,
        remember: true,
        createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : new Date().toISOString(),
      };
    }
    if (typeof parsed.accountId === "string") {
      const exists = registry.accounts.some((a) => a.id === parsed.accountId);
      if (!exists) return null;
      return {
        accountId: parsed.accountId,
        isGuest: false,
        locked: Boolean(parsed.locked),
        remember: Boolean(parsed.remember),
        createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function loadActiveSession(registry: AccountRegistry): AuthSession | null {
  try {
    const temp = parseSession(sessionStorage.getItem(SESSION_TEMP_KEY), registry);
    if (temp) return temp;
    return parseSession(localStorage.getItem(SESSION_LOCAL_KEY), registry);
  } catch {
    return null;
  }
}

export function saveActiveSession(session: AuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_LOCAL_KEY);
      sessionStorage.removeItem(SESSION_TEMP_KEY);
      return;
    }
    const serialized = JSON.stringify(session);
    if (session.remember || session.isGuest) {
      localStorage.setItem(SESSION_LOCAL_KEY, serialized);
      sessionStorage.removeItem(SESSION_TEMP_KEY);
    } else {
      sessionStorage.setItem(SESSION_TEMP_KEY, serialized);
      localStorage.removeItem(SESSION_LOCAL_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readWorkspaceRaw(key: string): Partial<AppState> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      parsed &&
      Array.isArray(parsed.platforms) &&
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

export function inspectLegacyWorkspace(registry: AccountRegistry): LegacyWorkspaceInfo {
  const parsed = readWorkspaceRaw(LEGACY_STATE_KEY);
  const claimed = Boolean(
    registry.legacyClaimedBy &&
      registry.accounts.some((a) => a.id === registry.legacyClaimedBy)
  );
  if (!parsed) {
    return {
      exists: false,
      claimed,
      platformCount: 0,
      entryCount: 0,
      name: "",
      email: "",
      setupCompleted: false,
    };
  }
  const platformCount = Array.isArray(parsed.platforms) ? parsed.platforms.length : 0;
  const entryCount = Array.isArray(parsed.entries) ? parsed.entries.length : 0;
  const setupCompleted = Boolean(parsed.setupCompleted);
  const exists = platformCount > 0 || entryCount > 0 || setupCompleted;
  return {
    exists,
    claimed,
    platformCount,
    entryCount,
    name: typeof parsed.settings?.name === "string" ? parsed.settings.name : "",
    email: typeof parsed.settings?.email === "string" ? parsed.settings.email : "",
    setupCompleted,
  };
}

export function copyWorkspaceState(
  fromKey: string,
  toKey: string,
  profileOverrides?: { name: string; email: string }
): boolean {
  const parsed = readWorkspaceRaw(fromKey);
  if (!parsed) return false;
  try {
    const base = createEmptyState();
    const next: AppState = {
      platforms: parsed.platforms ?? [],
      entries: parsed.entries ?? [],
      timer: parsed.timer ?? null,
      settings: {
        ...base.settings,
        ...(parsed.settings ?? {}),
        ...(profileOverrides ? { name: profileOverrides.name, email: profileOverrides.email } : {}),
      },
      setupCompleted: Boolean(parsed.setupCompleted),
    };
    localStorage.setItem(toKey, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function initializeAccountWorkspace(accountId: string, name: string, email: string): void {
  try {
    const key = getWorkspaceStorageKey(accountId);
    const state = createEmptyState();
    state.settings.name = name;
    state.settings.email = email;
    state.settings.theme = loadLastTheme();
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteAccountWorkspace(accountId: string): void {
  // Strictly removes only the isolated account keys — never LEGACY_STATE_KEY
  if (!accountId) return;
  try {
    localStorage.removeItem(getWorkspaceStorageKey(accountId));
    localStorage.removeItem(getSeenBadgesStorageKey(accountId));
  } catch {
    // Ignore storage errors
  }
}

export function getAccountWorkspaceStats(accountId: string): {
  platformCount: number;
  entryCount: number;
} {
  const parsed = readWorkspaceRaw(getWorkspaceStorageKey(accountId));
  if (!parsed) return { platformCount: 0, entryCount: 0 };
  return {
    platformCount: Array.isArray(parsed.platforms) ? parsed.platforms.length : 0,
    entryCount: Array.isArray(parsed.entries) ? parsed.entries.length : 0,
  };
}

export function loadLastTheme(): AppTheme {
  try {
    const stored = localStorage.getItem(LAST_THEME_KEY);
    if (stored === "nordic" || stored === "obsidian") return stored;
    const legacy = readWorkspaceRaw(LEGACY_STATE_KEY);
    if (legacy?.settings?.theme === "nordic") return "nordic";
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
