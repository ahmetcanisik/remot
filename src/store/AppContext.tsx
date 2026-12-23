import React, { createContext, useContext, useEffect, useReducer, useRef, useState } from "react";
import type {
  ActiveTimer,
  AppState,
  ExtractedImportItem,
  Platform,
  PlatformColor,
  SyncStatus,
  UserSettings,
  WorkEntry,
  WorkStatus,
} from "../types";
import { createEmptyState, createSeedState, DEFAULT_AI_SETTINGS, PLATFORM_PRESETS } from "../data/seed";
import { api } from "../lib/api";
import {
  LEGACY_STATE_KEY,
  loadLocalAiKey,
  saveLastTheme,
  saveLocalAiKey,
} from "../lib/auth";

const COLOR_CYCLE: PlatformColor[] = ["lavender", "charcoal", "lime", "indigo", "slate", "emerald"];

type Action =
  | { type: "ADD_PLATFORM"; payload: Omit<Platform, "id" | "createdAt"> }
  | { type: "UPDATE_PLATFORM"; payload: Platform }
  | { type: "DELETE_PLATFORM"; payload: string }
  | { type: "ADD_ENTRY"; payload: Omit<WorkEntry, "id" | "createdAt" | "grossAmount" | "feeAmount" | "netAmount"> }
  | { type: "UPDATE_ENTRY"; payload: WorkEntry }
  | { type: "DELETE_ENTRY"; payload: string }
  | { type: "SET_ENTRY_STATUS"; payload: { id: string; status: WorkStatus } }
  | { type: "START_TIMER"; payload: { platformId: string; title: string; rate: number } }
  | { type: "PAUSE_TIMER" }
  | { type: "RESUME_TIMER" }
  | { type: "UPDATE_TIMER_META"; payload: { platformId?: string; title?: string; rate?: number } }
  | { type: "DISCARD_TIMER" }
  | { type: "UPDATE_SETTINGS"; payload: Partial<UserSettings> }
  | { type: "COMPLETE_SETUP" }
  | { type: "RESET_SETUP" }
  | { type: "IMPORT_EXTRACTED_DATA"; payload: { platformsToAdd: Platform[]; entriesToAdd: WorkEntry[] } }
  | { type: "REPLACE_STATE"; payload: AppState };

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function calcAmounts(
  entry: { platformId: string; hours: number; quantity: number; rate: number },
  platforms: Platform[]
) {
  const platform = platforms.find((p) => p.id === entry.platformId);
  const billing = platform?.billingType ?? "hourly";
  const gross =
    billing === "hourly"
      ? Number((entry.hours * entry.rate).toFixed(2))
      : Number((entry.quantity * entry.rate).toFixed(2));
  const feePct = platform?.feePercent ?? 0;
  const fee = Number(((gross * feePct) / 100).toFixed(2));
  const net = Number((gross - fee).toFixed(2));
  return { grossAmount: gross, feeAmount: fee, netAmount: net };
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "ADD_PLATFORM": {
      const next: Platform = {
        ...action.payload,
        id: uid("plt"),
        createdAt: new Date().toISOString(),
      };
      return { ...state, platforms: [...state.platforms, next] };
    }
    case "UPDATE_PLATFORM": {
      const platforms = state.platforms.map((p) => (p.id === action.payload.id ? action.payload : p));
      return { ...state, platforms };
    }
    case "DELETE_PLATFORM": {
      return {
        ...state,
        platforms: state.platforms.filter((p) => p.id !== action.payload),
        entries: state.entries.filter((e) => e.platformId !== action.payload),
        timer: state.timer?.platformId === action.payload ? null : state.timer,
      };
    }
    case "ADD_ENTRY": {
      const amounts = calcAmounts(action.payload, state.platforms);
      const next: WorkEntry = {
        ...action.payload,
        ...amounts,
        id: uid("ent"),
        paidAt: action.payload.status === "paid" ? action.payload.date : undefined,
        createdAt: new Date().toISOString(),
      };
      return { ...state, entries: [next, ...state.entries] };
    }
    case "UPDATE_ENTRY": {
      const amounts = calcAmounts(action.payload, state.platforms);
      const updated: WorkEntry = {
        ...action.payload,
        ...amounts,
        paidAt:
          action.payload.status === "paid"
            ? action.payload.paidAt ?? new Date().toISOString().slice(0, 10)
            : undefined,
      };
      return {
        ...state,
        entries: state.entries.map((e) => (e.id === updated.id ? updated : e)),
      };
    }
    case "DELETE_ENTRY":
      return { ...state, entries: state.entries.filter((e) => e.id !== action.payload) };
    case "SET_ENTRY_STATUS":
      return {
        ...state,
        entries: state.entries.map((e) =>
          e.id === action.payload.id
            ? {
                ...e,
                status: action.payload.status,
                paidAt:
                  action.payload.status === "paid"
                    ? e.paidAt ?? new Date().toISOString().slice(0, 10)
                    : undefined,
              }
            : e
        ),
      };
    case "START_TIMER": {
      const timer: ActiveTimer = {
        platformId: action.payload.platformId,
        title: action.payload.title || "Focused Session",
        rate: action.payload.rate,
        startedAt: Date.now(),
        accumulatedMs: 0,
        running: true,
      };
      return { ...state, timer };
    }
    case "PAUSE_TIMER": {
      if (!state.timer || !state.timer.running || !state.timer.startedAt) return state;
      return {
        ...state,
        timer: {
          ...state.timer,
          accumulatedMs: state.timer.accumulatedMs + (Date.now() - state.timer.startedAt),
          startedAt: null,
          running: false,
        },
      };
    }
    case "RESUME_TIMER": {
      if (!state.timer || state.timer.running) return state;
      return {
        ...state,
        timer: { ...state.timer, startedAt: Date.now(), running: true },
      };
    }
    case "UPDATE_TIMER_META": {
      if (!state.timer) return state;
      return { ...state, timer: { ...state.timer, ...action.payload } };
    }
    case "DISCARD_TIMER":
      return { ...state, timer: null };
    case "UPDATE_SETTINGS":
      return { ...state, settings: { ...state.settings, ...action.payload } };
    case "COMPLETE_SETUP":
      return { ...state, setupCompleted: true };
    case "RESET_SETUP":
      return { ...state, setupCompleted: false };
    case "IMPORT_EXTRACTED_DATA":
      return {
        ...state,
        platforms: [...state.platforms, ...action.payload.platformsToAdd],
        entries: [...action.payload.entriesToAdd, ...state.entries],
      };
    case "REPLACE_STATE":
      return action.payload;
    default:
      return state;
  }
}

