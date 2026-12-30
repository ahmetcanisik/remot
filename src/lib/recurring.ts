import type { Project, RecurringFrequency, RecurringRule, TodoItem, WorkEntry } from "../types";

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function advanceIsoDate(isoDate: string, frequency: RecurringFrequency): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const year = y || 2026;
  const month = (m || 1) - 1;
  const day = d || 1;

  if (frequency === "weekly") {
    const dt = new Date(year, month, day + 7, 12, 0, 0);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }
  if (frequency === "biweekly") {
    const dt = new Date(year, month, day + 14, 12, 0, 0);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }
  // Monthly with month-end clamping (e.g. Jan 31 -> Feb 28/29)
  const targetYear = month === 11 ? year + 1 : year;
  const targetMonth = (month + 1) % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export interface RecurringRunResult {
  updatedRules: RecurringRule[];
  newEntries: WorkEntry[];
  newTodos: TodoItem[];
  generatedCount: number;
}

const MAX_CATCHUP_PER_RULE = 12;

export function processDueRecurringRules(
  rules: RecurringRule[],
  projects: Project[],
  todayIso: string,
  nowIso: string = new Date().toISOString()
): RecurringRunResult {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const newEntries: WorkEntry[] = [];
  const newTodos: TodoItem[] = [];
  let changed = false;

  const updatedRules = rules.map((rule) => {
    if (!rule.active || !rule.nextRunDate || rule.nextRunDate > todayIso) {
      return rule;
    }

    let cursor = rule.nextRunDate;
    let runs = 0;

    while (cursor <= todayIso && runs < MAX_CATCHUP_PER_RULE) {
      runs += 1;
      changed = true;

      if (rule.kind === "entry" && rule.projectId && projectMap.has(rule.projectId)) {
        const prj = projectMap.get(rule.projectId)!;
        const hours = Math.max(0, Number(rule.hours) || 0);
        const quantity = Math.max(1, Number(rule.quantity) || 1);
        const rate = Math.max(0, Number(rule.rate) || prj.defaultRate);
        const gross =
          prj.billingType === "hourly"
            ? Number((hours * rate).toFixed(2))
            : Number((quantity * rate).toFixed(2));
        const fee = Number(((gross * prj.feePercent) / 100).toFixed(2));
        const net = Number((gross - fee).toFixed(2));
        newEntries.push({
          id: uid("ent"),
          projectId: prj.id,
          title: rule.title,
          date: cursor,
          hours,
          quantity,
          rate,
          grossAmount: gross,
          feeAmount: fee,
          netAmount: net,
          status: "pending_payout",
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      } else if (rule.kind === "todo") {
        newTodos.push({
          id: uid("todo"),
          title: rule.title,
          completed: false,
          priority: rule.priority ?? "medium",
          dueDate: cursor,
          projectId: rule.projectId,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      cursor = advanceIsoDate(cursor, rule.frequency);
    }

    if (runs === 0) return rule;
    return {
      ...rule,
      nextRunDate: cursor,
      updatedAt: nowIso,
    };
  });

  return {
    updatedRules: changed ? updatedRules : rules,
    newEntries,
    newTodos,
    generatedCount: newEntries.length + newTodos.length,
  };
}
