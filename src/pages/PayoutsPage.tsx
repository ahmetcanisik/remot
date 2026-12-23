import { CheckCircle2, Download } from "lucide-react";
import { useApp } from "../store/AppContext";
import { downloadTextFile, entriesToCsv, formatCurrency } from "../lib/analytics";
import { PLATFORM_COLORS } from "../types";

export function PayoutsPage() {
  const { state, setEntryStatus } = useApp();
  const platformMap = new Map(state.platforms.map((p) => [p.id, p]));
  const ym = new Date().toISOString().slice(0, 7);

  const pending = state.entries
    .filter((e) => e.status === "pending_payout" || e.status === "review")
    .sort((a, b) => a.date.localeCompare(b.date));

  const paid = state.entries
    .filter((e) => e.status === "paid")
    .sort((a, b) => (b.paidAt ?? b.date).localeCompare(a.paidAt ?? a.date));

  const pendingTotal = pending.reduce((s, e) => s + e.netAmount, 0);
  const clearedMonth = paid
    .filter((e) => (e.paidAt ?? e.date).startsWith(ym))
    .reduce((s, e) => s + e.netAmount, 0);
  const totalFees = state.entries.reduce((s, e) => s + e.feeAmount, 0);
  const netTotal = paid.reduce((s, e) => s + e.netAmount, 0);

  const handleExportCsv = () => {
    const csv = entriesToCsv(state.entries, state.platforms);
    downloadTextFile(`remot-payouts-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8");
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-tight">
            Payouts
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[#787885] mt-0.5">
            Pending balances and cleared payout history.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#D4F35E] px-4 py-2 text-xs font-semibold text-[#16161A] transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[24px] bg-[#1F1F23] text-white p-5">
          <div className="text-[11px] font-semibold text-white/60 uppercase">Pending Payout</div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[#D4F35E]">
            {formatCurrency(pendingTotal, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-white p-5">
          <div className="text-[11px] font-semibold text-[#787885] uppercase">Cleared Month</div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[#16161A]">
            {formatCurrency(clearedMonth, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-white p-5">
          <div className="text-[11px] font-semibold text-[#787885] uppercase">Platform Fees</div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[#16161A]">
            {formatCurrency(totalFees, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-white p-5">
          <div className="text-[11px] font-semibold text-[#787885] uppercase">All-Time Paid</div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[#16161A]">
            {formatCurrency(netTotal, state.settings.currency, 0)}
          </div>
        </div>
      </div>

      {/* Pending Queue */}
      <div className="rounded-[24px] bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-bold text-[#16161A]">Pending Queue</h2>
          <span className="rounded-full bg-[#D4F35E] px-2.5 py-0.5 text-[11px] font-bold text-[#16161A] tabular-nums">
            {pending.length}
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="py-8 text-center text-xs font-medium text-[#787885]">
            All payouts cleared.
          </div>
        ) : (
          <div className="divide-y divide-[#EFEFF1]">
            {pending.map((e) => {
              const p = platformMap.get(e.platformId);
              const color = PLATFORM_COLORS[p?.color ?? "lavender"];
              return (
                <div key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: color.hex }} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#16161A] truncate">{e.title}</div>
                      <div className="text-[11px] text-[#787885]">
                        {p?.name ?? "Unknown"} · {e.date}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold text-[#16161A] tabular-nums">
                      {formatCurrency(e.netAmount, state.settings.currency, 2)}
                    </span>
                    <button
                      onClick={() => setEntryStatus(e.id, "paid")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#18181B] hover:bg-[#D4F35E] hover:text-[#18181B] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Paid
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Paid History */}
      <div className="rounded-[24px] bg-white p-5">
        <h2 className="text-[15px] font-bold text-[#16161A] mb-3">Paid History</h2>
        <div className="divide-y divide-[#EFEFF1]">
          {paid.slice(0, 15).map((e) => {
            const p = platformMap.get(e.platformId);
            return (
              <div key={e.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#16161A] truncate">{e.title}</div>
                  <div className="text-[11px] text-[#787885]">
                    {p?.name ?? "Unknown"} · Paid {e.paidAt ?? e.date}
                  </div>
                </div>
                <span className="text-sm font-bold text-[#16161A] tabular-nums shrink-0">
                  {formatCurrency(e.netAmount, state.settings.currency, 2)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