function normalizeState(raw: Partial<AppState>, fallbackSetupCompleted: boolean): AppState {
  const base = createEmptyState();
  const rawSettings = (raw.settings ?? {}) as Partial<UserSettings>;
  return {
    platforms: Array.isArray(raw.platforms) ? raw.platforms : [],
    entries: Array.isArray(raw.entries) ? raw.entries : [],
    timer: raw.timer ?? null,
    settings: {
      ...base.settings,
      ...rawSettings,
      theme: rawSettings.theme === "nordic" ? "nordic" : "obsidian",
      ai: {
        ...DEFAULT_AI_SETTINGS,
        ...(rawSettings.ai ?? {}),
      },
    },
    setupCompleted:
      typeof raw.setupCompleted === "boolean" ? raw.setupCompleted : fallbackSetupCompleted,
  };
}

function loadInitialState(
  storageKey: string,
  accountProfile?: { name: string; email: string } | null
): AppState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.platforms) && Array.isArray(parsed.entries) && parsed.settings) {
        const normalized = normalizeState(parsed, false);
        if (accountProfile) {
          normalized.settings.name = accountProfile.name;
          normalized.settings.email = accountProfile.email;
        }
        return normalized;
      }
    }
  } catch {
    // Fallback to empty state for first launch
  }
  const empty = createEmptyState();
  if (accountProfile) {
    empty.settings.name = accountProfile.name;
    empty.settings.email = accountProfile.email;
  }
  return empty;
}

