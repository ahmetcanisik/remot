import { describe, expect, it } from "vitest";
import { mergeCollection, mergeWorkspaceStates } from "../workspaceSync";
import { createEmptyState } from "../../data/seed";
import type { AppState, Project, WorkEntry } from "../../types";

const sampleProject: Project = {
  id: "prj-1",
  name: "Outlier",
  platform: "Outlier",
  sector: "AI Training",
  billingType: "hourly",
  defaultRate: 30,
  feePercent: 0,
  payoutCycle: "weekly",
  color: "lavender",
  status: "active",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

function makeState(overrides: Partial<AppState> = {}): AppState {
  return {
    ...createEmptyState(),
    projects: [sampleProject],
    setupCompleted: true,
    ...overrides,
  };
}

describe("mergeCollection", () => {
  it("keeps items added independently on local and remote", () => {
    const base = [{ id: "1", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T10:00:00Z", v: "a" }];
    const local = [...base, { id: "2", createdAt: "2026-12-01T11:00:00Z", updatedAt: "2026-12-01T11:00:00Z", v: "local" }];
    const remote = [...base, { id: "3", createdAt: "2026-12-01T12:00:00Z", updatedAt: "2026-12-01T12:00:00Z", v: "remote" }];

    const merged = mergeCollection(base, local, remote);
    expect(merged.map((i) => i.id).sort()).toEqual(["1", "2", "3"]);
  });

  it("respects remote deletion when local did not modify the item", () => {
    const item = { id: "1", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T10:00:00Z", v: "a" };
    const merged = mergeCollection([item], [item], []);
    expect(merged).toEqual([]);
  });

  it("prefers newest updatedAt when both devices edit the same item", () => {
    const base = [{ id: "1", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T10:00:00Z", v: "old" }];
    const local = [{ id: "1", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T11:00:00Z", v: "local" }];
    const remote = [{ id: "1", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T12:00:00Z", v: "remote" }];

    const merged = mergeCollection(base, local, remote);
    expect(merged[0].v).toBe("remote");
  });
});

describe("mergeWorkspaceStates — cross-device timer scenario", () => {
  it("preserves phone's stopped timer and logged entry over desktop's stale running timer", () => {
    const base = makeState({
      timer: {
        projectId: "prj-1",
        title: "Eval Batch",
        rate: 30,
        startedAt: 1_700_000_000_000,
        accumulatedMs: 0,
        running: true,
      },
      timerUpdatedAt: "2026-12-30T10:00:00.000Z",
    });

    // Desktop stayed open with stale running timer
    const desktopLocal = makeState({
      timer: base.timer,
      timerUpdatedAt: "2026-12-30T10:00:00.000Z",
    });

    // Phone stopped the timer at 11:00 and created a work entry
    const loggedEntry: WorkEntry = {
      id: "ent-phone-1",
      projectId: "prj-1",
      title: "Eval Batch",
      date: "2026-12-30",
      hours: 1,
      quantity: 1,
      rate: 30,
      grossAmount: 30,
      feeAmount: 0,
      netAmount: 30,
      status: "pending_payout",
      createdAt: "2026-12-30T11:00:00.000Z",
      updatedAt: "2026-12-30T11:00:00.000Z",
    };
    const phoneRemote = makeState({
      entries: [loggedEntry],
      timer: null,
      timerUpdatedAt: "2026-12-30T11:00:00.000Z",
    });

    const merged = mergeWorkspaceStates(base, desktopLocal, phoneRemote);
    expect(merged.timer).toBeNull();
    expect(merged.timerUpdatedAt).toBe("2026-12-30T11:00:00.000Z");
    expect(merged.entries.some((e) => e.id === "ent-phone-1")).toBe(true);
  });

  it("merges AI settings key, custom platforms, todos, notes, chats, expenses, and recurring rules", () => {
    const base = makeState();
    const local = makeState({
      settings: {
        ...base.settings,
        customPlatforms: ["Toloka"],
        ai: { ...base.settings.ai, apiKey: "sk-local-key" },
      },
      todos: [
        {
          id: "t1",
          title: "Send invoice",
          completed: false,
          priority: "high",
          createdAt: "2026-12-30T10:00:00Z",
          updatedAt: "2026-12-30T10:00:00Z",
        },
      ],
    });
    const remote = makeState({
      settings: {
        ...base.settings,
        customPlatforms: ["Mindrift"],
      },
      notes: [
        {
          id: "n1",
          title: "Project Guide",
          content: "# Rules",
          tags: ["ai"],
          pinned: true,
          createdAt: "2026-12-30T10:05:00Z",
          updatedAt: "2026-12-30T10:05:00Z",
        },
      ],
      expenses: [
        {
          id: "x1",
          title: "API Credits",
          category: "Software & AI",
          amount: 20,
          currency: "USD",
          date: "2026-12-30",
          deductible: true,
          createdAt: "2026-12-30T10:05:00Z",
          updatedAt: "2026-12-30T10:05:00Z",
        },
      ],
      chatSessions: [
        {
          id: "c1",
          title: "Summary",
          messages: [],
          createdAt: "2026-12-30T10:05:00Z",
          updatedAt: "2026-12-30T10:05:00Z",
        },
      ],
      recurringRules: [
        {
          id: "r1",
          kind: "todo",
          title: "Weekly report",
          frequency: "weekly",
          nextRunDate: "2027-01-06",
          active: true,
          createdAt: "2026-12-30T10:05:00Z",
          updatedAt: "2026-12-30T10:05:00Z",
        },
      ],
    });

    const merged = mergeWorkspaceStates(base, local, remote);
    expect(merged.settings.ai.apiKey).toBe("sk-local-key");
    expect(merged.settings.customPlatforms).toEqual(expect.arrayContaining(["Toloka", "Mindrift"]));
    expect(merged.todos).toHaveLength(1);
    expect(merged.notes).toHaveLength(1);
    expect(merged.expenses).toHaveLength(1);
    expect(merged.chatSessions).toHaveLength(1);
    expect(merged.recurringRules).toHaveLength(1);
  });
});
