import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  mergeCustomPlatform,
  type ActiveTimer,
  type AppState,
  type ChatSession,
  type CurrencyCode,
  type ExpenseItem,
  type ExtractedImportItem,
  type NoteItem,
  type Project,
  type ProjectColor,
  type RecurringRule,
  type SyncStatus,
  type TodoItem,
  type TodoPriority,
  type UserSettings,
  type WorkEntry,
  type WorkStatus,
} from "../types";
import type { ImportResolutionMap } from "../lib/importDuplicates";
import { mergeWorkspaceStates } from "../lib/workspaceSync";
import { fetchLiveFxRates, isFxCacheStale, loadCachedFxRates } from "../lib/fx";
import { dispatchAppNotification } from "./NotificationContext";
import { processDueRecurringRules } from "../lib/recurring";
import { applyDocumentTheme, isValidTheme } from "../lib/theme";
import { createEmptyState, createSeedState, DEFAULT_AI_SETTINGS, PROJECT_PRESETS } from "../data/seed";
import { api, WorkspaceConflictError, type WorkspacePayload } from "../lib/api";
import {
  LEGACY_STATE_KEY,
  loadChatSessions,
  loadLocalAiKey,
  saveLastTheme,
  saveLocalAiKey,
} from "../lib/auth";

const COLOR_CYCLE: ProjectColor[] = ["lavender", "charcoal", "lime", "indigo", "slate", "emerald"];
const SYNC_POLL_INTERVAL_MS = 15_000;

interface SyncMeta {
  revision: number;
  dirty: boolean;
  baseSnapshot: AppState | null;
}

type Action =
  | { type: "ADD_PROJECT"; payload: Omit<Project, "id" | "createdAt" | "updatedAt"> }
  | { type: "UPDATE_PROJECT"; payload: Project }
  | { type: "DELETE_PROJECT"; payload: string }
  | {
      type: "ADD_ENTRY";
      payload: Omit<
        WorkEntry,
        "id" | "createdAt" | "updatedAt" | "grossAmount" | "feeAmount" | "netAmount"
      >;
    }
  | { type: "UPDATE_ENTRY"; payload: WorkEntry }
  | { type: "DELETE_ENTRY"; payload: string }
  | { type: "SET_ENTRY_STATUS"; payload: { id: string; status: WorkStatus } }
  | { type: "ADD_TODO"; payload: { title: string; priority: TodoPriority; dueDate?: string; projectId?: string } }
  | { type: "UPDATE_TODO"; payload: TodoItem }
  | { type: "TOGGLE_TODO"; payload: string }
  | { type: "DELETE_TODO"; payload: string }
  | { type: "CLEAR_COMPLETED_TODOS" }
  | { type: "ADD_NOTE"; payload: { title?: string; content?: string; projectId?: string; tags?: string[] } }
  | { type: "UPDATE_NOTE"; payload: NoteItem }
  | { type: "TOGGLE_PIN_NOTE"; payload: string }
  | { type: "DELETE_NOTE"; payload: string }
  | { type: "UPSERT_CHAT_SESSION"; payload: ChatSession }
  | { type: "RENAME_CHAT_SESSION"; payload: { id: string; title: string } }
  | { type: "DELETE_CHAT_SESSION"; payload: string }
  | { type: "ADD_RECURRING_RULE"; payload: Omit<RecurringRule, "id" | "createdAt" | "updatedAt"> }
  | { type: "TOGGLE_RECURRING_RULE"; payload: string }
  | { type: "DELETE_RECURRING_RULE"; payload: string }
  | { type: "ADD_EXPENSE"; payload: Omit<ExpenseItem, "id" | "createdAt" | "updatedAt"> }
  | { type: "UPDATE_EXPENSE"; payload: ExpenseItem }
  | { type: "DELETE_EXPENSE"; payload: string }
  | {
      type: "APPLY_DUE_RECURRING";
      payload: { updatedRules: RecurringRule[]; newEntries: WorkEntry[]; newTodos: TodoItem[] };
    }
  | { type: "START_TIMER"; payload: { projectId: string; title: string; rate: number } }
  | { type: "PAUSE_TIMER" }
  | { type: "RESUME_TIMER" }
  | { type: "UPDATE_TIMER_META"; payload: { projectId?: string; title?: string; rate?: number } }
  | { type: "TRIM_TIMER_MS"; payload: number }
  | { type: "DISCARD_TIMER" }
  | { type: "STOP_AND_SAVE_TIMER" }
  | { type: "UPDATE_SETTINGS"; payload: Partial<UserSettings> }
  | { type: "COMPLETE_SETUP" }
  | { type: "RESET_SETUP" }
  | {
      type: "IMPORT_EXTRACTED_DATA";
      payload: {
        projectsToAdd: Project[];
        entriesToAdd: WorkEntry[];
        entriesToUpdate?: WorkEntry[];
      };
    }
  | { type: "REPLACE_STATE"; payload: AppState };

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function calcAmounts(
  entry: { projectId: string; hours: number; quantity: number; rate: number },
  projects: Project[]
) {
  const project = projects.find((p) => p.id === entry.projectId);
  const billing = project?.billingType ?? "hourly";
  const gross =
    billing === "hourly"
      ? Number((entry.hours * entry.rate).toFixed(2))
      : Number((entry.quantity * entry.rate).toFixed(2));
  const feePct = project?.feePercent ?? 0;
  const fee = Number(((gross * feePct) / 100).toFixed(2));
  const net = Number((gross - fee).toFixed(2));
  return { grossAmount: gross, feeAmount: fee, netAmount: net };
}

export function getTimerElapsedMs(timer: ActiveTimer | null): number {
  if (!timer) return 0;
  return timer.accumulatedMs + (timer.running && timer.startedAt ? Date.now() - timer.startedAt : 0);
}

