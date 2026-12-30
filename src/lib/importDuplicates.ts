import type { ExtractedImportItem, Project, WorkEntry } from "../types";

export type DuplicateAction = "skip" | "replace" | "keep_both";

export interface ImportConflict {
  itemId: string;
  item: ExtractedImportItem;
  existingEntry: WorkEntry;
  existingProjectName: string;
  matchType: "exact" | "likely";
  reason: string;
}

export type ImportResolutionMap = Record<
  string,
  { action: DuplicateAction; existingEntryId: string }
>;

function normText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function meaningfulWords(value: string): Set<string> {
  return new Set(
    normText(value)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3)
  );
}

function sharesMeaningfulWord(a: string, b: string): boolean {
  const wordsA = meaningfulWords(a);
  const wordsB = meaningfulWords(b);
  for (const w of wordsA) {
    if (wordsB.has(w)) return true;
  }
  return false;
}

function computeEstimatedNet(item: ExtractedImportItem, project?: Project): number {
  const billing = project?.billingType ?? "hourly";
  const gross = billing === "hourly" ? item.hours * item.rate : item.quantity * item.rate;
  const fee = (gross * (project?.feePercent ?? 0)) / 100;
  return Number((gross - fee).toFixed(2));
}

export function detectImportConflicts(
  items: ExtractedImportItem[],
  existingEntries: WorkEntry[],
  existingProjects: Project[]
): ImportConflict[] {
  const conflicts: ImportConflict[] = [];
  if (items.length === 0 || existingEntries.length === 0) return conflicts;

  const projectById = new Map(existingProjects.map((p) => [p.id, p]));
  const projectByName = new Map(existingProjects.map((p) => [normText(p.name), p]));
  const claimedEntryIds = new Set<string>();

  for (const item of items) {
    const targetProject =
      (item.projectId ? projectById.get(item.projectId) : undefined) ??
      projectByName.get(normText(item.projectName));

    const itemTitle = normText(item.title);
    const itemProjName = normText(item.projectName);
    const itemPlatName = normText(item.platform);
    const itemNet = computeEstimatedNet(item, targetProject);

    let bestMatch: {
      entry: WorkEntry;
      matchType: "exact" | "likely";
      reason: string;
    } | null = null;

    for (const entry of existingEntries) {
      if (claimedEntryIds.has(entry.id)) continue;
      if (entry.date !== item.date) continue;

      const entryProject = projectById.get(entry.projectId);
      const sameProject = targetProject
        ? entry.projectId === targetProject.id
        : Boolean(
            entryProject &&
              (normText(entryProject.name) === itemProjName ||
                (itemPlatName && normText(entryProject.platform) === itemPlatName))
          );
      if (!sameProject) continue;

      const entryTitle = normText(entry.title);
      const titleMatch = Boolean(itemTitle && entryTitle && itemTitle === entryTitle);
      const hoursClose = Math.abs(entry.hours - item.hours) <= 0.05;
      const rateClose = Math.abs(entry.rate - item.rate) <= 0.01;
      const netExact = Math.abs(entry.netAmount - itemNet) <= 0.05;
      const netClose = Math.abs(entry.netAmount - itemNet) <= 0.5;

      if (titleMatch && ((hoursClose && rateClose) || netExact)) {
        bestMatch = {
          entry,
          matchType: "exact",
          reason: "Same project, date, title, and amount",
        };
        break;
      }

      if (titleMatch) {
        bestMatch = {
          entry,
          matchType: "likely",
          reason: "Same project, date, and title",
        };
      } else if (!bestMatch && hoursClose && rateClose && item.hours > 0) {
        bestMatch = {
          entry,
          matchType: "likely",
          reason: "Same project, date, hours, and rate",
        };
      } else if (!bestMatch && netClose && sharesMeaningfulWord(item.title, entry.title)) {
        bestMatch = {
          entry,
          matchType: "likely",
          reason: "Similar title and payout on same date",
        };
      }
    }

    if (bestMatch) {
      claimedEntryIds.add(bestMatch.entry.id);
      const entryProject = projectById.get(bestMatch.entry.projectId);
      conflicts.push({
        itemId: item.id,
        item,
        existingEntry: bestMatch.entry,
        existingProjectName: entryProject?.name ?? item.projectName,
        matchType: bestMatch.matchType,
        reason: bestMatch.reason,
      });
    }
  }

  return conflicts;
}
