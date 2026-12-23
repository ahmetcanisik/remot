import { useState } from "react";
import { ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import { PLATFORM_COLORS, type WorkEntry, type WorkStatus } from "../types";
import { useApp } from "../store/AppContext";
import { formatCurrency } from "../lib/analytics";

const STATUS_META: Record<
  WorkStatus,
  { label: string; badge: string; next?: WorkStatus; nextLabel?: string }
> = {
  active: { label: "Active", badge: "bg-[#B8B3F7]/30 text-[#16161A]", next: "review", nextLabel: "Review" },
  review: { label: "Review", badge: "bg-[#EFEFF1] text-[#16161A]", next: "pending_payout", nextLabel: "Approve" },
  pending_payout: { label: "Pending", badge: "bg-[#D4F35E]/60 text-[#16161A]", next: "paid", nextLabel: "Pay" },
  paid: { label: "Paid", badge: "bg-[#18181B] text-white" },
};

interface TasksPageProps {
  searchQuery: string;
  onAddLog: () => void;
  onEditLog: (entry: WorkEntry) => void;
}

export function TasksPage({ searchQuery, onAddLog, onEditLog }: TasksPageProps) {
  const { state, setEntryStatus, deleteEntry } = useApp();
  const [statusFilter, setStatusFilter] = useState<WorkStatus | "all">("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");

  const platformMap = new Map(state.platforms.map((p) => [p.id, p]));

  const filtered = state.entries
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((e) => {
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      if (platformFilter !== "all" && e.platformId !== platformFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const pName = platformMap.get(e.platformId)?.name.toLowerCase() ?? "";
        return e.title.toLowerCase().includes(q) || pName.includes(q);
      }
      return true;
    });

  const counts = {
    all: state.entries.length,
    active: state.entries.filter((e) => e.status === "active").length,
    review: state.entries.filter((e) => e.status === "review").length,
    pending_payout: state.entries.filter((e) => e.status === "pending_payout").length,
    paid: state.entries.filter((e) => e.status === "paid").length,
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-tight">
            Tasks
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[#787885] mt-0.5">
            Track work sessions, reviews, and payout status.
          </p>
        </div>

        <button
          onClick={onAddLog}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] hover:bg-[#2A2A2F] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Log Work
        </button>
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
                  ? "bg-[#18181B] text-white"
                  : "bg-white text-[#787885] hover:text-[#16161A]"
              }`}
            >
              <span>{st === "all" ? "All" : STATUS_META[st].label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                  statusFilter === st ? "bg-white/20 text-white" : "bg-[#EFEFF1] text-[#16161A]"
                }`}
              >
                {counts[st]}
              </span>
            </button>
          ))}
        </div>

        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#16161A] outline-none border border-transparent focus:border-[#18181B]"
        >
          <option value="all">All Platforms</option>
          {state.platforms.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Entries List */}
      <div className="rounded-[24px] bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#16161A]">No entries</p>
            <p className="text-xs text-[#787885] mt-1">Adjust filters or log a new work session.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFEFF1]">
            {filtered.map((entry) => {
              const p = platformMap.get(entry.platformId);
              const color = PLATFORM_COLORS[p?.color ?? "lavender"];
              const meta = STATUS_META[entry.status];
              return (
                <div
                  key={entry.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-[#FAFAFB] transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span
                      className="mt-1 sm:mt-0 h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#16161A] truncate">
                        {entry.title}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-medium text-[#787885] mt-0.5 flex-wrap">
                        <span className="text-[#16161A]/80 font-semibold">{p?.name ?? "Unknown"}</span>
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
                      <div className="text-sm font-bold text-[#16161A]">
                        {formatCurrency(entry.netAmount, state.settings.currency, 2)}
                      </div>
                      {entry.feeAmount > 0 && (
                        <div className="text-[10px] text-[#787885]">
                          -{formatCurrency(entry.feeAmount, state.settings.currency, 2)} fee
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {meta.next && (
                        <button
                          onClick={() => setEntryStatus(entry.id, meta.next!)}
                          title={`Move to ${meta.nextLabel}`}
                          className="h-7 px-2.5 rounded-full bg-[#EFEFF1] hover:bg-[#D4F35E] text-[10px] font-bold text-[#16161A] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          {meta.nextLabel}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        onClick={() => onEditLog(entry)}
                        title="Edit"
                        className="h-7 w-7 rounded-full hover:bg-[#EFEFF1] flex items-center justify-center text-[#787885] hover:text-[#16161A] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteEntry(entry.id)}
                        title="Delete"
                        className="h-7 w-7 rounded-full hover:bg-red-50 flex items-center justify-center text-[#787885] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
