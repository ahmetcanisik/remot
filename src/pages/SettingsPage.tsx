import { useRef, useState } from "react";
import { Download, ExternalLink, RefreshCw, RotateCcw, Trash2, Upload } from "lucide-react";
import type { CurrencyCode } from "../types";
import { useApp } from "../store/AppContext";
import { useUpdater } from "../store/UpdaterContext";
import { downloadTextFile, entriesToCsv } from "../lib/analytics";
import { openExternalUrl, RELEASES_URL } from "../lib/updater";

export function SettingsPage() {
  const { state, updateSettings, importJson, loadSampleData, clearAllData } = useApp();
  const updater = useUpdater();
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const handleExportJson = () => {
    downloadTextFile(
      `remot-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(state, null, 2),
      "application/json"
    );
    flash("Backup exported.");
  };

  const handleExportCsv = () => {
    downloadTextFile(
      `remot-entries-${new Date().toISOString().slice(0, 10)}.csv`,
      entriesToCsv(state.entries, state.platforms),
      "text/csv;charset=utf-8"
    );
    flash("CSV exported.");
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importJson(String(reader.result ?? ""));
      flash(ok ? "Backup imported." : "Invalid JSON file.");
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="flex flex-col gap-5 max-w-[820px]">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#16161A] leading-tight">
            Settings
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[#787885] mt-0.5">
            Profile, goals, backups, and app updates.
          </p>
        </div>
        {notice && (
          <span className="rounded-full bg-[#D4F35E] px-3.5 py-1.5 text-xs font-bold text-[#18181B]">
            {notice}
          </span>
        )}
      </div>

      {/* Profile & Goals */}
      <div className="rounded-[24px] bg-white p-6 flex flex-col gap-4">
        <h2 className="text-[15px] font-bold text-[#16161A]">Profile & Goals</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#787885]">Name</span>
            <input
              type="text"
              value={state.settings.name}
              onChange={(e) => updateSettings({ name: e.target.value })}
              className="rounded-2xl border border-[#E4E4E8] bg-[#F7F7F9] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#18181B]"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#787885]">Email</span>
            <input
              type="email"
              value={state.settings.email}
              onChange={(e) => updateSettings({ email: e.target.value })}
              className="rounded-2xl border border-[#E4E4E8] bg-[#F7F7F9] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#18181B]"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#787885]">Currency</span>
            <select
              value={state.settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value as CurrencyCode })}
              className="rounded-2xl border border-[#E4E4E8] bg-[#F7F7F9] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#18181B]"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="TRY">TRY (₺)</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#787885]">Monthly Goal</span>
              <input
                type="number"
                min="0"
                step="100"
                value={state.settings.monthlyGoal}
                onChange={(e) => updateSettings({ monthlyGoal: Math.max(0, Number(e.target.value) || 0) })}
                className="rounded-2xl border border-[#E4E4E8] bg-[#F7F7F9] px-3 py-2.5 text-sm font-medium tabular-nums outline-none focus:border-[#18181B]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#787885]">Weekly Hrs</span>
              <input
                type="number"
                min="0"
                step="1"
                value={state.settings.weeklyHoursGoal}
                onChange={(e) =>
                  updateSettings({ weeklyHoursGoal: Math.max(0, Number(e.target.value) || 0) })
                }
                className="rounded-2xl border border-[#E4E4E8] bg-[#F7F7F9] px-3 py-2.5 text-sm font-medium tabular-nums outline-none focus:border-[#18181B]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* App Version & Updates */}
      <div className="rounded-[24px] bg-[#1F1F23] text-white p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white/60 uppercase">Version</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-white/80">
                {updater.platform}
              </span>
            </div>
            <div className="text-2xl font-bold mt-1 tabular-nums">v{updater.currentVersion}</div>
            <div className="text-xs text-white/60 mt-0.5">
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
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => void updater.checkNow(false)}
              disabled={updater.status === "checking" || updater.status === "downloading"}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-50 px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${updater.status === "checking" ? "animate-spin" : ""}`}
              />
              Check Updates
            </button>

            {updater.status === "available" && (
              <button
                onClick={() => void updater.installNow()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D4F35E] hover:bg-[#c8eb45] px-5 py-2.5 text-xs font-bold text-[#18181B] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {updater.platform === "android" ? "Download APK" : "Update Now"}
              </button>
            )}

            <button
              onClick={() => void openExternalUrl(RELEASES_URL)}
              title="GitHub Releases"
              className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {updater.status === "downloading" && (
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#D4F35E] transition-all duration-200"
              style={{ width: `${Math.max(4, Math.round(updater.progress))}%` }}
            />
          </div>
        )}

        {updater.updateInfo?.notes && updater.status === "available" && (
          <pre className="rounded-2xl bg-white/5 p-3.5 text-[11px] text-white/75 whitespace-pre-wrap font-sans max-h-36 overflow-y-auto">
            {updater.updateInfo.notes}
          </pre>
        )}
      </div>

      {/* Data Management */}
      <div className="rounded-[24px] bg-white p-6 flex flex-col gap-4">
        <h2 className="text-[15px] font-bold text-[#16161A]">Data</h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] hover:bg-[#2A2A2F] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEFF1] hover:bg-[#E4E4E8] px-4 py-2 text-xs font-semibold text-[#16161A] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEFF1] hover:bg-[#E4E4E8] px-4 py-2 text-xs font-semibold text-[#16161A] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            onClick={() => {
              loadSampleData();
              flash("Sample data loaded.");
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEFF1] hover:bg-[#D4F35E] px-4 py-2 text-xs font-semibold text-[#16161A] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Load Demo Data
          </button>
          <button
            onClick={() => {
              clearAllData();
              flash("All data cleared.");
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-red-50 hover:bg-red-100 px-4 py-2 text-xs font-semibold text-red-600 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
      </div>
    </div>
  );
}
