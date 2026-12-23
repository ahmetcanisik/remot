import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type {
  ActiveSessionInfo,
  AuthProviders,
  AvatarColor,
  UserAccount,
} from "../types";
import { api, ApiError, getApiBaseUrl, refreshAuthSession } from "../lib/api";
import { isTauri, openExternalUrl } from "../lib/updater";
import {
  LOCAL_DEV_SESSION_KEY,
  createLocalDevAdminFallbackUser,
  deleteAccountWorkspace,
  evaluatePasswordStrength,
  getLocalDevAdminCredentials,
  isLocalDevEnvironment,
  loadLockState,
  normalizeEmail,
  saveLockState,
  validateEmail,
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
  bootstrapping: boolean;
  currentUser: UserAccount | null;
  isLocked: boolean;
  isAuthenticated: boolean;
  providers: AuthProviders;
  googlePending: boolean;
  pendingRecoveryCode: string | null;
  prefillEmail: string;
  authError: string | null;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  signIn: (input: SignInInput) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  cancelGoogleSignIn: () => void;
  signInAsLocalAdmin: () => Promise<AuthResult>;
  signOut: (nextPrefillEmail?: string) => Promise<void>;
  lockWorkspace: () => void;
  unlockWorkspace: (password: string) => Promise<AuthResult>;
  resetPasswordWithRecovery: (input: ResetPasswordInput) => Promise<RecoveryResetResult>;
  updateProfile: (input: UpdateProfileInput) => Promise<AuthResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
  regenerateRecoveryCode: (currentPassword: string) => Promise<RecoveryResetResult>;
  listSessions: () => Promise<ActiveSessionInfo[]>;
  revokeSession: (sessionId: string) => Promise<AuthResult>;
  revokeOtherSessions: () => Promise<AuthResult>;
  deleteAccount: (input: { password?: string; confirmation?: string }) => Promise<AuthResult>;
  dismissRecoveryCode: () => void;
  clearPrefillEmail: () => void;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [bootstrapping, setBootstrapping] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [providers, setProviders] = useState<AuthProviders>({
    googleEnabled: false,
    localAdminEnabled: false,
  });
  const [googlePending, setGooglePending] = useState(false);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [prefillEmail, setPrefillEmail] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const googlePollTimerRef = useRef<number | null>(null);

  const stopGooglePoll = useCallback(() => {
    if (googlePollTimerRef.current !== null) {
      window.clearInterval(googlePollTimerRef.current);
      googlePollTimerRef.current = null;
    }
    setGooglePending(false);
  }, []);

  useEffect(() => {
    return () => stopGooglePoll();
  }, [stopGooglePoll]);

  // Bootstrap session + handle Web Google OAuth callback + fetch providers
  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      try {
        const providerInfo = await api.getProviders().catch(() => ({
          googleEnabled: false,
          localAdminEnabled: false,
        }));
        if (active) setProviders(providerInfo);

        // Handle Web Google OAuth single-use handoff code in URL
        const params = new URLSearchParams(window.location.search);
        const oauthCode = params.get("oauth_code");
        if (oauthCode) {
          params.delete("oauth_code");
          const cleanSearch = params.toString();
          const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${window.location.hash}`;
          window.history.replaceState({}, "", cleanUrl);
          try {
            const auth = await api.exchangeGoogleCode(oauthCode);
            if (!active) return;
            setCurrentUser(auth.user);
            setIsLocked(false);
            saveLockState(auth.user.id, false);
            return;
          } catch (err) {
            if (active) {
              setAuthError(err instanceof Error ? err.message : "Google Sign-In failed.");
            }
          }
        }

        // Check local-dev offline admin session if running locally in DEV
        if (import.meta.env.DEV && isLocalDevEnvironment()) {
          if (localStorage.getItem(LOCAL_DEV_SESSION_KEY) === "1") {
            const localAdmin = createLocalDevAdminFallbackUser();
            if (localAdmin && active) {
              setCurrentUser(localAdmin);
              setIsLocked(loadLockState(localAdmin.id));
              return;
            }
          }
        }

        // Try refreshing cloud session (HttpOnly cookie on Web, stored RT on Tauri)
        const refreshed = await refreshAuthSession();
        if (refreshed && active) {
          setCurrentUser(refreshed.user);
          setIsLocked(loadLockState(refreshed.user.id));
        }
      } finally {
        if (active) setBootstrapping(false);
      }
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const signUp = useCallback(async (input: SignUpInput): Promise<AuthResult> => {
    const cleanName = input.name.trim();
    const cleanEmail = normalizeEmail(input.email);
    if (cleanName.length < 2) {
      return { ok: false, error: "Name must be at least 2 characters." };
    }
    if (!validateEmail(cleanEmail)) {
      return { ok: false, error: "Enter a valid email address." };
    }
    const strength = evaluatePasswordStrength(input.password);
    if (!strength.valid) {
      return { ok: false, error: strength.reason ?? "Choose a stronger password." };
    }

    try {
      const data = await api.register({
        name: cleanName,
        email: cleanEmail,
        password: input.password,
        avatarColor: input.avatarColor ?? "obsidian",
        remember: input.remember ?? true,
      });
      setCurrentUser(data.user);
      setIsLocked(false);
      saveLockState(data.user.id, false);
      setPendingRecoveryCode(data.recoveryCode ?? null);
      setPrefillEmail("");
      setAuthError(null);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : "Could not reach server.",
      };
    }
  }, []);

  const signIn = useCallback(async (input: SignInInput): Promise<AuthResult> => {
    const cleanEmail = normalizeEmail(input.email);
    if (!cleanEmail || !input.password) {
      return { ok: false, error: "Enter your email and password." };
    }

    try {
      const data = await api.login({
        email: cleanEmail,
        password: input.password,
        remember: input.remember ?? true,
      });
      if (import.meta.env.DEV) {
        localStorage.removeItem(LOCAL_DEV_SESSION_KEY);
      }
      setCurrentUser(data.user);
      setIsLocked(false);
      saveLockState(data.user.id, false);
      setPendingRecoveryCode(null);
      setPrefillEmail("");
      setAuthError(null);
      return { ok: true };
    } catch (err) {
      // Strictly local-dev fallback if local API server isn't running
      if (import.meta.env.DEV && isLocalDevEnvironment()) {
        const devCreds = getLocalDevAdminCredentials();
        if (
          devCreds &&
          cleanEmail === devCreds.email &&
          input.password === devCreds.password &&
          !(err instanceof ApiError && (err.status === 401 || err.status === 423))
        ) {
          const localAdmin = createLocalDevAdminFallbackUser();
          if (localAdmin) {
            localStorage.setItem(LOCAL_DEV_SESSION_KEY, "1");
            setCurrentUser(localAdmin);
            setIsLocked(false);
            saveLockState(localAdmin.id, false);
            setPendingRecoveryCode(null);
            setAuthError(null);
            return { ok: true };
          }
        }
      }
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : "Could not reach server.",
      };
    }
  }, []);

  const signInAsLocalAdmin = useCallback(async (): Promise<AuthResult> => {
    if (!import.meta.env.DEV || !isLocalDevEnvironment()) {
      return { ok: false, error: "Unavailable outside local development." };
    }
    const creds = getLocalDevAdminCredentials();
    if (!creds) return { ok: false, error: "Unavailable outside local development." };
    return signIn({ email: creds.email, password: creds.password, remember: true });
  }, [signIn]);

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    setAuthError(null);
    if (!isTauri()) {
      const base = getApiBaseUrl();
      const origin = encodeURIComponent(window.location.origin);
      window.location.assign(`${base}/api/v1/auth/google/start?origin=${origin}`);
      return { ok: true };
    }

    stopGooglePoll();
    try {
      const { authUrl, pollToken } = await api.initGoogleOAuth();
      setGooglePending(true);
      await openExternalUrl(authUrl);

      let attempts = 0;
      googlePollTimerRef.current = window.setInterval(() => {
        attempts += 1;
        if (attempts > 100) {
          stopGooglePoll();
          setAuthError("Google Sign-In timed out.");
          return;
        }
        void api
          .pollGoogleOAuth(pollToken)
          .then(async (poll) => {
            if (poll.status === "expired") {
              stopGooglePoll();
              setAuthError("Google Sign-In session expired.");
              return;
            }
            if (poll.status === "ready" && poll.handoffCode) {
              stopGooglePoll();
              const data = await api.exchangeGoogleCode(poll.handoffCode);
              setCurrentUser(data.user);
              setIsLocked(false);
              saveLockState(data.user.id, false);
              setAuthError(null);
            }
          })
          .catch(() => {
            // Keep polling on transient network blip
          });
      }, 1800);

      return { ok: true };
    } catch (err) {
      stopGooglePoll();
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : "Google Sign-In unavailable.",
      };
    }
  }, [stopGooglePoll]);

  const signOut = useCallback(
    async (nextPrefillEmail?: string) => {
      stopGooglePoll();
      if (currentUser?.id) {
        saveLockState(currentUser.id, false);
      }
      if (import.meta.env.DEV) {
        localStorage.removeItem(LOCAL_DEV_SESSION_KEY);
      }
      if (!currentUser?.isLocalDevAdmin) {
        await api.logout();
      }
      setCurrentUser(null);
      setIsLocked(false);
      setPendingRecoveryCode(null);
      setPrefillEmail(nextPrefillEmail ? normalizeEmail(nextPrefillEmail) : "");
    },
    [currentUser?.id, currentUser?.isLocalDevAdmin, stopGooglePoll]
  );

  const lockWorkspace = useCallback(() => {
    if (!currentUser) return;
    setIsLocked(true);
    saveLockState(currentUser.id, true);
  }, [currentUser]);

  const unlockWorkspace = useCallback(
    async (password: string): Promise<AuthResult> => {
      if (!currentUser) return { ok: false, error: "No active account." };
      if (!password) return { ok: false, error: "Enter your password." };

      if (import.meta.env.DEV && currentUser.isLocalDevAdmin) {
        const creds = getLocalDevAdminCredentials();
        if (creds && password === creds.password) {
          setIsLocked(false);
          saveLockState(currentUser.id, false);
          return { ok: true };
        }
        return { ok: false, error: "Incorrect password." };
      }

      try {
        await api.verifyPassword(password);
        setIsLocked(false);
        saveLockState(currentUser.id, false);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : "Could not verify password.",
        };
      }
    },
    [currentUser]
  );

  const resetPasswordWithRecovery = useCallback(
    async (input: ResetPasswordInput): Promise<RecoveryResetResult> => {
      const cleanEmail = normalizeEmail(input.email);
      if (!validateEmail(cleanEmail)) {
        return { ok: false, error: "Enter a valid email address." };
      }
      const strength = evaluatePasswordStrength(input.newPassword);
      if (!strength.valid) {
        return { ok: false, error: strength.reason ?? "Choose a stronger password." };
      }
      try {
        const res = await api.recoverPassword({
          email: cleanEmail,
          recoveryCode: input.recoveryCode,
          newPassword: input.newPassword,
        });
        setPrefillEmail(cleanEmail);
        return { ok: true, newRecoveryCode: res.newRecoveryCode };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : "Could not reset password.",
        };
      }
    },
    []
  );

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<AuthResult> => {
      if (!currentUser) return { ok: false, error: "Not signed in." };

      if (import.meta.env.DEV && currentUser.isLocalDevAdmin) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                name: input.name?.trim() || prev.name,
                email: input.email ? normalizeEmail(input.email) : prev.email,
                avatarColor: input.avatarColor ?? prev.avatarColor,
                updatedAt: new Date().toISOString(),
              }
            : prev
        );
        return { ok: true };
      }

      try {
        const { user } = await api.updateMe(input);
        setCurrentUser(user);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : "Could not update profile.",
        };
      }
    },
    [currentUser]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthResult> => {
      if (!currentUser) return { ok: false, error: "No active account." };
      if (currentUser.isLocalDevAdmin) {
        return { ok: false, error: "Local dev admin password is fixed for dev mode." };
      }
      const strength = evaluatePasswordStrength(newPassword);
      if (!strength.valid) {
        return { ok: false, error: strength.reason ?? "Choose a stronger password." };
      }
      try {
        const { user } = await api.changePassword(currentPassword, newPassword);
        setCurrentUser(user);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : "Could not update password.",
        };
      }
    },
    [currentUser]
  );

  const regenerateRecoveryCode = useCallback(
    async (currentPassword: string): Promise<RecoveryResetResult> => {
      if (!currentUser) return { ok: false, error: "No active account." };
      if (currentUser.isLocalDevAdmin) {
        return { ok: false, error: "Recovery code is disabled for offline local admin." };
      }
      try {
        const res = await api.regenerateRecoveryCode(currentPassword);
        return { ok: true, newRecoveryCode: res.newRecoveryCode };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : "Could not regenerate code.",
        };
      }
    },
    [currentUser]
  );

  const listSessions = useCallback(async (): Promise<ActiveSessionInfo[]> => {
    if (!currentUser || currentUser.isLocalDevAdmin) return [];
    try {
      const { sessions } = await api.listSessions();
      return sessions;
    } catch {
      return [];
    }
  }, [currentUser]);

  const revokeSession = useCallback(async (sessionId: string): Promise<AuthResult> => {
    try {
      await api.revokeSession(sessionId);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : "Could not revoke session.",
      };
    }
  }, []);

  const revokeOtherSessions = useCallback(async (): Promise<AuthResult> => {
    try {
      await api.revokeOtherSessions();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : "Could not revoke sessions.",
      };
    }
  }, []);

  const deleteAccount = useCallback(
    async (input: { password?: string; confirmation?: string }): Promise<AuthResult> => {
      if (!currentUser) return { ok: false, error: "No active account." };
      if (currentUser.isLocalDevAdmin) {
        deleteAccountWorkspace(currentUser.id);
        if (import.meta.env.DEV) localStorage.removeItem(LOCAL_DEV_SESSION_KEY);
        setCurrentUser(null);
        return { ok: true };
      }
      try {
        await api.deleteAccount(input);
        deleteAccountWorkspace(currentUser.id);
        setCurrentUser(null);
        setIsLocked(false);
        setPendingRecoveryCode(null);
        setPrefillEmail("");
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : "Could not delete account.",
        };
      }
    },
    [currentUser]
  );

  const value: AuthContextValue = {
    bootstrapping,
    currentUser,
    isLocked,
    isAuthenticated: Boolean(currentUser),
    providers,
    googlePending,
    pendingRecoveryCode,
    prefillEmail,
    authError,
    signUp,
    signIn,
    signInWithGoogle,
    cancelGoogleSignIn: stopGooglePoll,
    signInAsLocalAdmin,
    signOut,
    lockWorkspace,
    unlockWorkspace,
    resetPasswordWithRecovery,
    updateProfile,
    changePassword,
    regenerateRecoveryCode,
    listSessions,
    revokeSession,
    revokeOtherSessions,
    deleteAccount,
    dismissRecoveryCode: () => setPendingRecoveryCode(null),
    clearPrefillEmail: () => setPrefillEmail(""),
    clearAuthError: () => setAuthError(null),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
