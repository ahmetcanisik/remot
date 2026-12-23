import React, { createContext, useContext, useEffect, useReducer } from "react";
import type { ActiveTimer, AppState, Platform, UserSettings, WorkEntry, WorkStatus } from "../types";
import { createEmptyState, createSeedState } from "../data/seed";

const STORAGE_KEY = "remot_state_v1";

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
    case "REPLACE_STATE":
      return action.payload;
    default:
      return state;
  }
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.platforms) && Array.isArray(parsed.entries) && parsed.settings) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed state
  }
  return createSeedState();
}

export function getTimerElapsedMs(timer: ActiveTimer | null): number {
  if (!timer) return 0;
  return timer.accumulatedMs + (timer.running && timer.startedAt ? Date.now() - timer.startedAt : 0);
}

interface AppContextValue {
  state: AppState;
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
  importJson: (jsonText: string) => boolean;
  loadSampleData: () => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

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

  const importJson = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as AppState;
      if (parsed && Array.isArray(parsed.platforms) && Array.isArray(parsed.entries) && parsed.settings) {
        dispatch({ type: "REPLACE_STATE", payload: { ...parsed, timer: null } });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const value: AppContextValue = {
    state,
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
    importJson,
    loadSampleData: () => dispatch({ type: "REPLACE_STATE", payload: createSeedState() }),
    clearAllData: () => dispatch({ type: "REPLACE_STATE", payload: createEmptyState() }),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
