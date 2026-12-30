import { useMemo, useState } from "react";
import { Calendar, CheckCircle2, Download, FileText, Upload } from "lucide-react";
import { useApp } from "../store/AppContext";
import { downloadTextFile, entriesToCsv, formatCurrency } from "../lib/analytics";
import { convertCurrency } from "../lib/fx";
import { buildPayoutCalendar } from "../lib/forecast";
import { PROJECT_COLORS } from "../types";
import { PAGE_SIZE, Pagination, paginate } from "../components/ui/Pagination";
import { InvoiceModal } from "../components/modals/InvoiceModal";

interface PayoutsPageProps {
  onOpenImport: () => void;
}

export function PayoutsPage({ onOpenImport }: PayoutsPageProps) {
  const { state, fxRates, setEntryStatus } = useApp();
  const [pendingPage, setPendingPage] = useState(1);
  const [paidPage, setPaidPage] = useState(1);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const projectMap = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects]
  );
  const ym = useMemo(() => new Date().toISOString().slice(0, 7), []);

  const { pending, paid, pendingTotal, clearedMonth, totalFees, netTotal } = useMemo(() => {
    const toWs = (amount: number, projectId: string) =>
      convertCurrency(amount, projectMap.get(projectId)?.currency, state.settings.currency, fxRates);
    const pList = state.entries
      .filter((e) => e.status === "pending_payout" || e.status === "review")
      .sort((a, b) => a.date.localeCompare(b.date));
    const paidList = state.entries
      .filter((e) => e.status === "paid")
      .sort((a, b) => (b.paidAt ?? b.date).localeCompare(a.paidAt ?? a.date));
    return {
      pending: pList,
      paid: paidList,
      pendingTotal: pList.reduce((s, e) => s + toWs(e.netAmount, e.projectId), 0),
      clearedMonth: paidList
        .filter((e) => (e.paidAt ?? e.date).startsWith(ym))
        .reduce((s, e) => s + toWs(e.netAmount, e.projectId), 0),
      totalFees: state.entries.reduce((s, e) => s + toWs(e.feeAmount, e.projectId), 0),
      netTotal: paidList.reduce((s, e) => s + toWs(e.netAmount, e.projectId), 0),
    };
  }, [state.entries, ym, projectMap, state.settings.currency, fxRates]);

  const pagedPending = useMemo(() => paginate(pending, pendingPage, PAGE_SIZE), [pending, pendingPage]);
  const pagedPaid = useMemo(() => paginate(paid, paidPage, PAGE_SIZE), [paid, paidPage]);
  const schedule = useMemo(
    () => buildPayoutCalendar(state.entries, state.projects, state.settings.currency, fxRates),
    [state.entries, state.projects, state.settings.currency, fxRates]
  );

  const handleExportCsv = () => {
    const csv = entriesToCsv(state.entries, state.projects);
    downloadTextFile(
      `remot-payouts-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      "text/csv;charset=utf-8"
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Payouts
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Pending balances and cleared payout history.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setInvoiceOpen(true)}
            className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--t-primary-ink)] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Create Invoice
          </button>

          <button
            onClick={onOpenImport}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent-soft-ink)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>

          <button
            onClick={handleExportCsv}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent-soft-ink)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[24px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-hero-muted)] uppercase">
            Pending Payout
          </div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-hero-accent)]">
            {formatCurrency(pendingTotal, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-muted)] uppercase">
            Cleared Month
          </div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-ink)]">
            {formatCurrency(clearedMonth, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-muted)] uppercase">
            Platform Fees
          </div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-ink)]">
            {formatCurrency(totalFees, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-muted)] uppercase">
            All-Time Paid
          </div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-ink)]">
            {formatCurrency(netTotal, state.settings.currency, 0)}
          </div>
          {(state.settings.taxRatePercent ?? 0) > 0 && (
            <div className="text-[10px] font-semibold text-[var(--t-muted)] mt-1 tabular-nums">
              Take-home: {formatCurrency(netTotal * (1 - (state.settings.taxRatePercent ?? 0) / 100), state.settings.currency, 0)}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Payout Schedule */}
      {schedule.length > 0 && (
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[var(--t-primary)]" />
              <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Upcoming Payout Schedule</h2>
            </div>
            <span className="text-[11px] font-semibold text-[var(--t-muted)] tabular-nums">
              {schedule.length} payout date{schedule.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {schedule.slice(0, 8).map((group) => (
              <div
                key={group.expectedDate}
                className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-3.5 flex flex-col gap-1"
              >
                <div className="text-[11px] font-bold text-[var(--t-muted)] tabular-nums">
                  {group.expectedDate}
                </div>
                <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums">
                  {formatCurrency(group.totalAmount, state.settings.currency, 2)}
                </div>
                <div className="text-[11px] text-[var(--t-muted)] truncate">
                  {group.count} item{group.count === 1 ? "" : "s"} · {group.projectNames.join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending Queue */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Pending Queue</h2>
          <span className="rounded-full bg-[var(--t-warning-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--t-warning)] tabular-nums">
            {pending.length}
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="py-8 text-center text-xs font-medium text-[var(--t-muted)]">
            All payouts cleared.
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--t-divider)]">
              {pagedPending.items.map((e) => {
              const p = projectMap.get(e.projectId);
              const color = PROJECT_COLORS[p?.color ?? "lavender"];
              return (
                <div key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--t-ink)] truncate">
                        {e.title}
                      </div>
                      <div className="text-[11px] text-[var(--t-muted)]">
                        {p?.name ?? "Unknown"}
                        {p?.platform && p.platform !== p.name ? ` (${p.platform})` : ""} · {e.date}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold text-[var(--t-ink)] tabular-nums">
                      {formatCurrency(e.netAmount, state.settings.currency, 2)}
                    </span>
                    <button
                      onClick={() => setEntryStatus(e.id, "paid")}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-primary-ink)] transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Paid
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
            <Pagination
              page={pagedPending.safePage}
              totalItems={pending.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPendingPage}
              className="mt-2 pt-3.5"
            />
          </>
        )}
      </div>

      {/* Paid History */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
        <h2 className="text-[15px] font-bold text-[var(--t-ink)] mb-3">Paid History</h2>
        {paid.length === 0 ? (
          <div className="py-8 text-center text-xs font-medium text-[var(--t-muted)]">
            No cleared payouts yet.
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--t-divider)]">
              {pagedPaid.items.map((e) => {
              const p = projectMap.get(e.projectId);
              return (
                <div key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--t-ink)] truncate">
                      {e.title}
                    </div>
                    <div className="text-[11px] text-[var(--t-muted)]">
                      {p?.name ?? "Unknown"}
                      {p?.platform && p.platform !== p.name ? ` (${p.platform})` : ""} · Paid {e.paidAt ?? e.date}
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[var(--t-ink)] tabular-nums shrink-0">
                    {formatCurrency(e.netAmount, state.settings.currency, 2)}
                  </span>
                </div>
              );
            })}
            </div>
            <Pagination
              page={pagedPaid.safePage}
              totalItems={paid.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPaidPage}
              className="mt-2 pt-3.5"
            />
          </>
        )}
      </div>

      <InvoiceModal open={invoiceOpen} onClose={() => setInvoiceOpen(false)} />
    </div>
  );
}
