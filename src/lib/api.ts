import type {
  ActiveSessionInfo,
  AppState,
  AuthProviders,
  AvatarColor,
  UserAccount,
} from "../types";
import { getRuntimePlatform, isTauri } from "./updater";

const NATIVE_REFRESH_KEY = "remot_native_rt_v1";
const PROD_API_FALLBACK = "https://remot-app.vercel.app";

let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<AuthResponse | null> | null = null;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class WorkspaceConflictError extends ApiError {
  workspace: WorkspacePayload;
  constructor(message: string, workspace: WorkspacePayload) {
    super(409, message);
    this.workspace = workspace;
  }
}

export interface AuthResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  user: UserAccount;
  recoveryCode?: string;
}

export interface WorkspacePayload {
  projects: AppState["projects"];
  platforms?: AppState["projects"];
  entries: AppState["entries"];
  todos?: AppState["todos"];
  notes?: AppState["notes"];
  chatSessions?: AppState["chatSessions"];
  recurringRules?: AppState["recurringRules"];
  expenses?: AppState["expenses"];
  timer: AppState["timer"];
  timerUpdatedAt?: string | null;
  settings: {
    currency: AppState["settings"]["currency"];
    monthlyGoal: number;
    weeklyHoursGoal: number;
    taxRatePercent?: number;
    theme: AppState["settings"]["theme"];
    ai: Omit<AppState["settings"]["ai"], "apiKey"> & { apiKey?: string };
    customPlatforms?: string[];
  };
  setupCompleted: boolean;
  revision?: number;
  baseRevision?: number;
  unchanged?: boolean;
  updatedAt?: string | null;
}

export interface WorkspacePollResponse extends Partial<WorkspacePayload> {
  unchanged?: boolean;
  revision?: number;
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (isTauri()) return PROD_API_FALLBACK;
  return "";
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function saveNativeRefreshToken(token: string | null): void {
  if (!isTauri()) return;
  try {
    if (token) localStorage.setItem(NATIVE_REFRESH_KEY, token);
    else localStorage.removeItem(NATIVE_REFRESH_KEY);
  } catch {
    // ignore storage error
  }
}

export function loadNativeRefreshToken(): string | null {
  if (!isTauri()) return null;
  try {
    return localStorage.getItem(NATIVE_REFRESH_KEY);
  } catch {
    return null;
  }
}

function buildHeaders(hasJsonBody: boolean, accessToken?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "X-Client-Platform": getRuntimePlatform(),
  };
  if (hasJsonBody) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return headers;
}

async function rawFetch(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    accessToken?: string | null;
  } = {}
): Promise<Response> {
  const base = getApiBaseUrl();
  const hasBody = options.body !== undefined;
  return fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers: buildHeaders(hasBody, options.accessToken),
    credentials: isTauri() ? "omit" : "include",
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // ignore
  }
  return `Request failed (${res.status}).`;
}

export async function refreshAuthSession(): Promise<AuthResponse | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const nativeRt = loadNativeRefreshToken();
      const res = await rawFetch("/api/v1/auth/refresh", {
        method: "POST",
        body: isTauri() && nativeRt ? { refreshToken: nativeRt } : {},
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        if (isTauri() && res.status === 401) {
          saveNativeRefreshToken(null);
        }
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      inMemoryAccessToken = data.accessToken;
      if (data.refreshToken) saveNativeRefreshToken(data.refreshToken);
      return data;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean; retry?: boolean } = {}
): Promise<T> {
  const requireAuth = options.auth ?? true;
  const res = await rawFetch(path, {
    method: options.method,
    body: options.body,
    accessToken: requireAuth ? inMemoryAccessToken : null,
  });

  if (res.status === 401 && requireAuth && options.retry !== false) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, retry: false });
    }
  }

  if (!res.ok) {
    throw new ApiError(res.status, await parseErrorMessage(res));
  }

  return (await res.json()) as T;
}

