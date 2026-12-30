import { mergeCustomPlatform, type AiSettings, type AppState, type UserSettings } from "../types";

function parseTimeMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function stableEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function mergeCollection<
  T extends { id: string; createdAt: string; updatedAt?: string }
>(base: T[] | undefined, local: T[], remote: T[]): T[] {
  const baseMap = new Map((base ?? []).map((item) => [item.id, item]));
  const localMap = new Map(local.map((item) => [item.id, item]));
  const remoteMap = new Map(remote.map((item) => [item.id, item]));

  const orderedIds: string[] = [];
  const seen = new Set<string>();
  const addId = (id: string) => {
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  };
  for (const item of remote) addId(item.id);
  for (const item of local) addId(item.id);

  const merged: T[] = [];

  for (const id of orderedIds) {
    const baseItem = baseMap.get(id);
    const localItem = localMap.get(id);
    const remoteItem = remoteMap.get(id);

    if (localItem && remoteItem) {
      const localTs = parseTimeMs(localItem.updatedAt ?? localItem.createdAt);
      const remoteTs = parseTimeMs(remoteItem.updatedAt ?? remoteItem.createdAt);
      if (localTs > remoteTs) {
        merged.push(localItem);
      } else if (remoteTs > localTs) {
        merged.push(remoteItem);
      } else if (baseItem) {
        const localChanged = !stableEqual(localItem, baseItem);
        const remoteChanged = !stableEqual(remoteItem, baseItem);
        if (localChanged && !remoteChanged) merged.push(localItem);
        else merged.push(remoteItem);
      } else {
        merged.push(remoteItem);
      }
      continue;
    }

    if (localItem && !remoteItem) {
      if (!baseItem) {
        // Newly created locally
        merged.push(localItem);
      } else {
        // Deleted remotely unless locally modified after base
        const localTs = parseTimeMs(localItem.updatedAt ?? localItem.createdAt);
        const baseTs = parseTimeMs(baseItem.updatedAt ?? baseItem.createdAt);
        if (localTs > baseTs && !stableEqual(localItem, baseItem)) {
          merged.push(localItem);
        }
      }
      continue;
    }

    if (remoteItem && !localItem) {
      if (!baseItem) {
        // Newly created remotely (e.g. timer logged on phone)
        merged.push(remoteItem);
      } else {
        // Deleted locally unless remotely modified after base
        const remoteTs = parseTimeMs(remoteItem.updatedAt ?? remoteItem.createdAt);
        const baseTs = parseTimeMs(baseItem.updatedAt ?? baseItem.createdAt);
        if (remoteTs > baseTs && !stableEqual(remoteItem, baseItem)) {
          merged.push(remoteItem);
        }
      }
    }
  }

  return merged;
}

function mergeAiSettings(
  baseAi: AiSettings | undefined,
  localAi: AiSettings,
  remoteAi: AiSettings
): AiSettings {
  const localChanged = baseAi ? !stableEqual(localAi, baseAi) : Boolean(localAi.apiKey);
  const remoteChanged = baseAi ? !stableEqual(remoteAi, baseAi) : Boolean(remoteAi.apiKey);

  if (localChanged && !remoteChanged) {
    return {
      ...localAi,
      apiKey: localAi.apiKey || remoteAi.apiKey || "",
    };
  }
  if (!localChanged && remoteChanged) {
    return {
      ...remoteAi,
      apiKey: remoteAi.apiKey || localAi.apiKey || "",
    };
  }
  // Both changed or no base: prefer remote config, preserve non-empty key
  return {
    ...remoteAi,
    apiKey: remoteAi.apiKey || localAi.apiKey || "",
  };
}

function mergeSettings(
  baseSettings: UserSettings | undefined,
  localSettings: UserSettings,
  remoteSettings: UserSettings
): UserSettings {
  const pick = <K extends keyof UserSettings>(key: K): UserSettings[K] => {
    if (!baseSettings) return remoteSettings[key];
    const localChanged = !stableEqual(localSettings[key], baseSettings[key]);
    const remoteChanged = !stableEqual(remoteSettings[key], baseSettings[key]);
    if (localChanged && !remoteChanged) return localSettings[key];
    return remoteSettings[key];
  };

  let customPlatforms: string[] = [];
  for (const p of remoteSettings.customPlatforms ?? []) {
    customPlatforms = mergeCustomPlatform(customPlatforms, p);
  }
  for (const p of localSettings.customPlatforms ?? []) {
    customPlatforms = mergeCustomPlatform(customPlatforms, p);
  }

  return {
    name: pick("name"),
    email: pick("email"),
    currency: pick("currency"),
    monthlyGoal: pick("monthlyGoal"),
    weeklyHoursGoal: pick("weeklyHoursGoal"),
    taxRatePercent: pick("taxRatePercent"),
    theme: pick("theme"),
    ai: mergeAiSettings(baseSettings?.ai, localSettings.ai, remoteSettings.ai),
    customPlatforms,
  };
}

export function mergeWorkspaceStates(
  base: AppState | null,
  local: AppState,
  remote: AppState
): AppState {
  const projects = mergeCollection(base?.projects, local.projects, remote.projects);
  const entries = mergeCollection(base?.entries, local.entries, remote.entries);
  const todos = mergeCollection(base?.todos, local.todos ?? [], remote.todos ?? []);
  const notes = mergeCollection(base?.notes, local.notes ?? [], remote.notes ?? []);
  const chatSessions = mergeCollection(
    base?.chatSessions,
    local.chatSessions ?? [],
    remote.chatSessions ?? []
  );
  const recurringRules = mergeCollection(
    base?.recurringRules,
    local.recurringRules ?? [],
    remote.recurringRules ?? []
  );
  const expenses = mergeCollection(
    base?.expenses,
    local.expenses ?? [],
    remote.expenses ?? []
  );

  // Timer merge: strictly newer timerUpdatedAt wins
  const localTimerTs = parseTimeMs(local.timerUpdatedAt);
  const remoteTimerTs = parseTimeMs(remote.timerUpdatedAt);
  let timer = remote.timer;
  let timerUpdatedAt = remote.timerUpdatedAt ?? null;

  if (localTimerTs > remoteTimerTs) {
    timer = local.timer;
    timerUpdatedAt = local.timerUpdatedAt ?? null;
  } else if (remoteTimerTs > localTimerTs) {
    timer = remote.timer;
    timerUpdatedAt = remote.timerUpdatedAt ?? null;
  } else if (base) {
    const localChanged = !stableEqual(local.timer, base.timer);
    const remoteChanged = !stableEqual(remote.timer, base.timer);
    if (localChanged && !remoteChanged) {
      timer = local.timer;
      timerUpdatedAt = local.timerUpdatedAt ?? null;
    }
  }

  const settings = mergeSettings(base?.settings, local.settings, remote.settings);

  // Ensure any project's custom platform stays included
  let customPlatforms = settings.customPlatforms ?? [];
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
    timerUpdatedAt,
    settings: {
      ...settings,
      customPlatforms,
    },
    setupCompleted: local.setupCompleted || remote.setupCompleted,
  };
}
