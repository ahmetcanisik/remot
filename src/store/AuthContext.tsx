import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  AccountRegistry,
  AuthSession,
  AvatarColor,
  LegacyWorkspaceInfo,
  UserAccount,
} from "../types";
import {
  ACCOUNTS_STORAGE_KEY,
  LEGACY_STATE_KEY,
  SESSION_LOCAL_KEY,
  copyWorkspaceState,
  deleteAccountWorkspace,
  evaluatePasswordStrength,
  generateAccountId,
  generateRecoveryCode,
  generateSalt,
  getWorkspaceStorageKey,
  hashSecret,
  initializeAccountWorkspace,
  inspectLegacyWorkspace,
  loadAccountRegistry,
  loadActiveSession,
  normalizeEmail,
  normalizeRecoveryCode,
  saveAccountRegistry,
  saveActiveSession,
  validateEmail,
  verifySecret,
} from "../lib/auth";

export interface AuthResult {
  ok: boolean;
  error?: string;
}

export interface RecoveryResetResult extends AuthResult {
  newRecoveryCode?: string;
}

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  avatarColor?: AvatarColor;
  remember?: boolean;
  claimLegacyData?: boolean;
  upgradeFromGuest?: boolean;
}

export interface SignInInput {
  email: string;
  password: string;
  remember?: boolean;
}

export interface ResetPasswordInput {
  email: string;
  recoveryCode: string;
  newPassword: string;
}

export interface UpdateProfileInput {
  name?: string;
  email?: string;
  avatarColor?: AvatarColor;
}

interface AuthContextValue {
  accounts: UserAccount[];
  session: AuthSession | null;
  currentUser: UserAccount | null;
  isGuest: boolean;
  isLocked: boolean;
  isAuthenticated: boolean;
  legacyInfo: LegacyWorkspaceInfo;
  pendingRecoveryCode: string | null;
  prefillEmail: string;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  signIn: (input: SignInInput) => Promise<AuthResult>;
  continueAsGuest: () => void;
  signOut: (nextPrefillEmail?: string) => void;
  lockWorkspace: () => void;
  unlockWorkspace: (password: string) => Promise<AuthResult>;
  resetPasswordWithRecovery: (input: ResetPasswordInput) => Promise<RecoveryResetResult>;
  updateProfile: (input: UpdateProfileInput) => AuthResult;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
  regenerateRecoveryCode: (currentPassword: string) => Promise<RecoveryResetResult>;
  deleteAccount: (currentPassword: string) => Promise<AuthResult>;
  dismissRecoveryCode: () => void;
  clearPrefillEmail: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [registry, setRegistry] = useState<AccountRegistry>(() => loadAccountRegistry());
  const [session, setSession] = useState<AuthSession | null>(() => {
    const initialRegistry = loadAccountRegistry();
    return loadActiveSession(initialRegistry);
  });
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [prefillEmail, setPrefillEmail] = useState<string>("");

  const persistRegistry = useCallback((next: AccountRegistry) => {
    setRegistry(next);
    saveAccountRegistry(next);
  }, []);

