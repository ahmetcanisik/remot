import { describe, expect, it } from "vitest";
import { searchWorkspace } from "../globalSearch";
import { createEmptyState } from "../../data/seed";

function makeSampleState() {
  const base = createEmptyState();
  return {
    ...base,
    projects: [
      {
        id: "p1",
        name: "Alpha RLHF",
        platform: "Outlier",
        sector: "AI Training" as const,
        billingType: "hourly" as const,
        defaultRate: 35,
        feePercent: 0,
        payoutCycle: "weekly" as const,
        color: "lavender" as const,
        status: "active" as const,
        createdAt: "2026-01-01T00:00:00Z",
      },
    ],
    entries: [
      {
        id: "e1",
        projectId: "p1",
        title: "Code review sprint",
        date: "2026-12-20",
        hours: 2,
        quantity: 1,
        rate: 35,
        grossAmount: 70,
        feeAmount: 0,
        netAmount: 70,
        status: "paid" as const,
        createdAt: "2026-12-20T10:00:00Z",
      },
      {
        id: "e2",
        projectId: "p1",
        title: "Pending invoice batch",
        date: "2026-12-28",
        hours: 3,
        quantity: 1,
        rate: 35,
        grossAmount: 105,
        feeAmount: 0,
        netAmount: 105,
        status: "pending_payout" as const,
        createdAt: "2026-12-28T10:00:00Z",
      },
    ],
    todos: [
      {
        id: "t1",
        title: "Submit timesheet before Friday",
        completed: false,
        priority: "high" as const,
        createdAt: "2026-12-28T10:00:00Z",
        updatedAt: "2026-12-28T10:00:00Z",
      },
    ],
    notes: [
      {
        id: "n1",
        title: "Tax Checklist 2026",
        content: "Keep all software receipts and quarterly estimates ready.",
        tags: ["finance", "tax"],
        pinned: true,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
    ],
    expenses: [
      {
        id: "x1",
        title: "Cursor Pro Subscription",
        category: "Software & AI" as const,
        amount: 20,
        currency: "USD" as const,
        date: "2026-12-15",
        deductible: true,
        createdAt: "2026-12-15T00:00:00Z",
        updatedAt: "2026-12-15T00:00:00Z",
      },
    ],
    chatSessions: [
      {
        id: "c1",
        title: "December Earnings Summary",
        messages: [
          {
            id: "m1",
            role: "user" as const,
            content: "How much did I earn from Outlier?",
            createdAt: "2026-12-29T00:00:00Z",
          },
        ],
        createdAt: "2026-12-29T00:00:00Z",
        updatedAt: "2026-12-29T00:00:00Z",
      },
    ],
  };
}

describe("searchWorkspace", () => {
  it("returns empty array for blank query", () => {
    const state = makeSampleState();
    expect(searchWorkspace(state, "")).toEqual([]);
    expect(searchWorkspace(state, "   ")).toEqual([]);
  });

  it("finds notes, todos, tasks, payouts, projects, expenses, and chats", () => {
    const state = makeSampleState();
    expect(searchWorkspace(state, "tax checklist").some((r) => r.category === "Notes")).toBe(true);
    expect(searchWorkspace(state, "timesheet").some((r) => r.category === "Todos")).toBe(true);
    expect(searchWorkspace(state, "code review").some((r) => r.category === "Tasks")).toBe(true);
    expect(searchWorkspace(state, "pending invoice").some((r) => r.category === "Payouts")).toBe(true);
    expect(searchWorkspace(state, "alpha rlhf").some((r) => r.category === "Projects")).toBe(true);
    expect(searchWorkspace(state, "cursor pro").some((r) => r.category === "Expenses")).toBe(true);
    expect(searchWorkspace(state, "december earnings").some((r) => r.category === "Chats")).toBe(true);
  });

  it("finds tabs, settings sections, and features including nordic dark", () => {
    const state = makeSampleState();
    expect(
      searchWorkspace(state, "notifications").some(
        (r) => r.category === "Settings" && r.action.type === "settings" && r.action.sectionId === "notifications"
      )
    ).toBe(true);
    expect(
      searchWorkspace(state, "nordic dark").some(
        (r) => r.category === "Features" && r.action.type === "feature" && r.action.featureId === "theme_nordic_dark"
      )
    ).toBe(true);
    expect(
      searchWorkspace(state, "pomodoro").some((r) => r.category === "Features" || r.category === "Tabs")
    ).toBe(true);
  });
});
