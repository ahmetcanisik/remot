import { useEffect, useRef, useState } from "react";
import { Check, FileSpreadsheet, Loader2, Sparkles, Upload, X } from "lucide-react";
import type { ExtractedImportItem, WorkStatus } from "../../types";
import { useApp } from "../../store/AppContext";
import { parseEarningsFile } from "../../lib/fileParser";
import { extractEarningsWithAi, getEffectiveModel, isAiConfigured } from "../../lib/ai";
import { formatCurrency } from "../../lib/analytics";

interface AiImportModalProps {
  open: boolean;
  onClose: () => void;
  initialFile?: File | null;
  onOpenSettings: () => void;
  onImported?: (summary: { addedEntries: number; addedProjects: number }) => void;
}

export function AiImportModal({
  open,
  onClose,
  initialFile,
  onOpenSettings,
  onImported,
}: AiImportModalProps) {
  const { state, importExtractedData } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "parsing" | "extracting" | "review">("idle");
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<ExtractedImportItem[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const configured = isAiConfigured(state.settings.ai);
  const model = getEffectiveModel(state.settings.ai);

  const processFile = async (file: File) => {
    if (!configured) {
      setError("Configure your AI provider and model in Settings first.");
      return;
    }
    setFileName(file.name);
    setError(null);
    setItems([]);
    setStage("parsing");
    try {
      const parsed = await parseEarningsFile(file);
      setStage("extracting");
      const extracted = await extractEarningsWithAi(state.settings.ai, parsed, state);
      setItems(extracted);
      setStage("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import file.");
      setStage("idle");
    }
  };

  useEffect(() => {
    if (!open) {
      setFileName(null);
      setStage("idle");
      setError(null);
      setItems([]);
      return;
    }
    if (initialFile) {
      void processFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFile]);

  if (!open) return null;

  const updateItem = (id: string, patch: Partial<ExtractedImportItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const selectedItems = items.filter((i) => i.selected);
  const selectedTotal = selectedItems.reduce((sum, item) => {
    const prj = state.projects.find((p) => p.id === item.projectId);
    const billing = prj?.billingType ?? "hourly";
    const gross = billing === "hourly" ? item.hours * item.rate : item.quantity * item.rate;
    const fee = (gross * (prj?.feePercent ?? 0)) / 100;
    return sum + (gross - fee);
  }, 0);

  const handleConfirm = () => {
    const result = importExtractedData(items);
    onImported?.(result);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-[760px] max-h-[88vh] rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-border)] p-6 shadow-2xl flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--t-ink)] leading-tight">
                AI Earnings Import
              </h2>
              <p className="text-[11px] font-medium text-[var(--t-muted)]">
                CSV, XLSX, XML, JSON, PDF{configured ? ` · ${model}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] flex items-center justify-center text-[var(--t-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!configured && (
          <div className="rounded-2xl bg-[var(--t-warning-bg)] px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[var(--t-warning)]">
              AI model is not configured yet.
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--t-primary-ink)] shrink-0 cursor-pointer"
            >
              Configure AI
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-[var(--t-danger-bg)] px-4 py-3 text-xs font-semibold text-[var(--t-danger)]">
            {error}
          </div>
        )}

        {/* Idle / Upload Zone */}
        {stage === "idle" && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processFile(file);
            }}
            onClick={() => fileRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-10 flex flex-col items-center justify-center gap-3 text-center transition-colors cursor-pointer ${
              dragOver
                ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)]"
                : "border-[var(--t-border-hover)] bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)]"
            }`}
          >
            <div className="h-12 w-12 rounded-2xl bg-[var(--t-surface)] border border-[var(--t-border)] flex items-center justify-center text-[var(--t-ink)]">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[var(--t-ink)]">
                Drop earnings file or click to browse
              </div>
              <div className="text-xs font-medium text-[var(--t-muted)] mt-1">
                Supports .csv, .xlsx, .xml, .json, .pdf
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {(stage === "parsing" || stage === "extracting") && (
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-10 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--t-primary)]" />
            <div>
              <div className="text-sm font-bold text-[var(--t-ink)]">
                {stage === "parsing" ? "Reading file..." : `Extracting entries with ${model}...`}
              </div>
              {fileName && (
                <div className="text-xs font-medium text-[var(--t-muted)] mt-1 inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {fileName}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Review Table */}
        {stage === "review" && (
          <>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--t-muted)] truncate">
                {fileName} · {items.length} row{items.length === 1 ? "" : "s"} found
              </span>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="font-bold text-[var(--t-primary)] hover:underline shrink-0 cursor-pointer"
              >
                Choose another file
              </button>
            </div>

            <div className="overflow-y-auto overflow-x-auto flex-1 min-h-0 rounded-2xl border border-[var(--t-border)]">
              <div className="divide-y divide-[var(--t-divider)] min-w-[620px]">
                {items.map((item) => {
                  const matchedPrj = state.projects.find((p) => p.id === item.projectId);
                  const billing = matchedPrj?.billingType ?? "hourly";
                  const gross = billing === "hourly" ? item.hours * item.rate : item.quantity * item.rate;
                  const fee = (gross * (matchedPrj?.feePercent ?? 0)) / 100;
                  const net = gross - fee;
                  return (
                    <div
                      key={item.id}
                      className={`grid grid-cols-12 items-center gap-2 px-3 py-2.5 text-xs ${
                        item.selected ? "bg-[var(--t-surface)]" : "bg-[var(--t-surface-subtle)] opacity-55"
                      }`}
                    >
                      <div className="col-span-1 flex justify-center">
                        <button
                          type="button"
                          onClick={() => updateItem(item.id, { selected: !item.selected })}
                          className={`h-5 w-5 rounded-md border flex items-center justify-center cursor-pointer ${
                            item.selected
                              ? "bg-[var(--t-primary)] border-[var(--t-primary)] text-[var(--t-primary-ink)]"
                              : "border-[var(--t-border-hover)] bg-[var(--t-surface)]"
                          }`}
                          aria-label="Toggle row"
                        >
                          {item.selected && <Check className="h-3 w-3" />}
                        </button>
                      </div>

                      <select
                        value={item.projectId || `__new__:${item.projectName}`}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v.startsWith("__new__:")) {
                            updateItem(item.id, {
                              projectId: "",
                              projectName: v.slice("__new__:".length),
                            });
                          } else {
                            const found = state.projects.find((p) => p.id === v);
                            updateItem(item.id, {
                              projectId: v,
                              projectName: found?.name ?? item.projectName,
                              platform: found?.platform ?? item.platform,
                              sector: found?.sector ?? item.sector,
                            });
                          }
                        }}
                        className="col-span-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-2 py-1.5 font-semibold text-[var(--t-ink)] outline-none"
                      >
                        {state.projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                        {!item.projectId && (
                          <option value={`__new__:${item.projectName}`}>
                            New: {item.projectName}
                          </option>
                        )}
                      </select>

                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateItem(item.id, { title: e.target.value })}
                        className="col-span-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-2 py-1.5 font-medium text-[var(--t-ink)] outline-none"
                      />

                      <input
                        type="date"
                        value={item.date}
                        onChange={(e) => updateItem(item.id, { date: e.target.value })}
                        className="col-span-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-2 py-1.5 font-medium text-[var(--t-ink)] tabular-nums outline-none"
                      />

                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={item.hours}
                        onChange={(e) => updateItem(item.id, { hours: Math.max(0, Number(e.target.value) || 0) })}
                        title="Hours"
                        className="col-span-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-1.5 py-1.5 font-medium text-[var(--t-ink)] tabular-nums outline-none"
                      />

                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.rate}
                        onChange={(e) => updateItem(item.id, { rate: Math.max(0, Number(e.target.value) || 0) })}
                        title="Rate"
                        className="col-span-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-1.5 py-1.5 font-medium text-[var(--t-ink)] tabular-nums outline-none"
                      />

                      <select
                        value={item.status}
                        onChange={(e) => updateItem(item.id, { status: e.target.value as WorkStatus })}
                        className="col-span-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-1 py-1.5 font-medium text-[var(--t-ink)] outline-none"
                      >
                        <option value="paid">Paid</option>
                        <option value="pending_payout">Pending</option>
                        <option value="review">Review</option>
                        <option value="active">Active</option>
                      </select>

                      <div className="col-span-1 text-right font-bold text-[var(--t-ink)] tabular-nums">
                        {formatCurrency(net, state.settings.currency, 0)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs font-semibold text-[var(--t-muted)] tabular-nums">
                Selected: <span className="text-[var(--t-ink)] font-bold">{selectedItems.length}</span> · Total:{" "}
                <span className="text-[var(--t-ink)] font-bold">
                  {formatCurrency(selectedTotal, state.settings.currency, 2)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-5 py-2 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={handleConfirm}
                  className="rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-40 px-5 py-2 text-xs font-bold text-[var(--t-primary-ink)] tabular-nums cursor-pointer"
                >
                  Import ({selectedItems.length})
                </button>
              </div>
            </div>
          </>
        )}

        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xml,.json,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processFile(file);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