function reducer(state: AppState, action: Action): AppState {
  const ts = nowIso();
  switch (action.type) {
    case "ADD_PROJECT": {
      const next: Project = {
        ...action.payload,
        id: uid("prj"),
        createdAt: ts,
        updatedAt: ts,
      };
      const customPlatforms = mergeCustomPlatform(state.settings.customPlatforms, next.platform);
      return {
        ...state,
        projects: [...state.projects, next],
        settings:
          customPlatforms !== state.settings.customPlatforms
            ? { ...state.settings, customPlatforms }
            : state.settings,
      };
    }
    case "UPDATE_PROJECT": {
      const nextProject: Project = { ...action.payload, updatedAt: ts };
      const projects = state.projects.map((p) => (p.id === nextProject.id ? nextProject : p));
      const customPlatforms = mergeCustomPlatform(
        state.settings.customPlatforms,
        nextProject.platform
      );
      return {
        ...state,
        projects,
        settings:
          customPlatforms !== state.settings.customPlatforms
            ? { ...state.settings, customPlatforms }
            : state.settings,
      };
    }
    case "DELETE_PROJECT": {
      const deletingTimer = state.timer?.projectId === action.payload;
      return {
        ...state,
        projects: state.projects.filter((p) => p.id !== action.payload),
        entries: state.entries.filter((e) => e.projectId !== action.payload),
        timer: deletingTimer ? null : state.timer,
        timerUpdatedAt: deletingTimer ? ts : state.timerUpdatedAt,
      };
    }
    case "ADD_ENTRY": {
      const amounts = calcAmounts(action.payload, state.projects);
      const next: WorkEntry = {
        ...action.payload,
        ...amounts,
        id: uid("ent"),
        paidAt: action.payload.status === "paid" ? action.payload.date : undefined,
        createdAt: ts,
        updatedAt: ts,
      };
      return { ...state, entries: [next, ...state.entries] };
    }
    case "UPDATE_ENTRY": {
      const amounts = calcAmounts(action.payload, state.projects);
      const updated: WorkEntry = {
        ...action.payload,
        ...amounts,
        paidAt:
          action.payload.status === "paid"
            ? action.payload.paidAt ?? ts.slice(0, 10)
            : undefined,
        updatedAt: ts,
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
                    ? e.paidAt ?? ts.slice(0, 10)
                    : undefined,
                updatedAt: ts,
              }
            : e
        ),
      };
    case "ADD_TODO": {
      const title = action.payload.title.trim();
      if (!title) return state;
      const next: TodoItem = {
        id: uid("todo"),
        title,
        completed: false,
        priority: action.payload.priority,
        dueDate: action.payload.dueDate || undefined,
        projectId: action.payload.projectId || undefined,
        createdAt: ts,
        updatedAt: ts,
      };
      return { ...state, todos: [next, ...(state.todos ?? [])] };
    }
    case "UPDATE_TODO": {
      const updated: TodoItem = { ...action.payload, updatedAt: ts };
      return {
        ...state,
        todos: (state.todos ?? []).map((t) => (t.id === updated.id ? updated : t)),
      };
    }
    case "TOGGLE_TODO":
      return {
        ...state,
        todos: (state.todos ?? []).map((t) =>
          t.id === action.payload ? { ...t, completed: !t.completed, updatedAt: ts } : t
        ),
      };
    case "DELETE_TODO":
      return { ...state, todos: (state.todos ?? []).filter((t) => t.id !== action.payload) };
    case "CLEAR_COMPLETED_TODOS":
      return { ...state, todos: (state.todos ?? []).filter((t) => !t.completed) };
    case "ADD_NOTE": {
      const next: NoteItem = {
        id: uid("note"),
        title: action.payload.title?.trim() ?? "",
        content: action.payload.content ?? "",
        projectId: action.payload.projectId || undefined,
        tags: action.payload.tags ?? [],
        pinned: false,
        createdAt: ts,
        updatedAt: ts,
      };
      return { ...state, notes: [next, ...(state.notes ?? [])] };
    }
    case "UPDATE_NOTE": {
      const updated: NoteItem = { ...action.payload, updatedAt: ts };
      return {
        ...state,
        notes: (state.notes ?? []).map((n) => (n.id === updated.id ? updated : n)),
      };
    }
    case "TOGGLE_PIN_NOTE":
      return {
        ...state,
        notes: (state.notes ?? []).map((n) =>
          n.id === action.payload ? { ...n, pinned: !n.pinned, updatedAt: ts } : n
        ),
      };
    case "DELETE_NOTE":
      return { ...state, notes: (state.notes ?? []).filter((n) => n.id !== action.payload) };
    case "UPSERT_CHAT_SESSION": {
      const existing = state.chatSessions ?? [];
      const idx = existing.findIndex((s) => s.id === action.payload.id);
      const next =
        idx >= 0
          ? existing.map((s) => (s.id === action.payload.id ? action.payload : s))
          : [action.payload, ...existing];
      next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { ...state, chatSessions: next };
    }
    case "RENAME_CHAT_SESSION": {
      const clean = action.payload.title.trim().replace(/\s+/g, " ").slice(0, 80);
      if (!clean) return state;
      return {
        ...state,
        chatSessions: (state.chatSessions ?? []).map((s) =>
          s.id === action.payload.id ? { ...s, title: clean, updatedAt: ts } : s
        ),
      };
    }
    case "DELETE_CHAT_SESSION":
      return {
        ...state,
        chatSessions: (state.chatSessions ?? []).filter((s) => s.id !== action.payload),
      };
    case "ADD_RECURRING_RULE": {
      const next: RecurringRule = {
        ...action.payload,
        id: uid("rec"),
        createdAt: ts,
        updatedAt: ts,
      };
      return { ...state, recurringRules: [next, ...(state.recurringRules ?? [])] };
    }
    case "TOGGLE_RECURRING_RULE":
      return {
        ...state,
        recurringRules: (state.recurringRules ?? []).map((r) =>
          r.id === action.payload ? { ...r, active: !r.active, updatedAt: ts } : r
        ),
      };
    case "DELETE_RECURRING_RULE":
      return {
        ...state,
        recurringRules: (state.recurringRules ?? []).filter((r) => r.id !== action.payload),
      };
    case "ADD_EXPENSE": {
      const next: ExpenseItem = {
        ...action.payload,
        id: uid("exp"),
        createdAt: ts,
        updatedAt: ts,
      };
      return { ...state, expenses: [next, ...(state.expenses ?? [])] };
    }
    case "UPDATE_EXPENSE": {
      const updated: ExpenseItem = { ...action.payload, updatedAt: ts };
      return {
        ...state,
        expenses: (state.expenses ?? []).map((x) => (x.id === updated.id ? updated : x)),
      };
    }
    case "DELETE_EXPENSE":
      return { ...state, expenses: (state.expenses ?? []).filter((x) => x.id !== action.payload) };
    case "APPLY_DUE_RECURRING":
      return {
        ...state,
        recurringRules: action.payload.updatedRules,
        entries: [...action.payload.newEntries, ...state.entries],
        todos: [...action.payload.newTodos, ...(state.todos ?? [])],
      };
    case "START_TIMER": {
      const timer: ActiveTimer = {
        projectId: action.payload.projectId,
        title: action.payload.title || "Focused Session",
        rate: action.payload.rate,
        startedAt: Date.now(),
        accumulatedMs: 0,
        running: true,
      };
      return { ...state, timer, timerUpdatedAt: ts };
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
        timerUpdatedAt: ts,
      };
    }
    case "RESUME_TIMER": {
      if (!state.timer || state.timer.running) return state;
      return {
        ...state,
        timer: { ...state.timer, startedAt: Date.now(), running: true },
        timerUpdatedAt: ts,
      };
    }
    case "UPDATE_TIMER_META": {
      if (!state.timer) return state;
      return { ...state, timer: { ...state.timer, ...action.payload }, timerUpdatedAt: ts };
    }
    case "TRIM_TIMER_MS": {
      if (!state.timer || action.payload <= 0) return state;
      const elapsed = getTimerElapsedMs(state.timer);
      const nextElapsed = Math.max(0, elapsed - action.payload);
      return {
        ...state,
        timer: {
          ...state.timer,
          accumulatedMs: nextElapsed,
          startedAt: state.timer.running ? Date.now() : null,
        },
        timerUpdatedAt: ts,
      };
    }
    case "DISCARD_TIMER":
      return { ...state, timer: null, timerUpdatedAt: ts };
    case "STOP_AND_SAVE_TIMER": {
      if (!state.timer) return state;
      const elapsedMs = getTimerElapsedMs(state.timer);
      const hours = Math.max(0.05, Number((elapsedMs / 3_600_000).toFixed(2)));
      const today = ts.slice(0, 10);
      const entryInput = {
        projectId: state.timer.projectId,
        title: state.timer.title || "Timed Session",
        date: today,
        hours,
        quantity: 1,
        rate: state.timer.rate,
        status: "pending_payout" as WorkStatus,
      };
      const amounts = calcAmounts(entryInput, state.projects);
      const nextEntry: WorkEntry = {
        ...entryInput,
        ...amounts,
        id: uid("ent"),
        createdAt: ts,
        updatedAt: ts,
      };
      return {
        ...state,
        entries: [nextEntry, ...state.entries],
        timer: null,
        timerUpdatedAt: ts,
      };
    }
    case "UPDATE_SETTINGS":
      return { ...state, settings: { ...state.settings, ...action.payload } };
    case "COMPLETE_SETUP":
      return { ...state, setupCompleted: true };
    case "RESET_SETUP":
      return { ...state, setupCompleted: false };
    case "IMPORT_EXTRACTED_DATA": {
      let customPlatforms = state.settings.customPlatforms ?? [];
      for (const p of action.payload.projectsToAdd) {
        customPlatforms = mergeCustomPlatform(customPlatforms, p.platform);
      }
      const updatesById = new Map(
        (action.payload.entriesToUpdate ?? []).map((e) => [e.id, { ...e, updatedAt: ts }])
      );
      const nextExistingEntries =
        updatesById.size > 0
          ? state.entries.map((e) => updatesById.get(e.id) ?? e)
          : state.entries;
      return {
        ...state,
        projects: [...state.projects, ...action.payload.projectsToAdd],
        entries: [...action.payload.entriesToAdd, ...nextExistingEntries],
        settings:
          customPlatforms !== state.settings.customPlatforms
            ? { ...state.settings, customPlatforms }
            : state.settings,
      };
    }
    case "REPLACE_STATE":
      return action.payload;
    default:
      return state;
  }
}

