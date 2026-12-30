import { describe, expect, it } from "vitest";
import { detectImportConflicts } from "../importDuplicates";
import type { ExtractedImportItem, Project, WorkEntry } from "../../types";

const project: Project = {
  id: "prj-outlier",
  name: "Outlier",
  platform: "Outlier",
  sector: "AI Training",
  billingType: "hourly",
  defaultRate: 30,
  feePercent: 0,
  payoutCycle: "weekly",
  color: "lavender",
  status: "active",
  createdAt: "2026-12-01T00:00:00Z",
};

const existing: WorkEntry[] = [
  {
    id: "ent-1",
    projectId: "prj-outlier",
    title: "RLHF Math Batch",
    date: "2026-12-20",
    hours: 4,
    quantity: 1,
    rate: 30,
    grossAmount: 120,
    feeAmount: 0,
    netAmount: 120,
    status: "paid",
    createdAt: "2026-12-20T12:00:00Z",
  },
];

describe("detectImportConflicts", () => {
  it("flags an exact duplicate with same project, date, title, hours, and rate", () => {
    const incoming: ExtractedImportItem[] = [
      {
        id: "imp-1",
        selected: true,
        projectName: "Outlier",
        projectId: "prj-outlier",
        platform: "Outlier",
        sector: "AI Training",
        title: "RLHF Math Batch",
        date: "2026-12-20",
        hours: 4,
        quantity: 1,
        rate: 30,
        status: "paid",
      },
    ];
    const conflicts = detectImportConflicts(incoming, existing, [project]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].matchType).toBe("exact");
    expect(conflicts[0].existingEntry.id).toBe("ent-1");
  });

  it("flags a likely duplicate when title differs slightly but amount and word overlap", () => {
    const incoming: ExtractedImportItem[] = [
      {
        id: "imp-2",
        selected: true,
        projectName: "Outlier",
        projectId: "prj-outlier",
        platform: "Outlier",
        sector: "AI Training",
        title: "RLHF Math Review",
        date: "2026-12-20",
        hours: 4,
        quantity: 1,
        rate: 30,
        status: "paid",
      },
    ];
    const conflicts = detectImportConflicts(incoming, existing, [project]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].matchType).toBe("likely");
  });

  it("does not flag entries on different dates", () => {
    const incoming: ExtractedImportItem[] = [
      {
        id: "imp-3",
        selected: true,
        projectName: "Outlier",
        projectId: "prj-outlier",
        platform: "Outlier",
        sector: "AI Training",
        title: "RLHF Math Batch",
        date: "2026-12-21",
        hours: 4,
        quantity: 1,
        rate: 30,
        status: "paid",
      },
    ];
    const conflicts = detectImportConflicts(incoming, existing, [project]);
    expect(conflicts).toHaveLength(0);
  });

  it("claims each existing entry at most once", () => {
    const incoming: ExtractedImportItem[] = [
      {
        id: "imp-a",
        selected: true,
        projectName: "Outlier",
        projectId: "prj-outlier",
        platform: "Outlier",
        sector: "AI Training",
        title: "RLHF Math Batch",
        date: "2026-12-20",
        hours: 4,
        quantity: 1,
        rate: 30,
        status: "paid",
      },
      {
        id: "imp-b",
        selected: true,
        projectName: "Outlier",
        projectId: "prj-outlier",
        platform: "Outlier",
        sector: "AI Training",
        title: "RLHF Math Batch",
        date: "2026-12-20",
        hours: 4,
        quantity: 1,
        rate: 30,
        status: "paid",
      },
    ];
    const conflicts = detectImportConflicts(incoming, existing, [project]);
    expect(conflicts).toHaveLength(1);
  });
});
