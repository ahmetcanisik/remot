import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  MonitorSmartphone,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  AVATAR_COLORS,
  type ActiveSessionInfo,
  type AiProviderId,
  type AvatarColor,
  type CurrencyCode,
} from "../types";
import { useApp } from "../store/AppContext";
import { useAuth } from "../store/AuthContext";
import { useNotifications } from "../store/NotificationContext";
import { useUpdater } from "../store/UpdaterContext";
import { evaluatePasswordStrength, getInitials } from "../lib/auth";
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
import type { SettingsSectionId } from "../lib/globalSearch";

const OTHER_MODEL = "__other__";

const FORMAT_ACCEPT: Record<DataFormat, string> = {
  json: "application/json,.json",
  csv: "text/csv,.csv",
  xml: "application/xml,text/xml,.xml",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx",
  pdf: "application/pdf,.pdf",
};

const AVATAR_COLOR_KEYS: AvatarColor[] = [
  "obsidian",
  "lime",
  "lavender",
  "blue",
  "emerald",
  "rose",
];

interface SettingsPageProps {
  onOpenImport: (file?: File) => void;
  onOpenLegal?: (doc: "privacy" | "terms") => void;
  focusSection?: SettingsSectionId | null;
  onFocusSectionHandled?: () => void;
}

export function SettingsPage({
  onOpenImport,
  onOpenLegal,
  focusSection,
  onFocusSectionHandled,
}: SettingsPageProps) {
  const [highlightedSection, setHighlightedSection] = useState<SettingsSectionId | null>(null);

  useEffect(() => {
    if (!focusSection) return;
    const el = document.getElementById(`settings-section-${focusSection}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedSection(focusSection);
      const timer = window.setTimeout(() => setHighlightedSection(null), 1800);
      onFocusSectionHandled?.();
      return () => window.clearTimeout(timer);
    }
    onFocusSectionHandled?.();
  }, [focusSection, onFocusSectionHandled]);

  const sectionRing = (id: SettingsSectionId) =>
    highlightedSection === id ? "ring-2 ring-[var(--t-primary)] transition-shadow" : "";
  const { state, fxRates, fxUpdatedAt, refreshFxRates, updateSettings, importJson, clearAllData } = useApp();
  const {
    currentUser,
    updateProfile,
    changePassword,
    regenerateRecoveryCode,
    listSessions,
    revokeSession,
    revokeOtherSessions,
    deleteAccount,
  } = useAuth();
  const updater = useUpdater();
  const notifications = useNotifications();
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [dataFormat, setDataFormat] = useState<DataFormat>("json");
  const [confirmReset, setConfirmReset] = useState(false);

  // Account profile form state
  const [profileName, setProfileName] = useState(currentUser?.name ?? state.settings.name);
  const [profileEmail, setProfileEmail] = useState(currentUser?.email ?? state.settings.email);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Security states
  const [pwOpen, setPwOpen] = useState(false);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  const [regenOpen, setRegenOpen] = useState(false);
  const [regenPw, setRegenPw] = useState("");
  const [regenError, setRegenError] = useState<string | null>(null);
  const [regenCode, setRegenCode] = useState<string | null>(null);
  const [regenCopied, setRegenCopied] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);

  const [delOpen, setDelOpen] = useState(false);
  const [delPw, setDelPw] = useState("");
  const [delConfirm, setDelConfirm] = useState("");
  const [delError, setDelError] = useState<string | null>(null);
  const [delBusy, setDelBusy] = useState(false);

  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name);
      setProfileEmail(currentUser.email);
      if (!currentUser.isLocalDevAdmin) {
        setSessionsLoading(true);
        void listSessions()
          .then(setSessions)
          .finally(() => setSessionsLoading(false));
      } else {
        setSessions([]);
      }
    }
  }, [currentUser?.id, currentUser?.name, currentUser?.email, currentUser?.isLocalDevAdmin, listSessions]);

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
        entriesToCsv(state.entries, state.projects),
        "text/csv;charset=utf-8"
      );
    } else if (dataFormat === "xml") {
      downloadTextFile(
        `remot-entries-${date}.xml`,
        entriesToXml(state.entries, state.projects, state.settings.currency),
        "application/xml;charset=utf-8"
      );
    } else if (dataFormat === "xlsx") {
      downloadBinaryFile(
        `remot-entries-${date}.xlsx`,
        entriesToXlsxBytes(state.entries, state.projects),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
    } else if (dataFormat === "pdf") {
      downloadBinaryFile(
        `remot-statement-${date}.pdf`,
        entriesToPdfBytes(state.entries, state.projects, state.settings.currency),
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    const res = await updateProfile({ name: profileName, email: profileEmail });
    if (!res.ok) {
      setProfileError(res.error ?? "Could not update profile.");
    } else {
      flash("Profile saved.");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPw !== confirmPw) {
      setPwError("Passwords do not match.");
      return;
    }
    setPwBusy(true);
    try {
      const res = await changePassword(curPw, newPw);
      if (!res.ok) {
        setPwError(res.error ?? "Could not update password.");
      } else {
        setCurPw("");
        setNewPw("");
        setConfirmPw("");
        setPwOpen(false);
        flash("Password updated.");
      }
    } finally {
      setPwBusy(false);
    }
  };

  const handleRegenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegenError(null);
    setRegenBusy(true);
    try {
      const res = await regenerateRecoveryCode(regenPw);
      if (!res.ok) {
        setRegenError(res.error ?? "Could not regenerate code.");
      } else if (res.newRecoveryCode) {
        setRegenCode(res.newRecoveryCode);
        setRegenPw("");
        flash("Recovery code regenerated.");
      }
    } finally {
      setRegenBusy(false);
    }
  };

  const handleCopyRegen = async () => {
    if (!regenCode) return;
    try {
      await navigator.clipboard.writeText(regenCode);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = regenCode;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setRegenCopied(true);
    window.setTimeout(() => setRegenCopied(false), 2000);
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDelError(null);
    setDelBusy(true);
    try {
      const res = currentUser?.hasPassword
        ? await deleteAccount({ password: delPw })
        : await deleteAccount({ confirmation: delConfirm });
      if (!res.ok) {
        setDelError(res.error ?? "Could not delete account.");
      }
    } finally {
      setDelBusy(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    const res = await revokeSession(sessionId);
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      flash("Session revoked.");
    }
  };

  const handleRevokeOthers = async () => {
    const res = await revokeOtherSessions();
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.current));
      flash("Other sessions signed out.");
    }
  };

  const newPwStrength = evaluatePasswordStrength(newPw);
  const strengthColors = ["bg-red-500", "bg-orange-400", "bg-amber-400", "bg-emerald-500"];
  const strengthBar = newPwStrength.score > 0 ? strengthColors[newPwStrength.score - 1] : "bg-[var(--t-border)]";

  return (
    <div className="flex flex-col gap-5 max-w-[820px]">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Settings
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Account, security, themes, AI model, and backups.
          </p>
        </div>
        {notice && (
          <span className="rounded-full bg-[var(--t-accent-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--t-accent-soft-ink)]">
            {notice}
          </span>
        )}
      </div>

      {/* Account */}
      {currentUser && (
        <div
          id="settings-section-profile"
          className={`rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4 ${sectionRing("profile")}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Account</h2>
              {currentUser.role === "admin" && (
                <span className="rounded-full bg-[var(--t-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--t-accent-soft-ink)]">
                  Admin (Local)
                </span>
              )}
              {currentUser.googleLinked && (
                <span className="rounded-full bg-[var(--t-info-bg)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--t-info)]">
                  Google
                </span>
              )}
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveProfile(e)} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div
                className="h-12 w-12 rounded-full flex items-center justify-center text-sm font-extrabold shrink-0"
                style={{
                  backgroundColor: (AVATAR_COLORS[currentUser.avatarColor] ?? AVATAR_COLORS.obsidian).hex,
                  color: (AVATAR_COLORS[currentUser.avatarColor] ?? AVATAR_COLORS.obsidian).ink,
                }}
              >
                {getInitials(currentUser.name)}
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  {AVATAR_COLOR_KEYS.map((key) => {
                    const c = AVATAR_COLORS[key];
                    const active = currentUser.avatarColor === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => void updateProfile({ avatarColor: key })}
                        aria-label={c.label}
                        className={`h-6 w-6 rounded-full flex items-center justify-center cursor-pointer ${
                          active ? "ring-2 ring-offset-2 ring-offset-[var(--t-surface)] ring-[var(--t-primary)]" : ""
                        }`}
                        style={{ backgroundColor: c.hex, color: c.ink }}
                      >
                        {active && <Check className="h-3 w-3" />}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] font-medium text-[var(--t-muted)] tabular-nums">
                  Member since {currentUser.createdAt.slice(0, 10)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Name</span>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Email</span>
                <input
                  type="email"
                  required
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                />
              </label>
            </div>

            {profileError && (
              <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--t-danger)]">
                {profileError}
              </div>
            )}

            <div>
              <button
                type="submit"
                className="rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-5 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
              >
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Goals & Currency */}
      <div
        id="settings-section-goals"
        className={`rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4 ${sectionRing("goals")}`}
      >
        <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Goals & Currency</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
          <div className="grid grid-cols-3 gap-3">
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
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Tax Reserve %</span>
              <input
                type="number"
                min="0"
                max="60"
                step="0.5"
                value={state.settings.taxRatePercent ?? 0}
                onChange={(e) =>
                  updateSettings({
                    taxRatePercent: Math.min(60, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
              />
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] px-3.5 py-2.5 text-xs">
          <span className="font-medium text-[var(--t-muted)] tabular-nums">
            Live FX: 1 USD = {fxRates.EUR.toFixed(3)} EUR · {fxRates.GBP.toFixed(3)} GBP · {fxRates.TRY.toFixed(2)} TRY
            {fxUpdatedAt ? ` · ${new Date(fxUpdatedAt).toLocaleDateString()}` : ""}
          </span>
          <button
            type="button"
            onClick={() => void refreshFxRates()}
            className="rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] px-3 py-1 text-[11px] font-bold text-[var(--t-ink)] cursor-pointer"
          >
            Refresh Rates
          </button>
        </div>
      </div>

      {/* Security (Authenticated Only) */}
      {currentUser && (
        <div
          id="settings-section-security"
          className={`rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-3 ${sectionRing("security")}`}
        >
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--t-primary)]" />
            <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Security</h2>
          </div>

          {/* Change Password */}
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[var(--t-ink)]">Password</div>
                <div className="text-[11px] text-[var(--t-muted)]">
                  {currentUser.hasPassword
                    ? "Encrypted with scrypt on server."
                    : "Optional password for email login."}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPwOpen((v) => !v);
                  setPwError(null);
                }}
                className="rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
              >
                {pwOpen ? "Cancel" : currentUser.hasPassword ? "Change Password" : "Set Password"}
              </button>
            </div>
            {pwOpen && (
              <form onSubmit={(e) => void handleChangePassword(e)} className="flex flex-col gap-2.5 pt-1">
                {currentUser.hasPassword && (
                  <input
                    type="password"
                    required
                    value={curPw}
                    onChange={(e) => setCurPw(e.target.value)}
                    placeholder="Current password"
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-sm text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  />
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    required
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="New password (min 8 chars)"
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-sm text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  />
                  <input
                    type="password"
                    required
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    placeholder="Confirm new password"
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-sm text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  />
                </div>
                {newPw && (
                  <div className="flex flex-col gap-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((level) => (
                        <span
                          key={level}
                          className={`h-1 rounded-full ${
                            newPwStrength.score >= level ? strengthBar : "bg-[var(--t-border)]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--t-muted)]">
                      {newPwStrength.label}
                    </span>
                  </div>
                )}
                {pwError && (
                  <div className="rounded-xl bg-[var(--t-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--t-danger)]">
                    {pwError}
                  </div>
                )}
                <div>
                  <button
                    type="submit"
                    disabled={pwBusy}
                    className="rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-60 px-4 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
                  >
                    {pwBusy ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Recovery Code */}
          <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[var(--t-ink)]">Recovery Code</div>
                <div className="text-[11px] text-[var(--t-muted)]">
                  Offline reset key for forgotten passwords.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegenOpen((v) => !v);
                  setRegenError(null);
                  setRegenCode(null);
                  setRegenPw("");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {regenOpen ? "Close" : "Regenerate Code"}
              </button>
            </div>
            {regenOpen && (
              regenCode ? (
                <div className="rounded-2xl bg-[var(--t-surface)] border border-[var(--t-border)] p-3.5 flex flex-col gap-2.5">
                  <div className="font-mono text-sm font-extrabold tracking-wider text-[var(--t-ink)] tabular-nums select-all">
                    {regenCode}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyRegen()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                    >
                      {regenCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {regenCopied ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          "remot-recovery-code.txt",
                          `remot Recovery Code\nAccount: ${currentUser.email}\nCode: ${regenCode}\n`,
                          "text/plain;charset=utf-8"
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => void handleRegenerateCode(e)} className="flex flex-col sm:flex-row gap-2.5">
                  {currentUser.hasPassword && (
                    <input
                      type="password"
                      required
                      value={regenPw}
                      onChange={(e) => setRegenPw(e.target.value)}
                      placeholder="Current password"
                      className="flex-1 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-sm text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                    />
                  )}
                  <button
                    type="submit"
                    disabled={regenBusy}
                    className="rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-60 px-4 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
                  >
                    {regenBusy ? "Generating..." : "Generate New Code"}
                  </button>
                </form>
              )
            )}
            {regenError && (
              <div className="rounded-xl bg-[var(--t-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--t-danger)]">
                {regenError}
              </div>
            )}
          </div>

          {/* Active Sessions */}
          {!currentUser.isLocalDevAdmin && (
            <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MonitorSmartphone className="h-4 w-4 text-[var(--t-muted)]" />
                  <div>
                    <div className="text-xs font-bold text-[var(--t-ink)]">Active Sessions</div>
                    <div className="text-[11px] text-[var(--t-muted)] tabular-nums">
                      {sessionsLoading ? "Loading..." : `${sessions.length} signed-in device${sessions.length === 1 ? "" : "s"}`}
                    </div>
                  </div>
                </div>
                {sessions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleRevokeOthers()}
                    className="rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-ink)] cursor-pointer"
                  >
                    Sign Out Others
                  </button>
                )}
              </div>
              {sessions.length > 0 && (
                <div className="flex flex-col divide-y divide-[var(--t-divider)]">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold uppercase text-[var(--t-ink)]">
                            {s.platform}
                          </span>
                          {s.current && (
                            <span className="rounded-full bg-[var(--t-success-bg)] px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--t-success)]">
                              Current
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--t-muted)] truncate tabular-nums">
                          Last active {s.lastUsedAt.slice(0, 10)}
                        </div>
                      </div>
                      {!s.current && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeSession(s.id)}
                          className="rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-danger-bg)] hover:text-[var(--t-danger)] px-3 py-1 text-[11px] font-semibold text-[var(--t-ink)] cursor-pointer shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Themes */}
      <div
        id="settings-section-theme"
        className={`rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4 ${sectionRing("theme")}`}
      >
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
                <span className="h-6 w-6 rounded-full bg-[#18181B] border-2 border-[var(--t-surface)]" />
                <span className="h-6 w-6 rounded-full bg-[#D4F35E] border-2 border-[var(--t-surface)]" />
                <span className="h-6 w-6 rounded-full bg-[#B8B3F7] border-2 border-[var(--t-surface)]" />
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
                <span className="h-6 w-6 rounded-full bg-[#2F6FED] border-2 border-[var(--t-surface)]" />
                <span className="h-6 w-6 rounded-full bg-[#2E7D61] border-2 border-[var(--t-surface)]" />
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

          {/* Nordic Dark */}
          <button
            type="button"
            onClick={() => updateSettings({ theme: "nordic-dark" })}
            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              state.settings.theme === "nordic-dark"
                ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/15"
                : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] hover:border-[var(--t-border-hover)]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex -space-x-1.5 shrink-0">
                <span className="h-6 w-6 rounded-full bg-[#0E141B] border-2 border-[#263646]" />
                <span className="h-6 w-6 rounded-full bg-[#4C8BFF] border-2 border-[var(--t-surface)]" />
                <span className="h-6 w-6 rounded-full bg-[#34D399] border-2 border-[var(--t-surface)]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[var(--t-ink)]">Nordic Dark</div>
                <div className="text-[11px] font-medium text-[var(--t-muted)]">
                  Deep slate · Crisp blue
                </div>
              </div>
            </div>
            {state.settings.theme === "nordic-dark" && (
              <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center shrink-0">
                <Check className="h-3 w-3" />
              </span>
            )}
          </button>

          {/* Dark Mode */}
          <button
            type="button"
            onClick={() => updateSettings({ theme: "dark" })}
            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              state.settings.theme === "dark"
                ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)] ring-2 ring-[var(--t-primary)]/15"
                : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] hover:border-[var(--t-border-hover)]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex -space-x-1.5 shrink-0">
                <span className="h-6 w-6 rounded-full bg-[#0E0E11] border-2 border-[#2C2C35]" />
                <span className="h-6 w-6 rounded-full bg-[#1C1C22] border-2 border-[#2C2C35]" />
                <span className="h-6 w-6 rounded-full bg-[#D4F35E] border-2 border-[var(--t-surface)]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[var(--t-ink)]">Dark Mode</div>
                <div className="text-[11px] font-medium text-[var(--t-muted)]">
                  Full dark · Lime accent
                </div>
              </div>
            </div>
            {state.settings.theme === "dark" && (
              <span className="h-5 w-5 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center shrink-0">
                <Check className="h-3 w-3" />
              </span>
            )}
          </button>
        </div>
      </div>

      {/* AI Model */}
      <div
        id="settings-section-ai"
        className={`rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4 ${sectionRing("ai")}`}
      >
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
            <span className="text-[11px] font-medium text-[var(--t-muted)]">
              Encrypted and synced across all your devices.
            </span>
          </label>
        </div>
      </div>

      {/* Notifications */}
      <div
        id="settings-section-notifications"
        className={`rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4 ${sectionRing("notifications")}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--t-primary)]" />
            <h2 className="text-[15px] font-bold text-[var(--t-ink)]">Notifications</h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
              notifications.systemEnabled && notifications.permission === "granted"
                ? "bg-[var(--t-success-bg)] text-[var(--t-success)]"
                : "bg-[var(--t-passive-bg)] text-[var(--t-passive)]"
            }`}
          >
            {notifications.permission === "unsupported"
              ? "In-App Only"
              : notifications.permission === "granted"
              ? notifications.systemEnabled
                ? "System Active"
                : "Paused"
              : notifications.permission === "denied"
              ? "Blocked"
              : "Permission Needed"}
          </span>
        </div>

        <p className="text-xs font-medium text-[var(--t-muted)]">
          Receive native OS notifications for updates, Pomodoro alerts, and reminders, plus
          dismissible top banners when the app is open.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => notifications.setSystemEnabled(!notifications.systemEnabled)}
            className={`rounded-full border px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
              notifications.systemEnabled
                ? "border-[var(--t-primary)] bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)]"
                : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] text-[var(--t-muted)]"
            }`}
          >
            System Alerts: {notifications.systemEnabled ? "On" : "Off"}
          </button>

          {notifications.permission !== "granted" && notifications.permission !== "unsupported" && (
            <button
              type="button"
              onClick={() => void notifications.enableSystemNotifications()}
              className="rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-4 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
            >
              Allow System Notifications
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              notifications.notify({
                title: "Test Notification",
                body: "Top in-app banner and OS notification delivery are working.",
                tone: "info",
              })
            }
            className="rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            Send Test Alert
          </button>
        </div>
      </div>

      {/* App Version & Updates */}
      <div
        id="settings-section-version"
        className={`rounded-[24px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-6 flex flex-col gap-4 ${sectionRing("version")}`}
      >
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
                  `v${updater.updateInfo.version} is available to download and install in-app.`}
                {updater.status === "downloading" &&
                  (updater.statusMessage ?? `Downloading update (${Math.round(updater.progress)}%)...`)}
                {updater.status === "permission_required" &&
                  (updater.statusMessage ??
                    "Allow 'Install unknown apps' for remot, then tap Install Update.")}
                {updater.status === "ready" &&
                  (updater.platform === "android"
                    ? updater.statusMessage ??
                      `v${updater.readyVersion ?? updater.updateInfo?.version ?? ""} downloaded. Confirm install to switch versions.`
                    : `v${updater.readyVersion ?? updater.updateInfo?.version ?? ""} installed. Restart remot to switch to the new version.`)}
                {updater.status === "error" && (updater.error ?? "Update check failed.")}
                {updater.status === "idle" && "Auto-checks run from GitHub Releases."}
              </div>
            )}
          </div>

          {updater.platform !== "web" && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void updater.checkNow(false)}
                disabled={updater.status === "checking" || updater.status === "downloading"}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--t-hero-control)] hover:bg-[var(--t-hero-control-hover)] disabled:opacity-50 px-5 py-2.5 text-xs font-semibold text-[var(--t-hero-ink)] cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${updater.status === "checking" ? "animate-spin" : ""}`}
                />
                {updater.status === "error" ? "Retry" : "Check Updates"}
              </button>

              {updater.status === "available" && (
                <button
                  onClick={() => void updater.installNow()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-hero-accent)] hover:opacity-90 px-5 py-2.5 text-xs font-bold text-[var(--t-hero-accent-ink)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download & Install
                </button>
              )}

              {(updater.status === "ready" || updater.status === "permission_required") && (
                <button
                  onClick={() => void updater.restartNow()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-hero-accent)] hover:opacity-90 px-5 py-2.5 text-xs font-bold text-[var(--t-hero-accent-ink)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {updater.platform === "android" ? "Install Update" : "Restart Now"}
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
      <div
        id="settings-section-data"
        className={`rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 flex flex-col gap-4 ${sectionRing("data")}`}
      >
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

      {/* Legal Footer */}
      <div className="flex items-center gap-3 px-1 text-[11px] font-medium text-[var(--t-muted)]">
        <a
          href="/privacy"
          onClick={(e) => {
            if (onOpenLegal) {
              e.preventDefault();
              onOpenLegal("privacy");
            }
          }}
          className="hover:text-[var(--t-ink)] underline-offset-2 hover:underline"
        >
          Privacy Policy
        </a>
        <span aria-hidden="true">·</span>
        <a
          href="/terms"
          onClick={(e) => {
            if (onOpenLegal) {
              e.preventDefault();
              onOpenLegal("terms");
            }
          }}
          className="hover:text-[var(--t-ink)] underline-offset-2 hover:underline"
        >
          Terms of Service
        </a>
      </div>

      {/* Delete Account */}
      {currentUser && (
        <div
          id="settings-section-danger"
          className={`rounded-[24px] bg-[var(--t-danger-bg)]/60 border border-[var(--t-danger)]/20 p-6 flex flex-col gap-3 ${sectionRing("danger")}`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[15px] font-bold text-[var(--t-danger)]">Delete Account</div>
              <div className="text-xs text-[var(--t-muted)] mt-0.5">
                Removes this account and all synced data.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDelOpen((v) => !v);
                setDelError(null);
                setDelPw("");
                setDelConfirm("");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-danger)]/30 hover:bg-[var(--t-danger-bg)] px-4 py-2 text-xs font-semibold text-[var(--t-danger)] cursor-pointer shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {delOpen ? "Cancel" : "Delete"}
            </button>
          </div>
          {delOpen && (
            <form onSubmit={(e) => void handleDeleteAccount(e)} className="flex flex-col sm:flex-row gap-2.5">
              {currentUser.hasPassword ? (
                <input
                  type="password"
                  required
                  value={delPw}
                  onChange={(e) => setDelPw(e.target.value)}
                  placeholder="Enter password to confirm"
                  className="flex-1 rounded-2xl border border-[var(--t-danger)]/30 bg-[var(--t-surface)] px-3.5 py-2 text-sm text-[var(--t-ink)] outline-none focus:border-[var(--t-danger)]"
                />
              ) : (
                <input
                  type="text"
                  required
                  value={delConfirm}
                  onChange={(e) => setDelConfirm(e.target.value)}
                  placeholder="Type DELETE to confirm"
                  className="flex-1 rounded-2xl border border-[var(--t-danger)]/30 bg-[var(--t-surface)] px-3.5 py-2 text-sm text-[var(--t-ink)] outline-none focus:border-[var(--t-danger)]"
                />
              )}
              <button
                type="submit"
                disabled={delBusy}
                className="rounded-full bg-[var(--t-danger)] hover:opacity-90 disabled:opacity-60 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {delBusy ? "Deleting..." : "Confirm Delete"}
              </button>
            </form>
          )}
          {delError && (
            <div className="rounded-xl bg-[var(--t-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--t-danger)]">
              {delError}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
