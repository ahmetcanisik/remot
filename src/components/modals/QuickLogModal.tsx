import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { WorkEntry, WorkStatus } from "../../types";
import { useApp } from "../../store/AppContext";
import { CURRENCY_SYMBOLS } from "../../lib/analytics";

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  editingEntry?: WorkEntry | null;
  defaultProjectId?: string;
}

export function QuickLogModal({
  open,
  onClose,
  editingEntry,
  defaultProjectId,
}: QuickLogModalProps) {
  const { state, addEntry, updateEntry } = useApp();
  const currencySym = CURRENCY_SYMBOLS[state.settings.currency];

  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState("2");
  const [quantity, setQuantity] = useState("1");
  const [rate, setRate] = useState("30");
  const [status, setStatus] = useState<WorkStatus>("pending_payout");

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      setProjectId(editingEntry.projectId);
      setTitle(editingEntry.title);
      setDate(editingEntry.date);
      setHours(String(editingEntry.hours));
      setQuantity(String(editingEntry.quantity));
      setRate(String(editingEntry.rate));
      setStatus(editingEntry.status);
    } else {
      const initial =
        state.projects.find((p) => p.id === defaultProjectId) ?? state.projects[0];
      setProjectId(initial?.id ?? "");
      setTitle("");
      setDate(new Date().toISOString().slice(0, 10));
      setHours("2");
      setQuantity("1");
      setRate(initial ? String(initial.defaultRate) : "25");
      setStatus("active");
    }
  }, [open, editingEntry, defaultProjectId, state.projects]);

  if (!open) return null;

  const selectedProject = state.projects.find((p) => p.id === projectId);
  const billingType = selectedProject?.billingType ?? "hourly";
  const hrsNum = Math.max(0, Number(hours) || 0);
  const qtyNum = Math.max(0, Number(quantity) || 0);
  const rateNum = Math.max(0, Number(rate) || 0);
  const gross = billingType === "hourly" ? hrsNum * rateNum : qtyNum * rateNum;
  const fee = (gross * (selectedProject?.feePercent ?? 0)) / 100;
  const net = gross - fee;

  const handleProjectChange = (id: string) => {
    setProjectId(id);
    const p = state.projects.find((item) => item.id === id);
    if (p && !editingEntry) {
      setRate(String(p.defaultRate));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    if (editingEntry) {
      updateEntry({
        ...editingEntry,
        projectId,
        title: title.trim() || "Work Session",
        date,
        hours: hrsNum,
        quantity: qtyNum || 1,
        rate: rateNum,
        status,
      });
    } else {
      addEntry({
        projectId,
        title: title.trim() || "Work Session",
        date,
        hours: hrsNum,
        quantity: qtyNum || 1,
        rate: rateNum,
        status,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-backdrop-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 shadow-2xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-[var(--t-ink)]">
            {editingEntry ? "Edit Entry" : "Log Work"}
          </h2>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] flex items-center justify-center text-[var(--t-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {state.projects.length === 0 ? (
          <div className="py-6 text-center text-sm text-[var(--t-muted)]">
            Add a project first before logging work.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Project</span>
                <select
                  value={projectId}
                  onChange={(e) => handleProjectChange(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  required
                >
                  {state.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.platform && p.platform !== p.name ? `${p.name} (${p.platform})` : p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  required
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Task</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. RLHF Evaluation Batch"
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                required
              />
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Hours</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
                />
              </label>

              {billingType !== "hourly" ? (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">
                    {billingType === "task" ? "Tasks" : "Units"}
                  </span>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
                  />
                </label>
              ) : (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as WorkStatus)}
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  >
                    <option value="active">Active</option>
                    <option value="review">Review</option>
                    <option value="pending_payout">Pending</option>
                    <option value="paid">Paid</option>
                  </select>
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">
                  Rate ({currencySym})
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
                />
              </label>
            </div>

            {billingType !== "hourly" && (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Status</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as WorkStatus)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                >
                  <option value="active">Active</option>
                  <option value="review">Review</option>
                  <option value="pending_payout">Pending Payout</option>
                  <option value="paid">Paid</option>
                </select>
              </label>
            )}

            <div className="flex items-center justify-between rounded-2xl bg-[var(--t-surface-hover)] px-4 py-3 mt-1">
              <div className="text-xs font-medium text-[var(--t-muted)]">
                Net estimate{selectedProject?.feePercent ? ` (-${selectedProject.feePercent}% fee)` : ""}
              </div>
              <div className="text-lg font-bold text-[var(--t-ink)] tabular-nums">
                {currencySym}
                {net.toFixed(2)}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-5 py-2.5 text-sm font-semibold text-[var(--t-ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-6 py-2.5 text-sm font-semibold text-[var(--t-primary-ink)] cursor-pointer"
              >
                {editingEntry ? "Save" : "Add Log"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