export const api = {
  getProviders: () =>
    apiRequest<AuthProviders>("/api/v1/auth/providers", { auth: false }),

  register: async (input: {
    name: string;
    email: string;
    password: string;
    avatarColor: AvatarColor;
    remember: boolean;
  }): Promise<AuthResponse> => {
    const data = await apiRequest<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: input,
      auth: false,
    });
    inMemoryAccessToken = data.accessToken;
    if (data.refreshToken) saveNativeRefreshToken(data.refreshToken);
    return data;
  },

  login: async (input: {
    email: string;
    password: string;
    remember: boolean;
  }): Promise<AuthResponse> => {
    const data = await apiRequest<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: input,
      auth: false,
    });
    inMemoryAccessToken = data.accessToken;
    if (data.refreshToken) saveNativeRefreshToken(data.refreshToken);
    return data;
  },

  logout: async (): Promise<void> => {
    try {
      const nativeRt = loadNativeRefreshToken();
      await rawFetch("/api/v1/auth/logout", {
        method: "POST",
        body: isTauri() && nativeRt ? { refreshToken: nativeRt } : {},
      });
    } catch {
      // ignore offline logout errors
    } finally {
      inMemoryAccessToken = null;
      saveNativeRefreshToken(null);
    }
  },

  verifyPassword: (password: string) =>
    apiRequest<{ ok: boolean }>("/api/v1/auth/verify-password", {
      method: "POST",
      body: { password },
    }),

  recoverPassword: (input: {
    email: string;
    recoveryCode: string;
    newPassword: string;
  }) =>
    apiRequest<{ ok: boolean; newRecoveryCode: string }>("/api/v1/auth/recover", {
      method: "POST",
      body: input,
      auth: false,
    }),

  initGoogleOAuth: () =>
    apiRequest<{ authUrl: string; pollToken: string }>("/api/v1/auth/google/init", {
      method: "POST",
      body: {},
      auth: false,
    }),

  pollGoogleOAuth: (pollToken: string) =>
    apiRequest<{ status: "pending" | "ready" | "expired"; handoffCode?: string }>(
      "/api/v1/auth/google/poll",
      {
        method: "POST",
        body: { pollToken },
        auth: false,
      }
    ),

  exchangeGoogleCode: async (handoffCode: string): Promise<AuthResponse> => {
    const data = await apiRequest<AuthResponse>("/api/v1/auth/google/exchange", {
      method: "POST",
      body: { handoffCode },
      auth: false,
    });
    inMemoryAccessToken = data.accessToken;
    if (data.refreshToken) saveNativeRefreshToken(data.refreshToken);
    return data;
  },

  getMe: () => apiRequest<{ user: UserAccount }>("/api/v1/me"),

  updateMe: (input: { name?: string; email?: string; avatarColor?: AvatarColor }) =>
    apiRequest<{ user: UserAccount }>("/api/v1/me", {
      method: "PATCH",
      body: input,
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ ok: boolean; user: UserAccount }>("/api/v1/me/password", {
      method: "POST",
      body: { currentPassword, newPassword },
    }),

  regenerateRecoveryCode: (currentPassword: string) =>
    apiRequest<{ ok: boolean; newRecoveryCode: string }>("/api/v1/me/recovery-code", {
      method: "POST",
      body: { currentPassword },
    }),

  listSessions: () => apiRequest<{ sessions: ActiveSessionInfo[] }>("/api/v1/me/sessions"),

  revokeSession: (sessionId: string) =>
    apiRequest<{ ok: boolean }>(`/api/v1/me/sessions/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
    }),

  revokeOtherSessions: () =>
    apiRequest<{ ok: boolean }>("/api/v1/me/sessions/revoke-others", {
      method: "POST",
      body: {},
    }),

  deleteAccount: async (input: { password?: string; confirmation?: string }) => {
    const res = await apiRequest<{ ok: boolean }>("/api/v1/me", {
      method: "DELETE",
      body: input,
    });
    inMemoryAccessToken = null;
    saveNativeRefreshToken(null);
    return res;
  },

  getWorkspace: (sinceRevision?: number) => {
    const query =
      typeof sinceRevision === "number" && sinceRevision > 0
        ? `?sinceRevision=${encodeURIComponent(String(sinceRevision))}`
        : "";
    return apiRequest<WorkspacePollResponse>(`/api/v1/workspace${query}`);
  },

  saveWorkspace: async (
    payload: WorkspacePayload
  ): Promise<{ ok: boolean; revision: number; updatedAt: string }> => {
    const send = async (retry: boolean): Promise<{ ok: boolean; revision: number; updatedAt: string }> => {
      const res = await rawFetch("/api/v1/workspace", {
        method: "PUT",
        body: payload,
        accessToken: inMemoryAccessToken,
      });

      if (res.status === 401 && retry) {
        const refreshed = await refreshAuthSession();
        if (refreshed) return send(false);
      }

      if (res.status === 409) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          workspace?: WorkspacePayload;
        };
        if (data.workspace) {
          throw new WorkspaceConflictError(
            data.error ?? "Workspace has newer changes from another device.",
            data.workspace
          );
        }
      }

      if (!res.ok) {
        throw new ApiError(res.status, await parseErrorMessage(res));
      }

      return (await res.json()) as { ok: boolean; revision: number; updatedAt: string };
    };

    return send(true);
  },
};