type LegacyRawState = Omit<Partial<AppState>, "settings"> & {
  platforms?: Array<Partial<Project> & { id: string; name: string }>;
  entries?: Array<Partial<WorkEntry> & { platformId?: string }>;
  timer?: (Partial<ActiveTimer> & { platformId?: string }) | null;
  settings?: Partial<UserSettings>;
};

function normalizeState(raw: LegacyRawState, fallbackSetupCompleted: boolean): AppState {
  const base = createEmptyState();
  const rawSettings = (raw.settings ?? {}) as Partial<UserSettings>;
  const rawProjects = Array.isArray(raw.projects)
    ? raw.projects
    : Array.isArray(raw.platforms)
    ? raw.platforms
    : [];
  const projects: Project[] = rawProjects.map((p) => {
    const createdAt = p.createdAt ?? new Date().toISOString();
    return {
      id: p.id,
      name: p.name,
      platform: typeof p.platform === "string" && p.platform.trim() ? p.platform.trim() : p.name,
      sector: p.sector ?? "Other",
      billingType: p.billingType ?? "hourly",
      defaultRate: p.defaultRate ?? 0,
      feePercent: p.feePercent ?? 0,
      payoutCycle: p.payoutCycle ?? "manual",
      color: p.color ?? "lavender",
      currency:
        p.currency === "USD" || p.currency === "EUR" || p.currency === "GBP" || p.currency === "TRY"
          ? p.currency
          : undefined,
      portalUrl: p.portalUrl,
      status: p.status ?? "active",
      createdAt,
      updatedAt: p.updatedAt ?? createdAt,
    };
  });

  const rawEntries = Array.isArray(raw.entries) ? raw.entries : [];
  const entries: WorkEntry[] = rawEntries.map((e) => {
    const { platformId: legacyPlatformId, ...rest } = e as WorkEntry & { platformId?: string };
    const createdAt = rest.createdAt ?? new Date().toISOString();
    return {
      ...rest,
      projectId: rest.projectId ?? legacyPlatformId ?? "",
      createdAt,
      updatedAt: rest.updatedAt ?? createdAt,
    };
  });

  const rawTodos = Array.isArray(raw.todos) ? raw.todos : [];
  const todos: TodoItem[] = rawTodos
    .filter((t): t is TodoItem => Boolean(t && typeof t.id === "string" && typeof t.title === "string"))
    .map((t) => {
      const createdAt = t.createdAt ?? new Date().toISOString();
      return {
        id: t.id,
        title: t.title,
        completed: Boolean(t.completed),
        priority: t.priority === "low" || t.priority === "high" ? t.priority : "medium",
        dueDate: t.dueDate || undefined,
        projectId: t.projectId || undefined,
        createdAt,
        updatedAt: t.updatedAt ?? createdAt,
      };
    });

  const rawNotes = Array.isArray(raw.notes) ? raw.notes : [];
  const notes: NoteItem[] = rawNotes
    .filter((n): n is NoteItem => Boolean(n && typeof n.id === "string"))
    .map((n) => {
      const createdAt = n.createdAt ?? new Date().toISOString();
      return {
        id: n.id,
        title: typeof n.title === "string" ? n.title : "",
        content: typeof n.content === "string" ? n.content : "",
        projectId: n.projectId || undefined,
        tags: Array.isArray(n.tags)
          ? n.tags.filter((tag): tag is string => typeof tag === "string" && Boolean(tag.trim()))
          : [],
        pinned: Boolean(n.pinned),
        createdAt,
        updatedAt: n.updatedAt ?? createdAt,
      };
    });

  const rawChats = Array.isArray(raw.chatSessions) ? raw.chatSessions : [];
  const chatSessions: ChatSession[] = rawChats
    .filter((c): c is ChatSession => Boolean(c && typeof c.id === "string" && Array.isArray(c.messages)))
    .map((c) => {
      const createdAt = c.createdAt ?? new Date().toISOString();
      return {
        id: c.id,
        title: typeof c.title === "string" && c.title.trim() ? c.title : "New Chat",
        messages: c.messages,
        createdAt,
        updatedAt: c.updatedAt ?? createdAt,
      };
    });

  const rawRecurring = Array.isArray(raw.recurringRules) ? raw.recurringRules : [];
  const recurringRules: RecurringRule[] = rawRecurring
    .filter((r): r is RecurringRule => Boolean(r && typeof r.id === "string" && typeof r.title === "string"))
    .map((r) => {
      const createdAt = r.createdAt ?? new Date().toISOString();
      return {
        ...r,
        kind: r.kind === "todo" ? "todo" : "entry",
        frequency: r.frequency === "weekly" || r.frequency === "biweekly" ? r.frequency : "monthly",
        active: Boolean(r.active),
        createdAt,
        updatedAt: r.updatedAt ?? createdAt,
      };
    });

  const rawExpenses = Array.isArray(raw.expenses) ? raw.expenses : [];
  const expenses: ExpenseItem[] = rawExpenses
    .filter((x): x is ExpenseItem => Boolean(x && typeof x.id === "string" && typeof x.title === "string"))
    .map((x) => {
      const createdAt = x.createdAt ?? new Date().toISOString();
      return {
        ...x,
        amount: Math.max(0, Number(x.amount) || 0),
        currency:
          x.currency === "EUR" || x.currency === "GBP" || x.currency === "TRY" ? x.currency : "USD",
        deductible: Boolean(x.deductible),
        createdAt,
        updatedAt: x.updatedAt ?? createdAt,
      };
    });

  let timer: ActiveTimer | null = null;
  if (raw.timer && typeof raw.timer === "object") {
    const { platformId: legacyTimerPlatformId, ...restTimer } = raw.timer as ActiveTimer & {
      platformId?: string;
    };
    const resolvedProjectId = restTimer.projectId ?? legacyTimerPlatformId ?? "";
    if (resolvedProjectId) {
      timer = {
        projectId: resolvedProjectId,
        title: restTimer.title ?? "Focused Session",
        rate: restTimer.rate ?? 0,
        startedAt: restTimer.startedAt ?? null,
        accumulatedMs: restTimer.accumulatedMs ?? 0,
        running: Boolean(restTimer.running),
      };
    }
  }

  let customPlatforms: string[] = [];
  if (Array.isArray(rawSettings.customPlatforms)) {
    for (const item of rawSettings.customPlatforms) {
      if (typeof item === "string") {
        customPlatforms = mergeCustomPlatform(customPlatforms, item);
      }
    }
  }
  for (const p of projects) {
    customPlatforms = mergeCustomPlatform(customPlatforms, p.platform);
  }

  return {
    projects,
    entries,
    todos,
    notes,
    chatSessions,
    recurringRules,
    expenses,
    timer,
    timerUpdatedAt: typeof raw.timerUpdatedAt === "string" ? raw.timerUpdatedAt : null,
    settings: {
      ...base.settings,
      ...rawSettings,
      taxRatePercent:
        typeof rawSettings.taxRatePercent === "number"
          ? Math.min(60, Math.max(0, rawSettings.taxRatePercent))
          : 0,
      theme: isValidTheme(rawSettings.theme) ? rawSettings.theme : "obsidian",
      ai: {
        ...DEFAULT_AI_SETTINGS,
        ...(rawSettings.ai ?? {}),
      },
      customPlatforms,
    },
    setupCompleted:
      typeof raw.setupCompleted === "boolean" ? raw.setupCompleted : fallbackSetupCompleted,
  };
}

