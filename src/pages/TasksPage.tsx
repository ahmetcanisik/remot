import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Pencil, Plus, Repeat, Trash2, Upload } from "lucide-react";
import { PROJECT_COLORS, type WorkEntry, type WorkStatus } from "../types";
import { useApp } from "../store/AppContext";
import { formatCurrency } from "../lib/analytics";
import { PAGE_SIZE, Pagination, paginate } from "../components/ui/Pagination";
import { RecurringModal } from "../components/modals/RecurringModal";

const STATUS_META: Record<
  WorkStatus,
  { label: string; badge: string; next?: WorkStatus; nextLabel?: string }
> = {
  active: {
    label: "Active",
    badge: "bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)]",
    next: "review",
    nextLabel: "Review",
  },
  review: {
    label: "Review",
    badge: "bg-[var(--t-info-bg)] text-[var(--t-info)]",
    next: "pending_payout",
    nextLabel: "Approve",
  },
  pending_payout: {
    label: "Pending",
    badge: "bg-[var(--t-warning-bg)] text-[var(--t-warning)]",
    next: "paid",
    nextLabel: "Pay",
  },
  paid: {
    label: "Paid",
    badge: "bg-[var(--t-success-bg)] text-[var(--t-success)]",
  },
};

interface TasksPageProps {
  searchQuery: string;
  onAddLog: () => void;
  onEditLog: (entry: WorkEntry) => void;
  onOpenImport: () => void;
}

export function TasksPage({ searchQuery, onAddLog, onEditLog, onOpenImport }: TasksPageProps) {
  const { state, setEntryStatus, deleteEntry } = useApp();
  const [statusFilter, setStatusFilter] = useState<WorkStatus | "all">("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [recurringOpen, setRecurringOpen] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, projectFilter, searchQuery]);

  const projectMap = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.entries
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((e) => {
        if (statusFilter !== "all" && e.status !== statusFilter) return false;
        if (projectFilter !== "all" && e.projectId !== projectFilter) return false;
        if (q) {
          const prj = projectMap.get(e.projectId);
          const pName = prj?.name.toLowerCase() ?? "";
          const pPlatform = prj?.platform.toLowerCase() ?? "";
          return e.title.toLowerCase().includes(q) || pName.includes(q) || pPlatform.includes(q);
        }
        return true;
      });
  }, [state.entries, statusFilter, projectFilter, searchQuery, projectMap]);

  const paged = useMemo(() => paginate(filtered, page, PAGE_SIZE), [filtered, page]);

  const counts = useMemo(() => {
    const c = { all: state.entries.length, active: 0, review: 0, pending_payout: 0, paid: 0 };
    for (const e of state.entries) {
      c[e.status] += 1;
    }
    return c;
  }, [state.entries]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Tasks
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Track work sessions, reviews, and payout status.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setRecurringOpen(true)}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-4 py-2.5 text-xs sm:text-[13px] font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Repeat className="h-3.5 w-3.5" />
            Recurring
          </button>

          <button
            onClick={onOpenImport}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-4 py-2.5 text-xs sm:text-[13px] font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>

          <button
            onClick={onAddLog}
            className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-[var(--t-primary-ink)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Log Work
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(["all", "active", "review", "pending_payout", "paid"] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shrink-0 cursor-pointer ${
                statusFilter === st
                  ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                  : "bg-[var(--t-surface)] border border-[var(--t-card-border)] text-[var(--t-muted)] hover:text-[var(--t-ink)]"
              }`}
            >
              <span>{st === "all" ? "All" : STATUS_META[st].label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                  statusFilter === st
                    ? "bg-black/15 text-current"
                    : "bg-[var(--t-surface-hover)] text-[var(--t-ink)]"
                }`}
              >
                {counts[st]}
              </span>
            </button>
          ))}
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] px-4 py-1.5 text-xs font-semibold text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
        >
          <option value="all">All Projects</option>
          {state.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.platform && p.platform !== p.name ? `${p.name} (${p.platform})` : p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Entries List */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[var(--t-ink)]">No entries</p>
            <p className="text-xs text-[var(--t-muted)] mt-1">
              Adjust filters or log a new work session.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--t-divider)]">
              {paged.items.map((entry) => {
              const p = projectMap.get(entry.projectId);
              const color = PROJECT_COLORS[p?.color ?? "lavender"];
              const meta = STATUS_META[entry.status];
              return (
                <div
                  key={entry.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-[var(--t-surface-subtle)] transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span
                      className="mt-1 sm:mt-0 h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--t-ink)] truncate">
                        {entry.title}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--t-muted)] mt-0.5 flex-wrap">
                        <span className="text-[var(--t-ink)]/80 font-semibold">
                          {p?.name ?? "Unknown"}
                          {p?.platform && p.platform !== p.name ? ` · ${p.platform}` : ""}
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">{entry.date}</span>
                        <span>·</span>
                        <span className="tabular-nums">{entry.hours.toFixed(1)}h</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${meta.badge}`}>
                      {meta.label}
                    </span>

                    <div className="text-right min-w-[72px] tabular-nums">
                      <div className="text-sm font-bold text-[var(--t-ink)]">
                        {formatCurrency(entry.netAmount, state.settings.currency, 2)}
                      </div>
                      {entry.feeAmount > 0 && (
                        <div className="text-[10px] text-[var(--t-muted)]">
                          -{formatCurrency(entry.feeAmount, state.settings.currency, 2)} fee
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {meta.next && (
                        <button
                          onClick={() => setEntryStatus(entry.id, meta.next!)}
                          title={`Move to ${meta.nextLabel}`}
                          className="h-7 px-2.5 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent-soft-ink)] text-[10px] font-bold text-[var(--t-ink)] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          {meta.nextLabel}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        onClick={() => onEditLog(entry)}
                        title="Edit"
                        className="h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteEntry(entry.id)}
                        title="Delete"
                        className="h-7 w-7 rounded-full hover:bg-[var(--t-danger-bg)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
            <Pagination
              page={paged.safePage}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              className="px-5 py-3.5"
            />
          </>
        )}
      </div>

      <RecurringModal
        open={recurringOpen}
        onClose={() => setRecurringOpen(false)}
        defaultKind="entry"
      />
    </div>
  );
}
