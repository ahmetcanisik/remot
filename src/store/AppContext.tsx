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
  type ExtractedImportItem,
  type Project,
  type ProjectColor,
  type SyncStatus,
  type UserSettings,
  type WorkEntry,
  type WorkStatus,
} from "../types";
import type { ImportResolutionMap } from "../lib/importDuplicates";
import { createEmptyState, createSeedState, DEFAULT_AI_SETTINGS, PROJECT_PRESETS } from "../data/seed";
import { api } from "../lib/api";
import {
  LEGACY_STATE_KEY,
  loadLocalAiKey,
  saveLastTheme,
  saveLocalAiKey,
} from "../lib/auth";

const COLOR_CYCLE: ProjectColor[] = ["lavender", "charcoal", "lime", "indigo", "slate", "emerald"];

type Action =
  | { type: "ADD_PROJECT"; payload: Omit<Project, "id" | "createdAt"> }
  | { type: "UPDATE_PROJECT"; payload: Project }
  | { type: "DELETE_PROJECT"; payload: string }
  | { type: "ADD_ENTRY"; payload: Omit<WorkEntry, "id" | "createdAt" | "grossAmount" | "feeAmount" | "netAmount"> }
  | { type: "UPDATE_ENTRY"; payload: WorkEntry }
  | { type: "DELETE_ENTRY"; payload: string }
  | { type: "SET_ENTRY_STATUS"; payload: { id: string; status: WorkStatus } }
  | { type: "START_TIMER"; payload: { projectId: string; title: string; rate: number } }
  | { type: "PAUSE_TIMER" }
  | { type: "RESUME_TIMER" }
  | { type: "UPDATE_TIMER_META"; payload: { projectId?: string; title?: string; rate?: number } }
  | { type: "DISCARD_TIMER" }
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

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "ADD_PROJECT": {
      const next: Project = {
        ...action.payload,
        id: uid("prj"),
        createdAt: new Date().toISOString(),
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
      const projects = state.projects.map((p) => (p.id === action.payload.id ? action.payload : p));
      const customPlatforms = mergeCustomPlatform(
        state.settings.customPlatforms,
        action.payload.platform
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
      return {
        ...state,
        projects: state.projects.filter((p) => p.id !== action.payload),
        entries: state.entries.filter((e) => e.projectId !== action.payload),
        timer: state.timer?.projectId === action.payload ? null : state.timer,
      };
    }
    case "ADD_ENTRY": {
      const amounts = calcAmounts(action.payload, state.projects);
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
      const amounts = calcAmounts(action.payload, state.projects);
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
        projectId: action.payload.projectId,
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
    case "IMPORT_EXTRACTED_DATA": {
      let customPlatforms = state.settings.customPlatforms ?? [];
      for (const p of action.payload.projectsToAdd) {
        customPlatforms = mergeCustomPlatform(customPlatforms, p.platform);
      }
      const updatesById = new Map(
        (action.payload.entriesToUpdate ?? []).map((e) => [e.id, e])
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

type LegacyRawState = Partial<AppState> & {
  platforms?: Array<Partial<Project> & { id: string; name: string }>;
  entries?: Array<Partial<WorkEntry> & { platformId?: string }>;
  timer?: (Partial<ActiveTimer> & { platformId?: string }) | null;
};

function normalizeState(raw: LegacyRawState, fallbackSetupCompleted: boolean): AppState {
  const base = createEmptyState();
  const rawSettings = (raw.settings ?? {}) as Partial<UserSettings>;
  const rawProjects = Array.isArray(raw.projects)
    ? raw.projects
    : Array.isArray(raw.platforms)
    ? raw.platforms
    : [];
  const projects: Project[] = rawProjects.map((p) => ({
    id: p.id,
    name: p.name,
    platform: typeof p.platform === "string" && p.platform.trim() ? p.platform.trim() : p.name,
    sector: p.sector ?? "Other",
    billingType: p.billingType ?? "hourly",
    defaultRate: p.defaultRate ?? 0,
    feePercent: p.feePercent ?? 0,
    payoutCycle: p.payoutCycle ?? "manual",
    color: p.color ?? "lavender",
    portalUrl: p.portalUrl,
    status: p.status ?? "active",
    createdAt: p.createdAt ?? new Date().toISOString(),
  }));

  const rawEntries = Array.isArray(raw.entries) ? raw.entries : [];
  const entries: WorkEntry[] = rawEntries.map((e) => {
    const { platformId: legacyPlatformId, ...rest } = e as WorkEntry & { platformId?: string };
    return {
      ...rest,
      projectId: rest.projectId ?? legacyPlatformId ?? "",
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
    timer,
    settings: {
      ...base.settings,
      ...rawSettings,
      theme:
        rawSettings.theme === "nordic" || rawSettings.theme === "dark"
          ? rawSettings.theme
          : "obsidian",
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

export function getTimerElapsedMs(timer: ActiveTimer | null): number {
  if (!timer) return 0;
  return timer.accumulatedMs + (timer.running && timer.startedAt ? Date.now() - timer.startedAt : 0);
}

interface AppContextValue {
  state: AppState;
  syncStatus: SyncStatus;
  addProject: (p: Omit<Project, "id" | "createdAt">) => void;
  updateProject: (p: Project) => void;
  deleteProject: (id: string) => void;
  addEntry: (e: Omit<WorkEntry, "id" | "createdAt" | "grossAmount" | "feeAmount" | "netAmount">) => void;
  updateEntry: (e: WorkEntry) => void;
  deleteEntry: (id: string) => void;
  setEntryStatus: (id: string, status: WorkStatus) => void;
  startTimer: (projectId: string, title: string, rate: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  updateTimerMeta: (meta: { projectId?: string; title?: string; rate?: number }) => void;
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
            projects: remote.projects ?? remote.platforms,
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
          projects: state.projects,
          entries: state.entries,
          timer: state.timer,
          settings: {
            currency: state.settings.currency,
            monthlyGoal: state.settings.monthlyGoal,
            weeklyHoursGoal: state.settings.weeklyHoursGoal,
            theme: state.settings.theme,
            ai: safeAi,
            customPlatforms: state.settings.customPlatforms ?? [],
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
    const theme =
      state.settings.theme === "nordic" || state.settings.theme === "dark"
        ? state.settings.theme
        : "obsidian";
    document.documentElement.dataset.theme = theme;
    saveLastTheme(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        "content",
        theme === "nordic" ? "#F6F8FA" : theme === "dark" ? "#0E0E11" : "#18181B"
      );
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

  const stateRef = useRef(state);
  stateRef.current = state;

  const stopAndSaveTimer = useCallback(() => {
    const current = stateRef.current;
    if (!current.timer) return;
    const elapsedMs = getTimerElapsedMs(current.timer);
    const hours = Math.max(0.05, Number((elapsedMs / 3_600_000).toFixed(2)));
    const today = new Date().toISOString().slice(0, 10);
    dispatch({
      type: "ADD_ENTRY",
      payload: {
        projectId: current.timer.projectId,
        title: current.timer.title || "Timed Session",
        date: today,
        hours,
        quantity: 1,
        rate: current.timer.rate,
        status: "pending_payout",
      },
    });
    dispatch({ type: "DISCARD_TIMER" });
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
      const now = new Date().toISOString();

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
          });
        } else {
          entriesToAdd.push({
            ...entryInput,
            ...amounts,
            id: uid("ent"),
            paidAt: entryInput.status === "paid" ? entryInput.date : undefined,
            createdAt: now,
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

  const profileName = accountProfile?.name;
  const profileEmail = accountProfile?.email;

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
          const next = normalizeState({ ...parsed, timer: null }, true);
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
    if (profileName && profileEmail) {
      empty.settings.name = profileName;
      empty.settings.email = profileEmail;
    }
    dispatch({ type: "REPLACE_STATE", payload: empty });
  }, [profileName, profileEmail]);

  const addProject = useCallback((p: Omit<Project, "id" | "createdAt">) => dispatch({ type: "ADD_PROJECT", payload: p }), []);
  const updateProject = useCallback((p: Project) => dispatch({ type: "UPDATE_PROJECT", payload: p }), []);
  const deleteProject = useCallback((id: string) => dispatch({ type: "DELETE_PROJECT", payload: id }), []);
  const addEntry = useCallback(
    (e: Omit<WorkEntry, "id" | "createdAt" | "grossAmount" | "feeAmount" | "netAmount">) =>
      dispatch({ type: "ADD_ENTRY", payload: e }),
    []
  );
  const updateEntry = useCallback((e: WorkEntry) => dispatch({ type: "UPDATE_ENTRY", payload: e }), []);
  const deleteEntry = useCallback((id: string) => dispatch({ type: "DELETE_ENTRY", payload: id }), []);
  const setEntryStatus = useCallback(
    (id: string, status: WorkStatus) => dispatch({ type: "SET_ENTRY_STATUS", payload: { id, status } }),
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
      addProject,
      updateProject,
      deleteProject,
      addEntry,
      updateEntry,
      deleteEntry,
      setEntryStatus,
      startTimer,
      pauseTimer,
      resumeTimer,
      updateTimerMeta,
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
      addProject,
      updateProject,
      deleteProject,
      addEntry,
      updateEntry,
      deleteEntry,
      setEntryStatus,
      startTimer,
      pauseTimer,
      resumeTimer,
      updateTimerMeta,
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