function getSyncMetaKey(storageKey: string): string {
  return `${storageKey}_sync_meta`;
}

function loadSyncMeta(storageKey: string): SyncMeta {
  try {
    const raw = localStorage.getItem(getSyncMetaKey(storageKey));
    if (!raw) return { revision: 0, dirty: false, baseSnapshot: null };
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    return {
      revision: typeof parsed.revision === "number" ? parsed.revision : 0,
      dirty: Boolean(parsed.dirty),
      baseSnapshot: parsed.baseSnapshot
        ? normalizeState(parsed.baseSnapshot as LegacyRawState, false)
        : null,
    };
  } catch {
    return { revision: 0, dirty: false, baseSnapshot: null };
  }
}

function saveSyncMeta(storageKey: string, meta: SyncMeta): void {
  try {
    localStorage.setItem(getSyncMetaKey(storageKey), JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function loadInitialState(
  storageKey: string,
  accountProfile?: { name: string; email: string } | null
): AppState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as LegacyRawState;
      if (
        parsed &&
        (Array.isArray(parsed.projects) || Array.isArray(parsed.platforms)) &&
        Array.isArray(parsed.entries) &&
        parsed.settings
      ) {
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

function toWorkspacePayload(
  snapshot: AppState,
  baseRevision: number
): WorkspacePayload {
  return {
    projects: snapshot.projects,
    entries: snapshot.entries,
    todos: snapshot.todos ?? [],
    notes: snapshot.notes ?? [],
    chatSessions: snapshot.chatSessions ?? [],
    recurringRules: snapshot.recurringRules ?? [],
    expenses: snapshot.expenses ?? [],
    timer: snapshot.timer,
    timerUpdatedAt: snapshot.timerUpdatedAt ?? null,
    settings: {
      currency: snapshot.settings.currency,
      monthlyGoal: snapshot.settings.monthlyGoal,
      weeklyHoursGoal: snapshot.settings.weeklyHoursGoal,
      taxRatePercent: snapshot.settings.taxRatePercent ?? 0,
      theme: snapshot.settings.theme,
      ai: snapshot.settings.ai, // encrypted at rest on server with AES-256-GCM
      customPlatforms: snapshot.settings.customPlatforms ?? [],
    },
    setupCompleted: snapshot.setupCompleted,
    baseRevision: baseRevision > 0 ? baseRevision : undefined,
  };
}

interface AppContextValue {
  state: AppState;
  syncStatus: SyncStatus;
  fxRates: Record<CurrencyCode, number>;
  fxUpdatedAt: string | null;
  refreshFxRates: () => Promise<void>;
  addProject: (p: Omit<Project, "id" | "createdAt" | "updatedAt">) => void;
  updateProject: (p: Project) => void;
  deleteProject: (id: string) => void;
  addEntry: (
    e: Omit<
      WorkEntry,
      "id" | "createdAt" | "updatedAt" | "grossAmount" | "feeAmount" | "netAmount"
    >
  ) => void;
  updateEntry: (e: WorkEntry) => void;
  deleteEntry: (id: string) => void;
  setEntryStatus: (id: string, status: WorkStatus) => void;
  addTodo: (input: { title: string; priority: TodoPriority; dueDate?: string; projectId?: string }) => void;
  updateTodo: (todo: TodoItem) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  clearCompletedTodos: () => void;
  addNote: (input: { title?: string; content?: string; projectId?: string; tags?: string[] }) => void;
  updateNote: (note: NoteItem) => void;
  togglePinNote: (id: string) => void;
  deleteNote: (id: string) => void;
  upsertChatSession: (session: ChatSession) => void;
  renameChatSession: (id: string, title: string) => void;
  deleteChatSession: (id: string) => void;
  addRecurringRule: (rule: Omit<RecurringRule, "id" | "createdAt" | "updatedAt">) => void;
  toggleRecurringRule: (id: string) => void;
  deleteRecurringRule: (id: string) => void;
  addExpense: (expense: Omit<ExpenseItem, "id" | "createdAt" | "updatedAt">) => void;
  updateExpense: (expense: ExpenseItem) => void;
  deleteExpense: (id: string) => void;
  startTimer: (projectId: string, title: string, rate: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  updateTimerMeta: (meta: { projectId?: string; title?: string; rate?: number }) => void;
  trimTimerMs: (ms: number) => void;
  stopAndSaveTimer: () => void;
  discardTimer: () => void;
  updateSettings: (partial: Partial<UserSettings>) => void;
  completeSetup: () => void;
  resetSetup: () => void;
  importExtractedData: (
    items: ExtractedImportItem[],
    resolutions?: ImportResolutionMap
  ) => {
    addedEntries: number;
    updatedEntries: number;
    skippedEntries: number;
    addedProjects: number;
  };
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
      if (localKey && !initial.settings.ai.apiKey) {
        initial.settings.ai.apiKey = localKey;
      }
      if ((initial.chatSessions?.length ?? 0) === 0) {
        const legacyChats = loadChatSessions(accountId);
        if (legacyChats.length > 0) {
          initial.chatSessions = legacyChats;
        }
      }
    }
    return initial;
  });

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    cloudSyncEnabled ? "syncing" : "idle"
  );
  const [fxState, setFxState] = useState(() => loadCachedFxRates());

  const refreshFxRates = useCallback(async () => {
    const next = await fetchLiveFxRates();
    if (mountedRef.current) setFxState(next);
  }, []);

  useEffect(() => {
    if (isFxCacheStale(fxState.updatedAt)) {
      void refreshFxRates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialMeta = useMemo(() => loadSyncMeta(storageKey), [storageKey]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const profileName = accountProfile?.name;
  const profileEmail = accountProfile?.email;

  const hydratedRef = useRef(!cloudSyncEnabled);
  const skipNextPushRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);
  const isPullingRef = useRef(false);
  const isPushingRef = useRef(false);
  const revisionRef = useRef<number>(initialMeta.revision);
  const dirtyRef = useRef<boolean>(initialMeta.dirty);
  const baseSnapshotRef = useRef<AppState | null>(initialMeta.baseSnapshot);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const persistMeta = useCallback(() => {
    saveSyncMeta(storageKey, {
      revision: revisionRef.current,
      dirty: dirtyRef.current,
      baseSnapshot: baseSnapshotRef.current,
    });
  }, [storageKey]);

  const normalizeRemotePayload = useCallback(
    (remote: Partial<WorkspacePayload>): AppState => {
      const normalized = normalizeState(
        {
          projects: remote.projects ?? remote.platforms,
          entries: remote.entries,
          todos: remote.todos,
          notes: remote.notes,
          chatSessions: remote.chatSessions,
          recurringRules: remote.recurringRules,
          expenses: remote.expenses,
          timer: remote.timer,
          timerUpdatedAt: remote.timerUpdatedAt ?? null,
          settings: {
            ...remote.settings,
            name: profileName ?? stateRef.current.settings.name,
            email: profileEmail ?? stateRef.current.settings.email,
            ai: {
              ...DEFAULT_AI_SETTINGS,
              ...(remote.settings?.ai ?? {}),
            },
          },
          setupCompleted: remote.setupCompleted,
        },
        false
      );
      return normalized;
    },
    [profileName, profileEmail]
  );

  // Persist local cache immediately for instant speed (AI key also cached locally)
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

  const pushToCloud = useCallback(
    async (snapshotToPush?: AppState, conflictAttempt = 0): Promise<void> => {
      if (!cloudSyncEnabled || !hydratedRef.current) return;
      if (isPushingRef.current && conflictAttempt === 0) return;

      const snapshot = snapshotToPush ?? stateRef.current;
      isPushingRef.current = true;
      if (mountedRef.current) setSyncStatus("syncing");

      try {
        const res = await api.saveWorkspace(toWorkspacePayload(snapshot, revisionRef.current));
        revisionRef.current = res.revision;
        baseSnapshotRef.current = snapshot;
        // Only clear dirty if no newer edits happened during the request
        if (stateRef.current === snapshot) {
          dirtyRef.current = false;
        }
        persistMeta();
        if (mountedRef.current) {
          setSyncStatus(dirtyRef.current ? "syncing" : "synced");
        }
      } catch (err) {
        if (err instanceof WorkspaceConflictError && conflictAttempt < 2) {
          const remoteState = normalizeRemotePayload(err.workspace);
          const remoteRev = Math.max(1, Number(err.workspace.revision) || revisionRef.current);
          const merged = mergeWorkspaceStates(
            baseSnapshotRef.current,
            stateRef.current,
            remoteState
          );
          revisionRef.current = remoteRev;
          baseSnapshotRef.current = remoteState;
          dirtyRef.current = true;
          persistMeta();

          skipNextPushRef.current = true;
          dispatch({ type: "REPLACE_STATE", payload: merged });
          isPushingRef.current = false;
          await pushToCloud(merged, conflictAttempt + 1);
          return;
        }

        dirtyRef.current = true;
        persistMeta();
        if (mountedRef.current) setSyncStatus("offline");
      } finally {
        isPushingRef.current = false;
      }
    },
    [cloudSyncEnabled, normalizeRemotePayload, persistMeta]
  );

  const pullFromCloud = useCallback(
    async (forceFull = false): Promise<void> => {
      if (!cloudSyncEnabled || isPullingRef.current || isPushingRef.current) return;
      isPullingRef.current = true;

      try {
        const sinceRev =
          !forceFull && !dirtyRef.current && revisionRef.current > 0
            ? revisionRef.current
            : undefined;
        const remote = await api.getWorkspace(sinceRev);
        if (!mountedRef.current) return;

        if (remote.unchanged) {
          if (hydratedRef.current && !dirtyRef.current) {
            setSyncStatus("synced");
          }
          return;
        }

        const remoteState = normalizeRemotePayload(remote);
        const remoteRev = Math.max(1, Number(remote.revision) || 1);

        // One-time migration: preserve pre-existing local AI key & legacy chats if cloud doesn't have them yet
        const preLocalKey = accountId ? loadLocalAiKey(accountId) : "";
        let needsMigrationPush = false;
        if (preLocalKey && !remoteState.settings.ai.apiKey) {
          remoteState.settings.ai.apiKey = preLocalKey;
          needsMigrationPush = true;
        }
        if (accountId && remoteState.chatSessions.length === 0) {
          const legacyChats = loadChatSessions(accountId);
          if (legacyChats.length > 0) {
            remoteState.chatSessions = legacyChats;
            needsMigrationPush = true;
          }
        }

        const shouldMerge = dirtyRef.current;
        if (shouldMerge) {
          const merged = mergeWorkspaceStates(
            baseSnapshotRef.current,
            stateRef.current,
            remoteState
          );
          revisionRef.current = remoteRev;
          baseSnapshotRef.current = remoteState;
          hydratedRef.current = true;
          dirtyRef.current = true;
          persistMeta();

          skipNextPushRef.current = true;
          dispatch({ type: "REPLACE_STATE", payload: merged });
          await pushToCloud(merged);
        } else {
          revisionRef.current = remoteRev;
          baseSnapshotRef.current = remoteState;
          hydratedRef.current = true;
          dirtyRef.current = needsMigrationPush;
          persistMeta();

          skipNextPushRef.current = true;
          dispatch({ type: "REPLACE_STATE", payload: remoteState });
          if (needsMigrationPush) {
            await pushToCloud(remoteState);
          } else {
            setSyncStatus("synced");
          }
        }
      } catch {
        if (mountedRef.current) {
          hydratedRef.current = true;
          setSyncStatus("offline");
        }
      } finally {
        isPullingRef.current = false;
      }
    },
    [cloudSyncEnabled, accountId, normalizeRemotePayload, persistMeta, pushToCloud]
  );

  // Initial pull on mount + reset hydration state on workspace switch
  useEffect(() => {
    if (!cloudSyncEnabled) {
      hydratedRef.current = true;
      setSyncStatus("idle");
      return;
    }

    setSyncStatus("syncing");
    void pullFromCloud(true);
    // Run once per mounted account workspace
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudSyncEnabled, storageKey]);

  // Live multi-device sync listeners (focus, tab visibility, reconnect, 15s poll)
  useEffect(() => {
    if (!cloudSyncEnabled) return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void pullFromCloud(false);
      }
    };
    const handleFocus = () => {
      void pullFromCloud(false);
    };
    const handleOnline = () => {
      if (dirtyRef.current) {
        void pushToCloud(stateRef.current);
      } else {
        void pullFromCloud(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void pullFromCloud(false);
      }
    }, SYNC_POLL_INTERVAL_MS);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
      window.clearInterval(intervalId);
    };
  }, [cloudSyncEnabled, pullFromCloud, pushToCloud]);

  // Debounced cloud push on local edits
  useEffect(() => {
    if (!cloudSyncEnabled || !hydratedRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    dirtyRef.current = true;
    persistMeta();

    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
    }

    setSyncStatus("syncing");
    pushTimerRef.current = window.setTimeout(() => {
      void pushToCloud(stateRef.current);
    }, 650);

    return () => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
  }, [state, cloudSyncEnabled, persistMeta, pushToCloud]);

  useEffect(() => {
    const theme = isValidTheme(state.settings.theme) ? state.settings.theme : "obsidian";
    applyDocumentTheme(theme);
    saveLastTheme(theme);
  }, [state.settings.theme]);

  useEffect(() => {
    if (!profileName || !profileEmail) return;
    if (state.settings.name !== profileName || state.settings.email !== profileEmail) {
      dispatch({
        type: "UPDATE_SETTINGS",
        payload: { name: profileName, email: profileEmail },
      });
    }
  }, [profileName, profileEmail, state.settings.name, state.settings.email]);

  // Run due recurring rules automatically once per mount/hydration
  useEffect(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const rules = state.recurringRules ?? [];
    if (rules.length === 0) return;
    if (!rules.some((r) => r.active && r.nextRunDate <= todayIso)) return;
    if (cloudSyncEnabled && !hydratedRef.current) return;

    const result = processDueRecurringRules(rules, state.projects, todayIso);
    if (result.generatedCount > 0) {
      dispatch({
        type: "APPLY_DUE_RECURRING",
        payload: {
          updatedRules: result.updatedRules,
          newEntries: result.newEntries,
          newTodos: result.newTodos,
        },
      });
      dispatchAppNotification({
        title: "Recurring Items Generated",
        body: `Created ${result.generatedCount} scheduled ${
          result.generatedCount === 1 ? "item" : "items"
        }.`,
        tone: "info",
        dedupeKey: `recurring-${todayIso}`,
      });
    }
  }, [state.recurringRules, state.projects, cloudSyncEnabled]);

  const stopAndSaveTimer = useCallback(() => {
    dispatch({ type: "STOP_AND_SAVE_TIMER" });
  }, []);

  const importExtractedData = useCallback(
    (items: ExtractedImportItem[], resolutions?: ImportResolutionMap) => {
      const current = stateRef.current;
      const selected = items.filter((item) => item.selected);
      if (selected.length === 0) {
        return { addedEntries: 0, updatedEntries: 0, skippedEntries: 0, addedProjects: 0 };
      }

      const activeItems = selected.filter((item) => resolutions?.[item.id]?.action !== "skip");
      const skippedEntries = selected.length - activeItems.length;
      if (activeItems.length === 0) {
        return { addedEntries: 0, updatedEntries: 0, skippedEntries, addedProjects: 0 };
      }

      const existingByName = new Map(
        current.projects.map((p) => [p.name.trim().toLowerCase(), p])
      );
      const existingEntryMap = new Map(current.entries.map((e) => [e.id, e]));
      const projectsToAdd: Project[] = [];
      const now = nowIso();

      for (const item of activeItems) {
        if (item.projectId && current.projects.some((p) => p.id === item.projectId)) {
          continue;
        }
        const cleanName = item.projectName.trim() || "Other";
        const key = cleanName.toLowerCase();
        if (existingByName.has(key)) continue;

        const preset = PROJECT_PRESETS.find((p) => p.name.toLowerCase() === key);
        const color =
          preset?.color ??
          COLOR_CYCLE[(current.projects.length + projectsToAdd.length) % COLOR_CYCLE.length];
        const nextProject: Project = {
          id: uid("prj"),
          name: preset?.name ?? cleanName,
          platform: item.platform.trim() || preset?.platform || cleanName,
          sector: preset?.sector ?? item.sector ?? "Other",
          billingType: preset?.billingType ?? "hourly",
          defaultRate: preset?.defaultRate ?? (item.rate > 0 ? item.rate : 0),
          feePercent: preset?.feePercent ?? 0,
          payoutCycle: preset?.payoutCycle ?? "manual",
          color,
          portalUrl: preset?.portalUrl || undefined,
          status: "active",
          createdAt: now,
          updatedAt: now,
        };
        existingByName.set(key, nextProject);
        projectsToAdd.push(nextProject);
      }

      const allProjects = [...current.projects, ...projectsToAdd];
      const entriesToAdd: WorkEntry[] = [];
      const entriesToUpdate: WorkEntry[] = [];

      for (const item of activeItems) {
        let resolvedId = item.projectId;
        if (!resolvedId || !allProjects.some((p) => p.id === resolvedId)) {
          const key = (item.projectName.trim() || "Other").toLowerCase();
          resolvedId = existingByName.get(key)?.id ?? allProjects[0]?.id ?? "";
        }
        const entryInput = {
          projectId: resolvedId,
          title: item.title.trim() || "Imported Earnings",
          date: item.date || now.slice(0, 10),
          hours: Math.max(0, Number(item.hours) || 0),
          quantity: Math.max(0, Number(item.quantity) || 1),
          rate: Math.max(0, Number(item.rate) || 0),
          status: item.status,
        };
        const amounts = calcAmounts(entryInput, allProjects);
        const res = resolutions?.[item.id];
        if (res?.action === "replace" && existingEntryMap.has(res.existingEntryId)) {
          const existing = existingEntryMap.get(res.existingEntryId)!;
          entriesToUpdate.push({
            ...existing,
            ...entryInput,
            ...amounts,
            paidAt:
              entryInput.status === "paid"
                ? existing.paidAt ?? entryInput.date
                : undefined,
            updatedAt: now,
          });
        } else {
          entriesToAdd.push({
            ...entryInput,
            ...amounts,
            id: uid("ent"),
            paidAt: entryInput.status === "paid" ? entryInput.date : undefined,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      dispatch({
        type: "IMPORT_EXTRACTED_DATA",
        payload: { projectsToAdd, entriesToAdd, entriesToUpdate },
      });

      return {
        addedEntries: entriesToAdd.length,
        updatedEntries: entriesToUpdate.length,
        skippedEntries,
        addedProjects: projectsToAdd.length,
      };
    },
    []
  );

  const importJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as LegacyRawState;
        if (
          parsed &&
          (Array.isArray(parsed.projects) || Array.isArray(parsed.platforms)) &&
          Array.isArray(parsed.entries) &&
          parsed.settings
        ) {
          const next = normalizeState({ ...parsed, timer: null, timerUpdatedAt: nowIso() }, true);
          if (profileName && profileEmail) {
            next.settings.name = profileName;
            next.settings.email = profileEmail;
          }
          dispatch({ type: "REPLACE_STATE", payload: next });
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [profileName, profileEmail]
  );

  const clearAllData = useCallback(() => {
    const empty = createEmptyState();
    empty.timerUpdatedAt = nowIso();
    if (profileName && profileEmail) {
      empty.settings.name = profileName;
      empty.settings.email = profileEmail;
    }
    dispatch({ type: "REPLACE_STATE", payload: empty });
  }, [profileName, profileEmail]);

  const addProject = useCallback(
    (p: Omit<Project, "id" | "createdAt" | "updatedAt">) =>
      dispatch({ type: "ADD_PROJECT", payload: p }),
    []
  );
  const updateProject = useCallback((p: Project) => dispatch({ type: "UPDATE_PROJECT", payload: p }), []);
  const deleteProject = useCallback((id: string) => dispatch({ type: "DELETE_PROJECT", payload: id }), []);
  const addEntry = useCallback(
    (
      e: Omit<
        WorkEntry,
        "id" | "createdAt" | "updatedAt" | "grossAmount" | "feeAmount" | "netAmount"
      >
    ) => dispatch({ type: "ADD_ENTRY", payload: e }),
    []
  );
  const updateEntry = useCallback((e: WorkEntry) => dispatch({ type: "UPDATE_ENTRY", payload: e }), []);
  const deleteEntry = useCallback((id: string) => dispatch({ type: "DELETE_ENTRY", payload: id }), []);
  const setEntryStatus = useCallback(
    (id: string, status: WorkStatus) => dispatch({ type: "SET_ENTRY_STATUS", payload: { id, status } }),
    []
  );
  const addTodo = useCallback(
    (input: { title: string; priority: TodoPriority; dueDate?: string; projectId?: string }) =>
      dispatch({ type: "ADD_TODO", payload: input }),
    []
  );
  const updateTodo = useCallback((todo: TodoItem) => dispatch({ type: "UPDATE_TODO", payload: todo }), []);
  const toggleTodo = useCallback((id: string) => dispatch({ type: "TOGGLE_TODO", payload: id }), []);
  const deleteTodo = useCallback((id: string) => dispatch({ type: "DELETE_TODO", payload: id }), []);
  const clearCompletedTodos = useCallback(() => dispatch({ type: "CLEAR_COMPLETED_TODOS" }), []);
  const addNote = useCallback(
    (input: { title?: string; content?: string; projectId?: string; tags?: string[] }) =>
      dispatch({ type: "ADD_NOTE", payload: input }),
    []
  );
  const updateNote = useCallback((note: NoteItem) => dispatch({ type: "UPDATE_NOTE", payload: note }), []);
  const togglePinNote = useCallback((id: string) => dispatch({ type: "TOGGLE_PIN_NOTE", payload: id }), []);
  const deleteNote = useCallback((id: string) => dispatch({ type: "DELETE_NOTE", payload: id }), []);
  const upsertChatSession = useCallback(
    (session: ChatSession) => dispatch({ type: "UPSERT_CHAT_SESSION", payload: session }),
    []
  );
  const renameChatSession = useCallback(
    (id: string, title: string) => dispatch({ type: "RENAME_CHAT_SESSION", payload: { id, title } }),
    []
  );
  const deleteChatSession = useCallback(
    (id: string) => dispatch({ type: "DELETE_CHAT_SESSION", payload: id }),
    []
  );
  const addRecurringRule = useCallback(
    (rule: Omit<RecurringRule, "id" | "createdAt" | "updatedAt">) =>
      dispatch({ type: "ADD_RECURRING_RULE", payload: rule }),
    []
  );
  const toggleRecurringRule = useCallback(
    (id: string) => dispatch({ type: "TOGGLE_RECURRING_RULE", payload: id }),
    []
  );
  const deleteRecurringRule = useCallback(
    (id: string) => dispatch({ type: "DELETE_RECURRING_RULE", payload: id }),
    []
  );
  const addExpense = useCallback(
    (expense: Omit<ExpenseItem, "id" | "createdAt" | "updatedAt">) =>
      dispatch({ type: "ADD_EXPENSE", payload: expense }),
    []
  );
  const updateExpense = useCallback(
    (expense: ExpenseItem) => dispatch({ type: "UPDATE_EXPENSE", payload: expense }),
    []
  );
  const deleteExpense = useCallback(
    (id: string) => dispatch({ type: "DELETE_EXPENSE", payload: id }),
    []
  );
  const startTimer = useCallback(
    (projectId: string, title: string, rate: number) =>
      dispatch({ type: "START_TIMER", payload: { projectId, title, rate } }),
    []
  );
  const pauseTimer = useCallback(() => dispatch({ type: "PAUSE_TIMER" }), []);
  const resumeTimer = useCallback(() => dispatch({ type: "RESUME_TIMER" }), []);
  const updateTimerMeta = useCallback(
    (meta: { projectId?: string; title?: string; rate?: number }) =>
      dispatch({ type: "UPDATE_TIMER_META", payload: meta }),
    []
  );
  const trimTimerMs = useCallback(
    (ms: number) => dispatch({ type: "TRIM_TIMER_MS", payload: ms }),
    []
  );
  const discardTimer = useCallback(() => dispatch({ type: "DISCARD_TIMER" }), []);
  const updateSettings = useCallback(
    (partial: Partial<UserSettings>) => dispatch({ type: "UPDATE_SETTINGS", payload: partial }),
    []
  );
  const completeSetup = useCallback(() => dispatch({ type: "COMPLETE_SETUP" }), []);
  const resetSetup = useCallback(() => dispatch({ type: "RESET_SETUP" }), []);
  const loadSampleData = useCallback(
    () => dispatch({ type: "REPLACE_STATE", payload: createSeedState() }),
    []
  );

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      syncStatus,
      fxRates: fxState.rates,
      fxUpdatedAt: fxState.updatedAt,
      refreshFxRates,
      addProject,
      updateProject,
      deleteProject,
      addEntry,
      updateEntry,
      deleteEntry,
      setEntryStatus,
      addTodo,
      updateTodo,
      toggleTodo,
      deleteTodo,
      clearCompletedTodos,
      addNote,
      updateNote,
      togglePinNote,
      deleteNote,
      upsertChatSession,
      renameChatSession,
      deleteChatSession,
      addRecurringRule,
      toggleRecurringRule,
      deleteRecurringRule,
      addExpense,
      updateExpense,
      deleteExpense,
      startTimer,
      pauseTimer,
      resumeTimer,
      updateTimerMeta,
      trimTimerMs,
      stopAndSaveTimer,
      discardTimer,
      updateSettings,
      completeSetup,
      resetSetup,
      importExtractedData,
      importJson,
      loadSampleData,
      clearAllData,
    }),
    [
      state,
      syncStatus,
      fxState.rates,
      fxState.updatedAt,
      refreshFxRates,
      addProject,
      updateProject,
      deleteProject,
      addEntry,
      updateEntry,
      deleteEntry,
      setEntryStatus,
      addTodo,
      updateTodo,
      toggleTodo,
      deleteTodo,
      clearCompletedTodos,
      addNote,
      updateNote,
      togglePinNote,
      deleteNote,
      upsertChatSession,
      renameChatSession,
      deleteChatSession,
      addRecurringRule,
      toggleRecurringRule,
      deleteRecurringRule,
      addExpense,
      updateExpense,
      deleteExpense,
      startTimer,
      pauseTimer,
      resumeTimer,
      updateTimerMeta,
      trimTimerMs,
      stopAndSaveTimer,
      discardTimer,
      updateSettings,
      completeSetup,
      resetSetup,
      importExtractedData,
      importJson,
      loadSampleData,
      clearAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
