import { describe, expect, it } from "vitest";
import { advanceIsoDate, processDueRecurringRules } from "../recurring";
import type { Project, RecurringRule } from "../../types";

const project: Project = {
  id: "prj-retainer",
  name: "Acme Retainer",
  platform: "Direct Client",
  sector: "Consulting",
  billingType: "project",
  defaultRate: 1000,
  feePercent: 10,
  payoutCycle: "monthly",
  color: "lime",
  status: "active",
  createdAt: "2026-01-01T00:00:00Z",
};

describe("recurring", () => {
  it("clamps month-end dates cleanly when advancing monthly", () => {
    expect(advanceIsoDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(advanceIsoDate("2026-12-15", "monthly")).toBe("2027-01-15");
    expect(advanceIsoDate("2026-12-10", "weekly")).toBe("2026-12-17");
    expect(advanceIsoDate("2026-12-10", "biweekly")).toBe("2026-12-24");
  });

  it("generates due retainer entry and recurring todo and advances nextRunDate", () => {
    const rules: RecurringRule[] = [
      {
        id: "rec-1",
        kind: "entry",
        title: "Monthly Retainer",
        frequency: "monthly",
        nextRunDate: "2026-12-01",
        active: true,
        projectId: "prj-retainer",
        hours: 0,
        quantity: 1,
        rate: 1000,
        createdAt: "2026-11-01T00:00:00Z",
        updatedAt: "2026-11-01T00:00:00Z",
      },
      {
        id: "rec-2",
        kind: "todo",
        title: "Send weekly update",
        frequency: "weekly",
        nextRunDate: "2026-12-25",
        active: true,
        priority: "high",
        createdAt: "2026-11-01T00:00:00Z",
        updatedAt: "2026-11-01T00:00:00Z",
      },
      {
        id: "rec-3",
        kind: "todo",
        title: "Future todo",
        frequency: "weekly",
        nextRunDate: "2027-01-10",
        active: true,
        createdAt: "2026-11-01T00:00:00Z",
        updatedAt: "2026-11-01T00:00:00Z",
      },
    ];

    const result = processDueRecurringRules(rules, [project], "2026-12-30", "2026-12-30T12:00:00Z");
    expect(result.newEntries).toHaveLength(1);
    expect(result.newEntries[0].netAmount).toBe(900); // 1000 - 10% fee
    expect(result.newTodos).toHaveLength(1);
    expect(result.updatedRules[0].nextRunDate).toBe("2027-01-01");
    expect(result.updatedRules[1].nextRunDate).toBe("2027-01-01");
    expect(result.updatedRules[2].nextRunDate).toBe("2027-01-10");

    // Idempotent second run
    const secondRun = processDueRecurringRules(result.updatedRules, [project], "2026-12-30");
    expect(secondRun.generatedCount).toBe(0);
  });
});