export function getTimerElapsedMs(timer: ActiveTimer | null): number {
  if (!timer) return 0;
  return timer.accumulatedMs + (timer.running && timer.startedAt ? Date.now() - timer.startedAt : 0);
}

interface AppContextValue {
  state: AppState;
  syncStatus: SyncStatus;
  addPlatform: (p: Omit<Platform, "id" | "createdAt">) => void;
  updatePlatform: (p: Platform) => void;
  deletePlatform: (id: string) => void;
  addEntry: (e: Omit<WorkEntry, "id" | "createdAt" | "grossAmount" | "feeAmount" | "netAmount">) => void;
  updateEntry: (e: WorkEntry) => void;
  deleteEntry: (id: string) => void;
  setEntryStatus: (id: string, status: WorkStatus) => void;
  startTimer: (platformId: string, title: string, rate: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  updateTimerMeta: (meta: { platformId?: string; title?: string; rate?: number }) => void;
  stopAndSaveTimer: () => void;
  discardTimer: () => void;
  updateSettings: (partial: Partial<UserSettings>) => void;
  completeSetup: () => void;
  resetSetup: () => void;
  importExtractedData: (items: ExtractedImportItem[]) => { addedEntries: number; addedPlatforms: number };
  importJson: (jsonText: string) => boolean;
  loadSampleData: () => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

interface AppProviderProps {
  children: React.ReactNode;
  storageKey?: string;
  accountId?: string;
  accountProfile?: { name: string; email: string } | null;
  cloudSyncEnabled?: boolean;
}

export function AppProvider({
  children,
  storageKey = LEGACY_STATE_KEY,
  accountId,
  accountProfile = null,
  cloudSyncEnabled = false,
}: AppProviderProps) {
  const [state, dispatch] = useReducer(reducer, undefined, () => {
    const initial = loadInitialState(storageKey, accountProfile);
    if (accountId) {
      const localKey = loadLocalAiKey(accountId);
      if (localKey) initial.settings.ai.apiKey = localKey;
    }
    return initial;
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    cloudSyncEnabled ? "syncing" : "idle"
  );
  const hydratedRef = useRef(!cloudSyncEnabled);
  const skipNextPushRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);

  // Persist local cache & keep AI API key strictly local-only
  useEffect(() => {
    try {
      const toCache: AppState = accountId
        ? {
            ...state,
            settings: {
              ...state.settings,
              ai: { ...state.settings.ai, apiKey: "" },
            },
          }
        : state;
      localStorage.setItem(storageKey, JSON.stringify(toCache));
      if (accountId) {
        saveLocalAiKey(accountId, state.settings.ai.apiKey);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [state, storageKey, accountId]);

  // Initial pull from cloud API before enabling debounced pushes
  useEffect(() => {
    if (!cloudSyncEnabled) {
      hydratedRef.current = true;
      setSyncStatus("idle");
      return;
    }

    let active = true;
    setSyncStatus("syncing");
    void api
      .getWorkspace()
      .then((remote) => {
        if (!active) return;
        const localKey = accountId ? loadLocalAiKey(accountId) : "";
        const merged = normalizeState(
          {
            platforms: remote.platforms,
            entries: remote.entries,
            timer: remote.timer,
            settings: {
              ...remote.settings,
              name: accountProfile?.name ?? state.settings.name,
              email: accountProfile?.email ?? state.settings.email,
              ai: {
                ...DEFAULT_AI_SETTINGS,
                ...remote.settings.ai,
                apiKey: localKey,
              },
            },
            setupCompleted: remote.setupCompleted,
          },
          false
        );
        skipNextPushRef.current = true;
        hydratedRef.current = true;
        dispatch({ type: "REPLACE_STATE", payload: merged });
        setSyncStatus("synced");
      })
      .catch(() => {
        if (!active) return;
        hydratedRef.current = true;
        setSyncStatus("offline");
      });

    return () => {
      active = false;
    };
    // Run once per mounted account workspace
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudSyncEnabled, storageKey]);

  // Debounced cloud push (AI API key stripped before sending!)
  useEffect(() => {
    if (!cloudSyncEnabled || !hydratedRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
    }

    setSyncStatus("syncing");
    pushTimerRef.current = window.setTimeout(() => {
      const { apiKey: _ignoredKey, ...safeAi } = state.settings.ai;
      void api
        .saveWorkspace({
          platforms: state.platforms,
          entries: state.entries,
          timer: state.timer,
          settings: {
            currency: state.settings.currency,
            monthlyGoal: state.settings.monthlyGoal,
            weeklyHoursGoal: state.settings.weeklyHoursGoal,
            theme: state.settings.theme,
            ai: safeAi,
          },
          setupCompleted: state.setupCompleted,
        })
        .then(() => setSyncStatus("synced"))
        .catch(() => setSyncStatus("offline"));
    }, 800);

    return () => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
  }, [state, cloudSyncEnabled]);

  useEffect(() => {
    const theme = state.settings.theme === "nordic" ? "nordic" : "obsidian";
    document.documentElement.dataset.theme = theme;
    saveLastTheme(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", theme === "nordic" ? "#F6F8FA" : "#18181B");
    }
  }, [state.settings.theme]);

  useEffect(() => {
    if (!accountProfile) return;
    if (
      state.settings.name !== accountProfile.name ||
      state.settings.email !== accountProfile.email
    ) {
      dispatch({
        type: "UPDATE_SETTINGS",
        payload: { name: accountProfile.name, email: accountProfile.email },
      });
    }
  }, [accountProfile?.name, accountProfile?.email, state.settings.name, state.settings.email]);

  const stopAndSaveTimer = () => {
    if (!state.timer) return;
    const elapsedMs = getTimerElapsedMs(state.timer);
    const hours = Math.max(0.05, Number((elapsedMs / 3_600_000).toFixed(2)));
    const today = new Date().toISOString().slice(0, 10);
    dispatch({
      type: "ADD_ENTRY",
      payload: {
        platformId: state.timer.platformId,
        title: state.timer.title || "Timed Session",
        date: today,
        hours,
        quantity: 1,
        rate: state.timer.rate,
        status: "pending_payout",
      },
    });
    dispatch({ type: "DISCARD_TIMER" });
  };

  const importExtractedData = (items: ExtractedImportItem[]) => {
    const selected = items.filter((item) => item.selected);
    if (selected.length === 0) {
      return { addedEntries: 0, addedPlatforms: 0 };
    }

    const existingByName = new Map(
      state.platforms.map((p) => [p.name.trim().toLowerCase(), p])
    );
    const platformsToAdd: Platform[] = [];
    const now = new Date().toISOString();

    for (const item of selected) {
      if (item.platformId && state.platforms.some((p) => p.id === item.platformId)) {
        continue;
      }
      const cleanName = item.platformName.trim() || "Other";
      const key = cleanName.toLowerCase();
      if (existingByName.has(key)) continue;

      const preset = PLATFORM_PRESETS.find((p) => p.name.toLowerCase() === key);
      const color =
        preset?.color ?? COLOR_CYCLE[(state.platforms.length + platformsToAdd.length) % COLOR_CYCLE.length];
      const nextPlatform: Platform = {
        id: uid("plt"),
        name: preset?.name ?? cleanName,
        sector: preset?.sector ?? item.sector ?? "Other",
        billingType: preset?.billingType ?? "hourly",
        defaultRate: preset?.defaultRate ?? (item.rate > 0 ? item.rate : 0),
        feePercent: preset?.feePercent ?? 0,
        payoutCycle: preset?.payoutCycle ?? "manual",
        color,
        portalUrl: preset?.portalUrl || undefined,
        status: "active",
        createdAt: now,
      };
      existingByName.set(key, nextPlatform);
      platformsToAdd.push(nextPlatform);
    }

    const allPlatforms = [...state.platforms, ...platformsToAdd];
    const entriesToAdd: WorkEntry[] = selected.map((item) => {
      let resolvedId = item.platformId;
      if (!resolvedId || !allPlatforms.some((p) => p.id === resolvedId)) {
        const key = (item.platformName.trim() || "Other").toLowerCase();
        resolvedId = existingByName.get(key)?.id ?? allPlatforms[0]?.id ?? "";
      }
      const entryInput = {
        platformId: resolvedId,
        title: item.title.trim() || "Imported Earnings",
        date: item.date || now.slice(0, 10),
        hours: Math.max(0, Number(item.hours) || 0),
        quantity: Math.max(0, Number(item.quantity) || 1),
        rate: Math.max(0, Number(item.rate) || 0),
        status: item.status,
      };
      const amounts = calcAmounts(entryInput, allPlatforms);
      return {
        ...entryInput,
        ...amounts,
        id: uid("ent"),
        paidAt: entryInput.status === "paid" ? entryInput.date : undefined,
        createdAt: now,
      };
    });

    dispatch({
      type: "IMPORT_EXTRACTED_DATA",
      payload: { platformsToAdd, entriesToAdd },
    });

    return { addedEntries: entriesToAdd.length, addedPlatforms: platformsToAdd.length };
  };

  const importJson = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.platforms) && Array.isArray(parsed.entries) && parsed.settings) {
        const next = normalizeState({ ...parsed, timer: null }, true);
        if (accountProfile) {
          next.settings.name = accountProfile.name;
          next.settings.email = accountProfile.email;
        }
        dispatch({ type: "REPLACE_STATE", payload: next });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const clearAllData = () => {
    const empty = createEmptyState();
    if (accountProfile) {
      empty.settings.name = accountProfile.name;
      empty.settings.email = accountProfile.email;
    }
    dispatch({ type: "REPLACE_STATE", payload: empty });
  };

  const value: AppContextValue = {
    state,
    syncStatus,
    addPlatform: (p) => dispatch({ type: "ADD_PLATFORM", payload: p }),
    updatePlatform: (p) => dispatch({ type: "UPDATE_PLATFORM", payload: p }),
    deletePlatform: (id) => dispatch({ type: "DELETE_PLATFORM", payload: id }),
    addEntry: (e) => dispatch({ type: "ADD_ENTRY", payload: e }),
    updateEntry: (e) => dispatch({ type: "UPDATE_ENTRY", payload: e }),
    deleteEntry: (id) => dispatch({ type: "DELETE_ENTRY", payload: id }),
    setEntryStatus: (id, status) => dispatch({ type: "SET_ENTRY_STATUS", payload: { id, status } }),
    startTimer: (platformId, title, rate) => dispatch({ type: "START_TIMER", payload: { platformId, title, rate } }),
    pauseTimer: () => dispatch({ type: "PAUSE_TIMER" }),
    resumeTimer: () => dispatch({ type: "RESUME_TIMER" }),
    updateTimerMeta: (meta) => dispatch({ type: "UPDATE_TIMER_META", payload: meta }),
    stopAndSaveTimer,
    discardTimer: () => dispatch({ type: "DISCARD_TIMER" }),
    updateSettings: (partial) => dispatch({ type: "UPDATE_SETTINGS", payload: partial }),
    completeSetup: () => dispatch({ type: "COMPLETE_SETUP" }),
    resetSetup: () => dispatch({ type: "RESET_SETUP" }),
    importExtractedData,
    importJson,
    loadSampleData: () => dispatch({ type: "REPLACE_STATE", payload: createSeedState() }),
    clearAllData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
