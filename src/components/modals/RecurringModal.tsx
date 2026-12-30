import { useState } from "react";
import { Pause, Play, Plus, Repeat, Trash2, X } from "lucide-react";
import type { RecurringFrequency, TodoPriority } from "../../types";
import { useApp } from "../../store/AppContext";

interface RecurringModalProps {
  open: boolean;
  onClose: () => void;
  defaultKind: "entry" | "todo";
}

export function RecurringModal({ open, onClose, defaultKind }: RecurringModalProps) {
  const { state, addRecurringRule, toggleRecurringRule, deleteRecurringRule } = useApp();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>(
    defaultKind === "entry" ? "monthly" : "weekly"
  );
  const [nextRunDate, setNextRunDate] = useState(todayIso);
  const [projectId, setProjectId] = useState(state.projects[0]?.id ?? "");
  const [hours, setHours] = useState("1");
  const [rate, setRate] = useState(String(state.projects[0]?.defaultRate ?? 0));
  const [priority, setPriority] = useState<TodoPriority>("medium");

  if (!open) return null;

  const rules = (state.recurringRules ?? []).filter((r) => r.kind === defaultKind);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    if (defaultKind === "entry" && !projectId) return;

    addRecurringRule({
      kind: defaultKind,
      title: clean,
      frequency,
      nextRunDate,
      active: true,
      projectId: projectId || undefined,
      hours: defaultKind === "entry" ? Math.max(0, Number(hours) || 0) : undefined,
      quantity: defaultKind === "entry" ? 1 : undefined,
      rate: defaultKind === "entry" ? Math.max(0, Number(rate) || 0) : undefined,
      priority: defaultKind === "todo" ? priority : undefined,
    });
    setTitle("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-backdrop-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] max-h-[88vh] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 shadow-2xl flex flex-col gap-4 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center">
              <Repeat className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--t-ink)] leading-tight">
                {defaultKind === "entry" ? "Recurring Retainers" : "Recurring Todos"}
              </h2>
              <p className="text-[11px] font-medium text-[var(--t-muted)]">
                Auto-created automatically when their scheduled date arrives.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-4 flex flex-col gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              defaultKind === "entry"
                ? "e.g. Monthly Design Retainer"
                : "e.g. Submit weekly timesheet"
            }
            className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            required
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] outline-none"
            >
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly</option>
              <option value="monthly">Monthly</option>
            </select>

            <input
              type="date"
              value={nextRunDate}
              onChange={(e) => setNextRunDate(e.target.value)}
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-2 text-xs font-medium text-[var(--t-ink)] tabular-nums outline-none"
            />

            <select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                const p = state.projects.find((item) => item.id === e.target.value);
                if (p && defaultKind === "entry") setRate(String(p.defaultRate));
              }}
              className="col-span-2 sm:col-span-1 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] outline-none"
            >
              {defaultKind === "todo" && <option value="">No project</option>}
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {defaultKind === "entry" ? (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.5"
                min="0"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="Hours"
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] tabular-nums outline-none"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="Rate / Flat Amount"
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] tabular-nums outline-none"
              />
            </div>
          ) : (
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TodoPriority)}
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-semibold text-[var(--t-ink)] outline-none"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          )}

          <button
            type="submit"
            disabled={!title.trim() || (defaultKind === "entry" && !projectId)}
            className="btn-primary self-end inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] px-4 py-2 text-xs font-bold text-[var(--t-primary-ink)] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Rule
          </button>
        </form>

        <div className="overflow-y-auto smooth-scroll flex-1 min-h-0 flex flex-col gap-2">
          {rules.length === 0 ? (
            <div className="py-8 text-center text-xs font-medium text-[var(--t-muted)]">
              No recurring rules configured yet.
            </div>
          ) : (
            rules.map((rule) => {
              const prj = rule.projectId ? state.projects.find((p) => p.id === rule.projectId) : undefined;
              return (
                <div
                  key={rule.id}
                  className={`rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-4 py-3 flex items-center justify-between gap-3 ${
                    rule.active ? "" : "opacity-60"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--t-ink)] truncate">{rule.title}</div>
                    <div className="text-[11px] text-[var(--t-muted)] tabular-nums mt-0.5 capitalize">
                      {rule.frequency} · Next: {rule.nextRunDate}
                      {prj ? ` · ${prj.name}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleRecurringRule(rule.id)}
                      title={rule.active ? "Pause" : "Resume"}
                      className="h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-ink)] cursor-pointer"
                    >
                      {rule.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecurringRule(rule.id)}
                      title="Delete"
                      className="h-7 w-7 rounded-full hover:bg-[var(--t-danger-bg)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
