import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import {
  PROJECT_COLORS,
  SECTORS,
  getAvailablePlatforms,
  type BillingType,
  type CurrencyCode,
  type PayoutCycle,
  type Project,
  type ProjectColor,
  type ProjectStatus,
  type Sector,
} from "../../types";
import { useApp } from "../../store/AppContext";
import { CURRENCY_SYMBOLS } from "../../lib/analytics";

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  editingProject?: Project | null;
}

const OTHER_PLATFORM = "__other__";
const COLOR_OPTIONS: ProjectColor[] = ["lavender", "charcoal", "lime", "indigo", "slate", "emerald"];

export function ProjectModal({ open, onClose, editingProject }: ProjectModalProps) {
  const { state, addProject, updateProject } = useApp();
  const sym = CURRENCY_SYMBOLS[state.settings.currency];

  const availablePlatforms = useMemo(
    () => getAvailablePlatforms(state.projects, state.settings.customPlatforms),
    [state.projects, state.settings.customPlatforms]
  );

  const [name, setName] = useState("");
  const [platformSelect, setPlatformSelect] = useState<string>(availablePlatforms[0] ?? "Outlier");
  const [customPlatform, setCustomPlatform] = useState("");
  const [sector, setSector] = useState<Sector>("AI Training");
  const [billingType, setBillingType] = useState<BillingType>("hourly");
  const [defaultRate, setDefaultRate] = useState("25");
  const [feePercent, setFeePercent] = useState("0");
  const [payoutCycle, setPayoutCycle] = useState<PayoutCycle>("weekly");
  const [color, setColor] = useState<ProjectColor>("lavender");
  const [currency, setCurrency] = useState<CurrencyCode | "">("");
  const [portalUrl, setPortalUrl] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");

  useEffect(() => {
    if (!open) return;
    if (editingProject) {
      setName(editingProject.name);
      const plat = editingProject.platform || editingProject.name;
      const match = availablePlatforms.find((p) => p.toLowerCase() === plat.toLowerCase());
      if (match) {
        setPlatformSelect(match);
        setCustomPlatform("");
      } else {
        setPlatformSelect(OTHER_PLATFORM);
        setCustomPlatform(plat);
      }
      setSector(editingProject.sector);
      setBillingType(editingProject.billingType);
      setDefaultRate(String(editingProject.defaultRate));
      setFeePercent(String(editingProject.feePercent));
      setPayoutCycle(editingProject.payoutCycle);
      setColor(editingProject.color);
      setCurrency(editingProject.currency ?? "");
      setPortalUrl(editingProject.portalUrl ?? "");
      setStatus(editingProject.status);
    } else {
      setName("");
      setPlatformSelect(availablePlatforms[0] ?? "Outlier");
      setCustomPlatform("");
      setSector("AI Training");
      setBillingType("hourly");
      setDefaultRate("25");
      setFeePercent("0");
      setPayoutCycle("weekly");
      setColor("lavender");
      setCurrency("");
      setPortalUrl("");
      setStatus("active");
    }
  }, [open, editingProject, availablePlatforms]);

  if (!open) return null;

  const isCustomPlatform = platformSelect === OTHER_PLATFORM;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedPlatform = isCustomPlatform ? customPlatform.trim() : platformSelect;
    const payload = {
      name: name.trim(),
      platform: resolvedPlatform,
      sector,
      billingType,
      defaultRate: Math.max(0, Number(defaultRate) || 0),
      feePercent: Math.min(99, Math.max(0, Number(feePercent) || 0)),
      payoutCycle,
      color,
      currency: currency || undefined,
      portalUrl: portalUrl.trim() || undefined,
      status,
    };
    if (!payload.name || !payload.platform) return;
    if (editingProject) {
      updateProject({ ...editingProject, ...payload });
    } else {
      addProject(payload);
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
            {editingProject ? "Edit Project" : "Add Project"}
          </h2>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] flex items-center justify-center text-[var(--t-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. RLHF Math"
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              required
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Platform</span>
              <select
                value={platformSelect}
                onChange={(e) => setPlatformSelect(e.target.value)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                {availablePlatforms.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
                <option value={OTHER_PLATFORM}>Other</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Sector</span>
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value as Sector)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                {SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isCustomPlatform && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Custom Platform</span>
              <input
                type="text"
                value={customPlatform}
                onChange={(e) => setCustomPlatform(e.target.value)}
                placeholder="e.g. Toloka"
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                required
              />
            </label>
          )}

          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Billing</span>
              <select
                value={billingType}
                onChange={(e) => setBillingType(e.target.value as BillingType)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                <option value="hourly">Hourly</option>
                <option value="task">Per Task</option>
                <option value="project">Project</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Rate ({sym})</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={defaultRate}
                onChange={(e) => setDefaultRate(e.target.value)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Fee (%)</span>
              <input
                type="number"
                step="0.5"
                min="0"
                max="99"
                value={feePercent}
                onChange={(e) => setFeePercent(e.target.value)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Payout Cycle</span>
              <select
                value={payoutCycle}
                onChange={(e) => setPayoutCycle(e.target.value as PayoutCycle)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
                <option value="per_task">Per Task</option>
                <option value="manual">Manual</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode | "")}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                <option value="">Default ({state.settings.currency})</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="TRY">TRY (₺)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Portal URL</span>
            <input
              type="url"
              value={portalUrl}
              onChange={(e) => setPortalUrl(e.target.value)}
              placeholder="https://app.outlier.ai"
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Color</span>
            <div className="flex items-center gap-2.5">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                    color === c ? "ring-2 ring-offset-2 ring-[var(--t-primary)] scale-105" : ""
                  }`}
                  style={{ backgroundColor: PROJECT_COLORS[c].hex }}
                  aria-label={c}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 mt-2">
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
              {editingProject ? "Save" : "Add"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
