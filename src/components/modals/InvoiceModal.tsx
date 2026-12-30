import { useEffect, useMemo, useState } from "react";
import { Check, FileDown, X } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { downloadBinaryFile, formatCurrency } from "../../lib/analytics";
import { generateInvoicePdfBytes } from "../../lib/invoicePdf";

interface InvoiceModalProps {
  open: boolean;
  onClose: () => void;
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function InvoiceModal({ open, onClose }: InvoiceModalProps) {
  const { state } = useApp();
  const defaultProject = useMemo(
    () =>
      state.projects.find((p) => p.platform.toLowerCase().includes("direct") || p.billingType === "project") ??
      state.projects[0] ??
      null,
    [state.projects]
  );

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [projectId, setProjectId] = useState(defaultProject?.id ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState(
    () => `INV-${todayIso.slice(0, 7).replace("-", "")}-001`
  );
  const [issueDate, setIssueDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(() => addDaysIso(todayIso, 14));
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [notes, setNotes] = useState("Thank you for your business. Payment due within 14 days.");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const selectedProject = state.projects.find((p) => p.id === projectId) ?? defaultProject;
  const currency = selectedProject?.currency ?? state.settings.currency;

  const projectEntries = useMemo(
    () =>
      state.entries
        .filter((e) => !projectId || e.projectId === projectId)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.entries, projectId]
  );

  useEffect(() => {
    if (!open) return;
    const pid = defaultProject?.id ?? "";
    setProjectId(pid);
    setClientName(defaultProject?.name ?? "");
    const initialEntries = state.entries.filter(
      (e) => (!pid || e.projectId === pid) && e.status !== "paid"
    );
    setSelectedIds(new Set((initialEntries.length > 0 ? initialEntries : state.entries.filter((e) => e.projectId === pid)).map((e) => e.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleProjectChange = (nextId: string) => {
    setProjectId(nextId);
    const prj = state.projects.find((p) => p.id === nextId);
    if (prj) setClientName(prj.name);
    const matching = state.entries.filter((e) => e.projectId === nextId && e.status !== "paid");
    setSelectedIds(new Set(matching.map((e) => e.id)));
  };

  if (!open) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const chosenEntries = projectEntries.filter((e) => selectedIds.has(e.id));
  const subtotal = chosenEntries.reduce((s, e) => s + e.netAmount, 0);

  const handleDownload = (e: React.FormEvent) => {
    e.preventDefault();
    if (chosenEntries.length === 0) return;

    const bytes = generateInvoicePdfBytes({
      invoiceNumber: invoiceNumber.trim() || `INV-${todayIso}`,
      issueDate,
      dueDate,
      currency,
      fromName: state.settings.name,
      fromEmail: state.settings.email,
      clientName: clientName.trim() || selectedProject?.name || "Client",
      clientEmail: clientEmail.trim() || undefined,
      clientAddress: clientAddress.trim() || undefined,
      items: chosenEntries.map((entry) => {
        const prj = state.projects.find((p) => p.id === entry.projectId);
        const qtyLabel =
          (prj?.billingType ?? "hourly") === "hourly"
            ? `${entry.hours.toFixed(1)}h`
            : `x${entry.quantity}`;
        return {
          date: entry.date,
          description: entry.title,
          qtyLabel,
          rate: entry.rate,
          amount: entry.netAmount,
        };
      }),
      subtotal,
      total: subtotal,
      notes: notes.trim() || undefined,
    });

    downloadBinaryFile(
      `${(invoiceNumber.trim() || "invoice").replace(/[^a-zA-Z0-9_-]/g, "-")}.pdf`,
      bytes,
      "application/pdf"
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-backdrop-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[680px] max-h-[90vh] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 shadow-2xl flex flex-col gap-4 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[var(--t-ink)]">Create PDF Invoice</h2>
            <p className="text-[11px] font-medium text-[var(--t-muted)]">
              Select logged entries and export a clean client invoice PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] flex items-center justify-center text-[var(--t-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleDownload} className="flex flex-col gap-3.5 overflow-y-auto smooth-scroll pr-1 flex-1 min-h-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Project / Client</span>
              <select
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Invoice #</span>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Issued</span>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-2 py-2 text-[11px] font-medium text-[var(--t-ink)] tabular-nums outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Due</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-2 py-2 text-[11px] font-medium text-[var(--t-ink)] tabular-nums outline-none"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Bill To Name</span>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Acme Corp"
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Bill To Email</span>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="billing@client.com"
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Client Address (Optional)</span>
            <input
              type="text"
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              placeholder="Street, City, Country"
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            />
          </label>

          {/* Line Items Picker */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--t-muted)]">
                Select Entries ({chosenEntries.length}/{projectEntries.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    chosenEntries.length === projectEntries.length
                      ? new Set()
                      : new Set(projectEntries.map((e) => e.id))
                  )
                }
                className="font-bold text-[var(--t-primary)] hover:underline cursor-pointer"
              >
                {chosenEntries.length === projectEntries.length ? "Clear all" : "Select all"}
              </button>
            </div>
            <div className="max-h-44 overflow-y-auto smooth-scroll rounded-2xl border border-[var(--t-border)] divide-y divide-[var(--t-divider)]">
              {projectEntries.length === 0 ? (
                <div className="p-4 text-center text-xs text-[var(--t-muted)]">
                  No entries for this project yet.
                </div>
              ) : (
                projectEntries.map((entry) => {
                  const checked = selectedIds.has(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => toggleId(entry.id)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--t-surface-subtle)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`h-4 w-4 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? "bg-[var(--t-primary)] border-[var(--t-primary)] text-[var(--t-primary-ink)]"
                              : "border-[var(--t-border-hover)]"
                          }`}
                        >
                          {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        <span className="truncate font-semibold text-[var(--t-ink)]">
                          {entry.title}
                        </span>
                        <span className="text-[10px] text-[var(--t-muted)] tabular-nums shrink-0">
                          {entry.date}
                        </span>
                      </span>
                      <span className="font-bold text-[var(--t-ink)] tabular-nums shrink-0">
                        {formatCurrency(entry.netAmount, currency, 2)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Payment Instructions / Notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)] resize-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--t-divider)]">
            <div className="text-xs font-semibold text-[var(--t-muted)] tabular-nums">
              Total Due:{" "}
              <span className="text-base font-bold text-[var(--t-ink)]">
                {formatCurrency(subtotal, currency, 2)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={chosenEntries.length === 0}
                className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-40 px-5 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
