import { useRef, useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import type { AiProviderId, CurrencyCode } from "../types";
import { useApp } from "../store/AppContext";
import { useUpdater } from "../store/UpdaterContext";
import {
  downloadBinaryFile,
  downloadTextFile,
  entriesToCsv,
  entriesToPdfBytes,
  entriesToXlsxBytes,
  entriesToXml,
  type DataFormat,
} from "../lib/analytics";
import { openExternalUrl, RELEASES_URL } from "../lib/updater";
import { AI_PROVIDERS, getProviderMeta, isAiConfigured } from "../lib/ai";

const OTHER_MODEL = "__other__";

const FORMAT_ACCEPT: Record<DataFormat, string> = {
  json: "application/json,.json",
  csv: "text/csv,.csv",
  xml: "application/xml,text/xml,.xml",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx",
  pdf: "application/pdf,.pdf",
};

interface SettingsPageProps {
  onOpenImport: (file?: File) => void;
}

export function SettingsPage({ onOpenImport }: SettingsPageProps) {
  const { state, updateSettings, importJson, clearAllData } = useApp();
  const updater = useUpdater();
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [dataFormat, setDataFormat] = useState<DataFormat>("json");
  const [confirmReset, setConfirmReset] = useState(false);

  const ai = state.settings.ai;
  const providerMeta = getProviderMeta(ai.provider);
  const isCustomModel =
    ai.useCustomModel || ai.provider === "custom" || providerMeta.models.length === 0;
  const aiReady = isAiConfigured(ai);

  const updateAi = (patch: Partial<typeof ai>) => {
    updateSettings({ ai: { ...ai, ...patch } });
  };

  const handleProviderChange = (provider: AiProviderId) => {
    const meta = getProviderMeta(provider);
    updateAi({
      provider,
      model: meta.models[0] ?? "",
      useCustomModel: provider === "custom" || meta.models.length === 0,
      baseUrl:
        provider === "ollama"
          ? ai.baseUrl || meta.defaultBaseUrl
          : provider === "custom"
          ? ai.baseUrl
          : "",
    });
  };

  const handleModelSelect = (value: string) => {
    if (value === OTHER_MODEL) {
      updateAi({ useCustomModel: true, customModel: ai.customModel || ai.model });
    } else {
      updateAi({ useCustomModel: false, model: value });
    }
  };

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const handleExport = () => {
    const date = new Date().toISOString().slice(0, 10);
    if (dataFormat === "json") {
      downloadTextFile(
        `remot-backup-${date}.json`,
        JSON.stringify(state, null, 2),
        "application/json"
      );
    } else if (dataFormat === "csv") {
      downloadTextFile(
        `remot-entries-${date}.csv`,
        entriesToCsv(state.entries, state.platforms),
        "text/csv;charset=utf-8"
      );
    } else if (dataFormat === "xml") {
      downloadTextFile(
        `remot-entries-${date}.xml`,
        entriesToXml(state.entries, state.platforms, state.settings.currency),
        "application/xml;charset=utf-8"
      );
    } else if (dataFormat === "xlsx") {
      downloadBinaryFile(
        `remot-entries-${date}.xlsx`,
        entriesToXlsxBytes(state.entries, state.platforms),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
    } else if (dataFormat === "pdf") {
      downloadBinaryFile(
        `remot-statement-${date}.pdf`,
        entriesToPdfBytes(state.entries, state.platforms, state.settings.currency),
        "application/pdf"
      );
    }
    flash(`Exported ${dataFormat.toUpperCase()}.`);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (dataFormat === "json") {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result ?? "");
        const ok = importJson(text);
        if (ok) {
          flash("Backup imported.");
        } else {
          onOpenImport(file);
        }
      };
      reader.readAsText(file);
      return;
    }

    onOpenImport(file);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    setConfirmReset(false);
    clearAllData();
  };

  return (
    <div className="flex flex-col gap-5 max-w-[820px]">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Settings
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Profile, themes, AI model, backups, and version.
          </p>
        </div>
        {notice && (
          <span className="rounded-full bg-[var(--t-accent-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--t-accent-soft-ink)]">
            {notice}
          </span>
        )}
      </div>

      {/* Profile & Goals */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4">
        <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Profile & Goals</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Name</span>
            <input
              type="text"
              value={state.settings.name}
              onChange={(e) => updateSettings({ name: e.target.value })}
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Email</span>
            <input
              type="email"
              value={state.settings.email}
              onChange={(e) => updateSettings({ email: e.target.value })}
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Currency</span>
            <select
              value={state.settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value as CurrencyCode })}
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="TRY">TRY (₺)</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Monthly Goal</span>
              <input
                type="number"
                min="0"
                step="100"
                value={state.settings.monthlyGoal}
                onChange={(e) =>
                  updateSettings({ monthlyGoal: Math.max(0, Number(e.target.value) || 0) })
                }
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Weekly Hrs</span>
              <input
                type="number"
                min="0"
                step="1"
                value={state.settings.weeklyHoursGoal}
                onChange={(e) =>
                  updateSettings({ weeklyHoursGoal: Math.max(0, Number(e.target.value) || 0) })
                }
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Themes */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4">
        <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Themes</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Obsidian Lime */}
          <button
            type="button"
            onClick={() => updateSettings({ theme: "obsidian" })}
            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              state.settings.theme === "obsidian"
                ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/15"
                : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] hover:border-[var(--t-border-hover)]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex -space-x-1.5 shrink-0">
                <span className="h-6 w-6 rounded-full bg-[#18181B] border-2 border-white" />
                <span className="h-6 w-6 rounded-full bg-[#D4F35E] border-2 border-white" />
                <span className="h-6 w-6 rounded-full bg-[#B8B3F7] border-2 border-white" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[var(--t-ink)]">Obsidian Lime</div>
                <div className="text-[11px] font-medium text-[var(--t-muted)]">
                  Dark shell · Lime accent
                </div>
              </div>
            </div>
            {state.settings.theme === "obsidian" && (
              <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center shrink-0">
                <Check className="h-3 w-3" />
              </span>
            )}
          </button>

          {/* Nordic Calm */}
          <button
            type="button"
            onClick={() => updateSettings({ theme: "nordic" })}
            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              state.settings.theme === "nordic"
                ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/15"
                : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] hover:border-[var(--t-border-hover)]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex -space-x-1.5 shrink-0">
                <span className="h-6 w-6 rounded-full bg-[#F6F8FA] border-2 border-[#E4E9EE]" />
                <span className="h-6 w-6 rounded-full bg-[#2F6FED] border-2 border-white" />
                <span className="h-6 w-6 rounded-full bg-[#2E7D61] border-2 border-white" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[var(--t-ink)]">Nordic Calm</div>
                <div className="text-[11px] font-medium text-[var(--t-muted)]">
                  Light shell · Crisp blue
                </div>
              </div>
            </div>
            {state.settings.theme === "nordic" && (
              <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center shrink-0">
                <Check className="h-3 w-3" />
              </span>
            )}
          </button>
        </div>
      </div>

      {/* AI Model */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--t-primary)]" />
            <h2 className="text-[15px] font-bold text-[var(--t-ink)]">AI Model</h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
              aiReady
                ? "bg-[var(--t-success-bg)] text-[var(--t-success)]"
                : "bg-[var(--t-passive-bg)] text-[var(--t-passive)]"
            }`}
          >
            {aiReady ? "Ready" : "Not Set"}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {AI_PROVIDERS.map((p) => {
            const active = ai.provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleProviderChange(p.id)}
                className={`rounded-2xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] text-[var(--t-ink)]"
                    : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] text-[var(--t-muted)] hover:border-[var(--t-border-hover)] hover:text-[var(--t-ink)]"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {providerMeta.models.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Model</span>
              <select
                value={isCustomModel ? OTHER_MODEL : ai.model}
                onChange={(e) => handleModelSelect(e.target.value)}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              >
                {providerMeta.models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                <option value={OTHER_MODEL}>Other</option>
              </select>
            </label>
          )}

          {isCustomModel && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Custom Model</span>
              <input
                type="text"
                value={ai.customModel}
                onChange={(e) => updateAi({ customModel: e.target.value, useCustomModel: true })}
                placeholder="e.g. gpt-4.1-mini"
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              />
            </label>
          )}

          {providerMeta.needsBaseUrl && (
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Base URL</span>
              <input
                type="url"
                value={ai.baseUrl}
                onChange={(e) => updateAi({ baseUrl: e.target.value })}
                placeholder={providerMeta.defaultBaseUrl || "https://api.example.com/v1"}
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              />
            </label>
          )}

          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-[var(--t-muted)]">
              API Key{providerMeta.requiresApiKey ? "" : " (Optional)"}
            </span>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={ai.apiKey}
                onChange={(e) => updateAi({ apiKey: e.target.value })}
                placeholder={providerMeta.requiresApiKey ? "sk-..." : "Optional"}
                className="w-full rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
                aria-label={showKey ? "Hide API key" : "Show API key"}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>
        </div>
      </div>

      {/* App Version & Updates */}
      <div className="rounded-[24px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--t-hero-muted)] uppercase">
                Version
              </span>
              <span className="rounded-full bg-[var(--t-hero-control)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--t-hero-ink)]">
                {updater.platform}
              </span>
            </div>
            <div className="text-2xl font-bold mt-1 tabular-nums">v{updater.currentVersion}</div>
            {updater.platform !== "web" && (
              <div className="text-xs text-[var(--t-hero-muted)] mt-0.5">
                {updater.status === "checking" && "Checking GitHub Releases..."}
                {updater.status === "up_to_date" && "You are on the latest version."}
                {updater.status === "available" &&
                  updater.updateInfo &&
                  `v${updater.updateInfo.version} is available.`}
                {updater.status === "downloading" &&
                  `Downloading update (${Math.round(updater.progress)}%)...`}
                {updater.status === "ready" && "Restarting to apply update..."}
                {updater.status === "error" && (updater.error ?? "Update check failed.")}
                {updater.status === "idle" && "Auto-checks run from GitHub Releases."}
              </div>
            )}
          </div>

          {updater.platform !== "web" && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => void updater.checkNow(false)}
                disabled={updater.status === "checking" || updater.status === "downloading"}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-control)] hover:bg-[var(--t-hero-control-hover)] disabled:opacity-50 px-5 py-2.5 text-xs font-semibold text-[var(--t-hero-ink)] cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${updater.status === "checking" ? "animate-spin" : ""}`}
                />
                Check Updates
              </button>

              {updater.status === "available" && (
                <button
                  onClick={() => void updater.installNow()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-hero-accent)] hover:opacity-90 px-5 py-2.5 text-xs font-bold text-[var(--t-hero-accent-ink)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {updater.platform === "android" ? "Download APK" : "Update Now"}
                </button>
              )}

              <button
                onClick={() => void openExternalUrl(RELEASES_URL)}
                title="GitHub Releases"
                className="h-9 w-9 rounded-full bg-[var(--t-hero-control)] hover:bg-[var(--t-hero-control-hover)] flex items-center justify-center text-[var(--t-hero-ink)] cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {updater.platform !== "web" && updater.status === "downloading" && (
          <div className="h-2 w-full rounded-full bg-[var(--t-hero-control)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--t-hero-accent)] transition-all duration-200"
              style={{ width: `${Math.max(4, Math.round(updater.progress))}%` }}
            />
          </div>
        )}

        {updater.platform !== "web" &&
          updater.updateInfo?.notes &&
          updater.status === "available" && (
            <pre className="rounded-2xl bg-[var(--t-hero-control)] p-3.5 text-[11px] text-[var(--t-hero-ink)] whitespace-pre-wrap font-sans max-h-36 overflow-y-auto">
              {updater.updateInfo.notes}
            </pre>
          )}
      </div>

      {/* Data Management */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4">
        <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Data</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={dataFormat}
            onChange={(e) => setDataFormat(e.target.value as DataFormat)}
            aria-label="Data format"
            className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-4 py-2 text-xs font-bold uppercase text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)] cursor-pointer"
          >
            <option value="json">JSON</option>
            <option value="csv">CSV</option>
            <option value="xml">XML</option>
            <option value="xlsx">XLSX</option>
            <option value="pdf">PDF</option>
          </select>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--t-primary-ink)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>

          <button
            type="button"
            onClick={handleReset}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              confirmReset
                ? "bg-[var(--t-danger)] text-white"
                : "bg-[var(--t-danger-bg)] text-[var(--t-danger)] hover:opacity-90"
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {confirmReset ? "Confirm Reset" : "Reset"}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={FORMAT_ACCEPT[dataFormat]}
          onChange={handleImport}
          className="hidden"
        />
      </div>
    </div>
  );
}