  const persistSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    saveActiveSession(next);
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACCOUNTS_STORAGE_KEY) {
        const nextRegistry = loadAccountRegistry();
        setRegistry(nextRegistry);
        setSession((prev) => {
          if (!prev || prev.isGuest || !prev.accountId) return prev;
          return nextRegistry.accounts.some((a) => a.id === prev.accountId) ? prev : null;
        });
      } else if (event.key === SESSION_LOCAL_KEY) {
        const nextRegistry = loadAccountRegistry();
        setSession(loadActiveSession(nextRegistry));
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const accounts = useMemo(
    () =>
      [...registry.accounts].sort((a, b) =>
        b.lastLoginAt.localeCompare(a.lastLoginAt)
      ),
    [registry.accounts]
  );

  const currentUser = useMemo(() => {
    if (!session || session.isGuest || !session.accountId) return null;
    return registry.accounts.find((a) => a.id === session.accountId) ?? null;
  }, [registry.accounts, session]);

  const isGuest = Boolean(session?.isGuest);
  const isLocked = Boolean(session && !session.isGuest && session.locked && currentUser);
  const isAuthenticated = Boolean(currentUser);

  const legacyInfo = useMemo(() => inspectLegacyWorkspace(registry), [registry]);

  const signUp = useCallback(
    async (input: SignUpInput): Promise<AuthResult> => {
      const cleanName = input.name.trim();
      const cleanEmail = normalizeEmail(input.email);
      if (cleanName.length < 2) {
        return { ok: false, error: "Name must be at least 2 characters." };
      }
      if (!validateEmail(cleanEmail)) {
        return { ok: false, error: "Enter a valid email address." };
      }
      if (registry.accounts.some((a) => normalizeEmail(a.email) === cleanEmail)) {
        return { ok: false, error: "An account with this email already exists." };
      }
      const strength = evaluatePasswordStrength(input.password);
      if (!strength.valid) {
        return { ok: false, error: strength.reason ?? "Choose a stronger password." };
      }

      const passwordSalt = generateSalt();
      const recoverySalt = generateSalt();
      const recoveryCode = generateRecoveryCode();
      const [{ hash: passwordHash, algo: passwordAlgo }, { hash: recoveryHash }] =
        await Promise.all([
          hashSecret(input.password, passwordSalt),
          hashSecret(normalizeRecoveryCode(recoveryCode), recoverySalt),
        ]);

      const now = new Date().toISOString();
      const account: UserAccount = {
        id: generateAccountId(),
        name: cleanName,
        email: cleanEmail,
        passwordHash,
        passwordSalt,
        passwordAlgo,
        recoveryHash,
        recoverySalt,
        avatarColor: input.avatarColor ?? "obsidian",
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      };

      const shouldCopyLegacy = Boolean(input.claimLegacyData || input.upgradeFromGuest);
      const copied = shouldCopyLegacy
        ? copyWorkspaceState(LEGACY_STATE_KEY, getWorkspaceStorageKey(account.id), {
            name: cleanName,
            email: cleanEmail,
          })
        : false;

      if (!copied) {
        initializeAccountWorkspace(account.id, cleanName, cleanEmail);
      }

      const nextRegistry: AccountRegistry = {
        version: 1,
        accounts: [...registry.accounts, account],
        legacyClaimedBy:
          copied && !registry.legacyClaimedBy ? account.id : registry.legacyClaimedBy,
      };

      persistRegistry(nextRegistry);
      persistSession({
        accountId: account.id,
        isGuest: false,
        locked: false,
        remember: input.remember ?? true,
        createdAt: now,
      });
      setPendingRecoveryCode(recoveryCode);
      setPrefillEmail("");
      return { ok: true };
    },
    [persistRegistry, persistSession, registry]
  );

  const signIn = useCallback(
    async (input: SignInInput): Promise<AuthResult> => {
      const cleanEmail = normalizeEmail(input.email);
      if (!cleanEmail || !input.password) {
        return { ok: false, error: "Enter your email and password." };
      }
      const account = registry.accounts.find((a) => normalizeEmail(a.email) === cleanEmail);
      if (!account) {
        return { ok: false, error: "Invalid email or password." };
      }
      const valid = await verifySecret(
        input.password,
        account.passwordHash,
        account.passwordSalt,
        account.passwordAlgo
      );
      if (!valid) {
        return { ok: false, error: "Invalid email or password." };
      }

      const now = new Date().toISOString();
      const nextRegistry: AccountRegistry = {
        ...registry,
        accounts: registry.accounts.map((a) =>
          a.id === account.id ? { ...a, lastLoginAt: now, updatedAt: now } : a
        ),
      };
      persistRegistry(nextRegistry);
      persistSession({
        accountId: account.id,
        isGuest: false,
        locked: false,
        remember: input.remember ?? true,
        createdAt: now,
      });
      setPendingRecoveryCode(null);
      setPrefillEmail("");
      return { ok: true };
    },
    [persistRegistry, persistSession, registry]
  );

  const continueAsGuest = useCallback(() => {
    persistSession({
      accountId: null,
      isGuest: true,
      locked: false,
      remember: true,
      createdAt: new Date().toISOString(),
    });
    setPendingRecoveryCode(null);
    setPrefillEmail("");
  }, [persistSession]);

  const signOut = useCallback(
    (nextPrefillEmail?: string) => {
      persistSession(null);
      setPendingRecoveryCode(null);
      setPrefillEmail(nextPrefillEmail ? normalizeEmail(nextPrefillEmail) : "");
    },
    [persistSession]
  );

  const lockWorkspace = useCallback(() => {
    if (!session || session.isGuest || !currentUser) return;
    persistSession({ ...session, locked: true });
  }, [currentUser, persistSession, session]);

  const unlockWorkspace = useCallback(
    async (password: string): Promise<AuthResult> => {
      if (!currentUser || !session) {
        return { ok: false, error: "No active account." };
      }
      if (!password) {
        return { ok: false, error: "Enter your password." };
      }
      const valid = await verifySecret(
        password,
        currentUser.passwordHash,
        currentUser.passwordSalt,
        currentUser.passwordAlgo
      );
      if (!valid) {
        return { ok: false, error: "Incorrect password." };
      }
      persistSession({ ...session, locked: false });
      return { ok: true };
    },
    [currentUser, persistSession, session]
  );

  const resetPasswordWithRecovery = useCallback(
    async (input: ResetPasswordInput): Promise<RecoveryResetResult> => {
      const cleanEmail = normalizeEmail(input.email);
      const cleanCode = normalizeRecoveryCode(input.recoveryCode);
      if (!validateEmail(cleanEmail)) {
        return { ok: false, error: "Enter a valid email address." };
      }
      if (cleanCode.length < 12) {
        return { ok: false, error: "Enter your full recovery code." };
      }
      const strength = evaluatePasswordStrength(input.newPassword);
      if (!strength.valid) {
        return { ok: false, error: strength.reason ?? "Choose a stronger password." };
      }

      const account = registry.accounts.find((a) => normalizeEmail(a.email) === cleanEmail);
      if (!account) {
        return { ok: false, error: "Invalid email or recovery code." };
      }
      const validCode = await verifySecret(
        cleanCode,
        account.recoveryHash,
        account.recoverySalt,
        account.passwordAlgo
      );
      if (!validCode) {
        return { ok: false, error: "Invalid email or recovery code." };
      }

      const newPasswordSalt = generateSalt();
      const newRecoverySalt = generateSalt();
      const newRecoveryCode = generateRecoveryCode();
      const [{ hash: newPasswordHash, algo: newAlgo }, { hash: newRecoveryHash }] =
        await Promise.all([
          hashSecret(input.newPassword, newPasswordSalt),
          hashSecret(normalizeRecoveryCode(newRecoveryCode), newRecoverySalt),
        ]);

      const now = new Date().toISOString();
      const nextRegistry: AccountRegistry = {
        ...registry,
        accounts: registry.accounts.map((a) =>
          a.id === account.id
            ? {
                ...a,
                passwordHash: newPasswordHash,
                passwordSalt: newPasswordSalt,
                passwordAlgo: newAlgo,
                recoveryHash: newRecoveryHash,
                recoverySalt: newRecoverySalt,
                updatedAt: now,
              }
            : a
        ),
      };
      persistRegistry(nextRegistry);
      setPrefillEmail(cleanEmail);
      return { ok: true, newRecoveryCode };
    },
    [persistRegistry, registry]
  );

  const updateProfile = useCallback(
    (input: UpdateProfileInput): AuthResult => {
      if (!currentUser) {
        return { ok: false, error: "Sign in to edit account profile." };
      }
      const nextName = input.name !== undefined ? input.name.trim() : currentUser.name;
      const nextEmail =
        input.email !== undefined ? normalizeEmail(input.email) : currentUser.email;
      const nextColor = input.avatarColor ?? currentUser.avatarColor;

      if (nextName.length < 2) {
        return { ok: false, error: "Name must be at least 2 characters." };
      }
      if (!validateEmail(nextEmail)) {
        return { ok: false, error: "Enter a valid email address." };
      }
      const duplicate = registry.accounts.some(
        (a) => a.id !== currentUser.id && normalizeEmail(a.email) === nextEmail
      );
      if (duplicate) {
        return { ok: false, error: "This email is already used by another account." };
      }

      const now = new Date().toISOString();
      const nextRegistry: AccountRegistry = {
        ...registry,
        accounts: registry.accounts.map((a) =>
          a.id === currentUser.id
            ? {
                ...a,
                name: nextName,
                email: nextEmail,
                avatarColor: nextColor,
                updatedAt: now,
              }
            : a
        ),
      };
      persistRegistry(nextRegistry);
      return { ok: true };
    },
    [currentUser, persistRegistry, registry]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthResult> => {
      if (!currentUser) {
        return { ok: false, error: "No active account." };
      }
      if (!currentPassword) {
        return { ok: false, error: "Enter your current password." };
      }
      const valid = await verifySecret(
        currentPassword,
        currentUser.passwordHash,
        currentUser.passwordSalt,
        currentUser.passwordAlgo
      );
      if (!valid) {
        return { ok: false, error: "Current password is incorrect." };
      }
      const strength = evaluatePasswordStrength(newPassword);
      if (!strength.valid) {
        return { ok: false, error: strength.reason ?? "Choose a stronger password." };
      }

      const newSalt = generateSalt();
      const { hash: newHash, algo: newAlgo } = await hashSecret(newPassword, newSalt);
      const now = new Date().toISOString();
      const nextRegistry: AccountRegistry = {
        ...registry,
        accounts: registry.accounts.map((a) =>
          a.id === currentUser.id
            ? {
                ...a,
                passwordHash: newHash,
                passwordSalt: newSalt,
                passwordAlgo: newAlgo,
                updatedAt: now,
              }
            : a
        ),
      };
      persistRegistry(nextRegistry);
      return { ok: true };
    },
    [currentUser, persistRegistry, registry]
  );

  const regenerateRecoveryCode = useCallback(
    async (currentPassword: string): Promise<RecoveryResetResult> => {
      if (!currentUser) {
        return { ok: false, error: "No active account." };
      }
      if (!currentPassword) {
        return { ok: false, error: "Enter your current password." };
      }
      const valid = await verifySecret(
        currentPassword,
        currentUser.passwordHash,
        currentUser.passwordSalt,
        currentUser.passwordAlgo
      );
      if (!valid) {
        return { ok: false, error: "Current password is incorrect." };
      }

      const newRecoverySalt = generateSalt();
      const newRecoveryCode = generateRecoveryCode();
      const { hash: newRecoveryHash } = await hashSecret(
        normalizeRecoveryCode(newRecoveryCode),
        newRecoverySalt,
        currentUser.passwordAlgo
      );

      const now = new Date().toISOString();
      const nextRegistry: AccountRegistry = {
        ...registry,
        accounts: registry.accounts.map((a) =>
          a.id === currentUser.id
            ? {
                ...a,
                recoveryHash: newRecoveryHash,
                recoverySalt: newRecoverySalt,
                updatedAt: now,
              }
            : a
        ),
      };
      persistRegistry(nextRegistry);
      return { ok: true, newRecoveryCode };
    },
    [currentUser, persistRegistry, registry]
  );

  const deleteAccount = useCallback(
    async (currentPassword: string): Promise<AuthResult> => {
      if (!currentUser) {
        return { ok: false, error: "No active account." };
      }
      if (!currentPassword) {
        return { ok: false, error: "Enter your password to confirm deletion." };
      }
      const valid = await verifySecret(
        currentPassword,
        currentUser.passwordHash,
        currentUser.passwordSalt,
        currentUser.passwordAlgo
      );
      if (!valid) {
        return { ok: false, error: "Incorrect password." };
      }

      deleteAccountWorkspace(currentUser.id);
      const nextRegistry: AccountRegistry = {
        version: 1,
        accounts: registry.accounts.filter((a) => a.id !== currentUser.id),
        legacyClaimedBy:
          registry.legacyClaimedBy === currentUser.id ? undefined : registry.legacyClaimedBy,
      };
      persistRegistry(nextRegistry);
      persistSession(null);
      setPendingRecoveryCode(null);
      setPrefillEmail("");
      return { ok: true };
    },
    [currentUser, persistRegistry, persistSession, registry]
  );

  const dismissRecoveryCode = useCallback(() => setPendingRecoveryCode(null), []);
  const clearPrefillEmail = useCallback(() => setPrefillEmail(""), []);

  const value: AuthContextValue = {
    accounts,
    session,
    currentUser,
    isGuest,
    isLocked,
    isAuthenticated,
    legacyInfo,
    pendingRecoveryCode,
    prefillEmail,
    signUp,
    signIn,
    continueAsGuest,
    signOut,
    lockWorkspace,
    unlockWorkspace,
    resetPasswordWithRecovery,
    updateProfile,
    changePassword,
    regenerateRecoveryCode,
    deleteAccount,
    dismissRecoveryCode,
    clearPrefillEmail,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
