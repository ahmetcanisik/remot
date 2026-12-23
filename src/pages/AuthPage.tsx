import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Download, Eye, EyeOff, KeyRound, UserCheck } from "lucide-react";
import { AVATAR_COLORS, type AvatarColor } from "../types";
import { useAuth } from "../store/AuthContext";
import {
  evaluatePasswordStrength,
  getAccountWorkspaceStats,
  getInitials,
  loadLastTheme,
} from "../lib/auth";
import { downloadTextFile } from "../lib/analytics";
import { RemotLogo } from "../components/brand/RemotLogo";

export type AuthMode = "signin" | "signup" | "recovery";

interface AuthPageProps {
  initialMode?: AuthMode;
}

const AVATAR_COLOR_KEYS: AvatarColor[] = [
  "obsidian",
  "lime",
  "lavender",
  "blue",
  "emerald",
  "rose",
];

function StrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { score, label } = evaluatePasswordStrength(password);
  const activeColors = ["bg-red-500", "bg-orange-400", "bg-amber-400", "bg-emerald-500"];
  const barColor = score > 0 ? activeColors[score - 1] : "bg-[var(--t-border)]";
  return (
    <div className="flex flex-col gap-1 pt-0.5">
      <div className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className={`h-1 rounded-full transition-colors ${
              score >= level ? barColor : "bg-[var(--t-border)]"
            }`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <span className="text-[var(--t-muted)]">Strength</span>
        <span className="text-[var(--t-ink)]">{label}</span>
      </div>
    </div>
  );
}

export function AuthPage({ initialMode = "signin" }: AuthPageProps) {
  const {
    accounts,
    legacyInfo,
    prefillEmail,
    signIn,
    signUp,
    continueAsGuest,
    resetPasswordWithRecovery,
    clearPrefillEmail,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [avatarColor, setAvatarColor] = useState<AvatarColor>("obsidian");
  const [remember, setRemember] = useState(true);
  const [claimLegacyData, setClaimLegacyData] = useState(
    legacyInfo.exists && !legacyInfo.claimed
  );
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rotatedCode, setRotatedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const theme = loadLastTheme();
  const unclaimedLegacy = legacyInfo.exists && !legacyInfo.claimed;

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (prefillEmail) {
      setEmail(prefillEmail);
    }
  }, [prefillEmail]);

  useEffect(() => {
    if (mode === "signup" && unclaimedLegacy) {
      setClaimLegacyData(true);
      if (!name && legacyInfo.name && legacyInfo.name !== "Remote Worker") {
        setName(legacyInfo.name);
      }
      if (!email && legacyInfo.email && legacyInfo.email !== "me@remot.app") {
        setEmail(legacyInfo.email);
      }
    }
  }, [mode, unclaimedLegacy, legacyInfo.name, legacyInfo.email]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setPassword("");
    setConfirmPassword("");
    setRecoveryCode("");
    setRotatedCode(null);
  };

  const handleQuickPickAccount = (accountEmail: string) => {
    setEmail(accountEmail);
    setError(null);
    setPassword("");
    window.setTimeout(() => passwordInputRef.current?.focus(), 0);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await signIn({ email, password, remember });
      if (!res.ok) setError(res.error ?? "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await signUp({
        name,
        email,
        password,
        avatarColor,
        remember,
        claimLegacyData: unclaimedLegacy && claimLegacyData,
      });
      if (!res.ok) setError(res.error ?? "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await resetPasswordWithRecovery({
        email,
        recoveryCode,
        newPassword: password,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not reset password.");
      } else if (res.newRecoveryCode) {
        setRotatedCode(res.newRecoveryCode);
        setPassword("");
        setConfirmPassword("");
        setRecoveryCode("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyRotated = async () => {
    if (!rotatedCode) return;
    try {
      await navigator.clipboard.writeText(rotatedCode);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = rotatedCode;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadRotated = () => {
    if (!rotatedCode) return;
    const content = [
      "remot Recovery Code",
      `Account: ${email}`,
      `Code: ${rotatedCode}`,
      `Generated: ${new Date().toISOString().slice(0, 10)}`,
    ].join("\n");
    downloadTextFile("remot-recovery-code.txt", content, "text/plain;charset=utf-8");
  };

  return (
    <div className="min-h-screen bg-[var(--t-canvas)] text-[var(--t-ink)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px] flex flex-col gap-4">
        <div className="rounded-[28px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 sm:p-8 shadow-sm flex flex-col gap-5">
          {/* Header */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <RemotLogo theme={theme} size={38} />
            <div>
              <h1 className="text-[24px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
                {mode === "signin" && "Sign in to remot"}
                {mode === "signup" && "Create account"}
                {mode === "recovery" && "Reset password"}
              </h1>
              <p className="text-xs font-medium text-[var(--t-muted)] mt-1">
                {mode === "signin" && "Local-first workspace, encrypted on device."}
                {mode === "signup" && "Keep separate workspaces per account."}
                {mode === "recovery" && "Use your recovery code to set a new password."}
              </p>
            </div>
          </div>

          {/* Mode Tabs */}
          {mode !== "recovery" && (
            <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[var(--t-surface-subtle)] p-1 border border-[var(--t-border)]">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`rounded-full py-2 text-xs font-bold transition-colors cursor-pointer ${
                  mode === "signin"
                    ? "bg-[var(--t-surface)] text-[var(--t-ink)] shadow-sm"
                    : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`rounded-full py-2 text-xs font-bold transition-colors cursor-pointer ${
                  mode === "signup"
                    ? "bg-[var(--t-surface)] text-[var(--t-ink)] shadow-sm"
                    : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
                }`}
              >
                Sign Up
              </button>
            </div>
          )}

          {/* SIGN IN */}
          {mode === "signin" && (
            <form onSubmit={(e) => void handleSignIn(e)} className="flex flex-col gap-3.5">
              {accounts.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--t-muted)]">
                    Local Accounts
                  </span>
                  <div className="flex flex-col gap-1.5 max-h-[148px] overflow-y-auto pr-0.5">
                    {accounts.map((acc) => {
                      const stats = getAccountWorkspaceStats(acc.id);
                      const color = AVATAR_COLORS[acc.avatarColor] ?? AVATAR_COLORS.obsidian;
                      const selected = email.trim().toLowerCase() === acc.email.toLowerCase();
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => handleQuickPickAccount(acc.email)}
                          className={`flex items-center gap-3 rounded-2xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                            selected
                              ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)]"
                              : "border-[var(--t-border)] bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)]"
                          }`}
                        >
                          <div
                            className="h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0"
                            style={{ backgroundColor: color.hex, color: color.ink }}
                          >
                            {getInitials(acc.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[var(--t-ink)] truncate">
                              {acc.name}
                            </div>
                            <div className="text-[11px] text-[var(--t-muted)] truncate tabular-nums">
                              {acc.email} · {stats.platformCount}p · {stats.entryCount}e
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (prefillEmail) clearPrefillEmail();
                  }}
                  placeholder="you@example.com"
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">Password</span>
                  <button
                    type="button"
                    onClick={() => switchMode("recovery")}
                    className="text-[11px] font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    ref={passwordInputRef}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-[var(--t-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[var(--t-border)] accent-[var(--t-primary)] cursor-pointer"
                />
                Remember me
              </label>

              {error && (
                <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-danger)]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-60 py-3 text-sm font-bold text-[var(--t-primary-ink)] transition-colors cursor-pointer mt-1"
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>
          )}

          {/* SIGN UP */}
          {mode === "signup" && (
            <form onSubmit={(e) => void handleSignUp(e)} className="flex flex-col gap-3.5">
              {unclaimedLegacy && (
                <div className="rounded-2xl bg-[var(--t-accent-soft)] px-3.5 py-3 flex flex-col gap-2">
                  <div className="text-xs font-bold text-[var(--t-accent-soft-ink)] tabular-nums">
                    Existing workspace found: {legacyInfo.platformCount} platform
                    {legacyInfo.platformCount === 1 ? "" : "s"} · {legacyInfo.entryCount} entr
                    {legacyInfo.entryCount === 1 ? "y" : "ies"}
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--t-accent-soft-ink)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={claimLegacyData}
                      onChange={(e) => setClaimLegacyData(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[var(--t-primary)] cursor-pointer"
                    />
                    Import existing local data
                  </label>
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Full Name</span>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Avatar Color</span>
                <div className="flex items-center gap-2">
                  {AVATAR_COLOR_KEYS.map((key) => {
                    const c = AVATAR_COLORS[key];
                    const active = avatarColor === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAvatarColor(key)}
                        aria-label={c.label}
                        className={`h-7 w-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                          active ? "ring-2 ring-offset-2 ring-[var(--t-primary)] scale-105" : ""
                        }`}
                        style={{ backgroundColor: c.hex, color: c.ink }}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Password</span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <StrengthMeter password={password} />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[var(--t-muted)]">Confirm Password</span>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)]/70 outline-none focus:border-[var(--t-primary)]"
                />
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-[var(--t-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[var(--t-border)] accent-[var(--t-primary)] cursor-pointer"
                />
                Remember me
              </label>

              {error && (
                <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-danger)]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-60 py-3 text-sm font-bold text-[var(--t-primary-ink)] transition-colors cursor-pointer mt-1"
              >
                {submitting ? "Creating..." : "Create Account"}
              </button>
            </form>
          )}

          {/* RECOVERY */}
          {mode === "recovery" &&
            (rotatedCode ? (
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl bg-[var(--t-success-bg)] px-4 py-3 text-xs font-bold text-[var(--t-success)] text-center">
                  Password updated. Save your new recovery code.
                </div>
                <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-4 flex flex-col items-center gap-3">
                  <div className="font-mono text-lg font-extrabold tracking-wider text-[var(--t-ink)] tabular-nums select-all">
                    {rotatedCode}
                  </div>
                  <div className="flex items-center gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => void handleCopyRotated()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] py-2 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                    >
                      {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedCode ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadRotated}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] py-2 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className="w-full rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] py-3 text-sm font-bold text-[var(--t-primary-ink)] cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleRecovery(e)} className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">Recovery Code</span>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-[var(--t-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={recoveryCode}
                      onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                      placeholder="REMOT-XXXX-XXXX-XXXX"
                      className="w-full rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] pl-10 pr-3.5 py-2.5 font-mono text-sm font-semibold text-[var(--t-ink)] uppercase tracking-wide outline-none focus:border-[var(--t-primary)]"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">New Password</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  />
                  <StrengthMeter password={password} />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--t-muted)]">
                    Confirm New Password
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
                  />
                </label>

                {error && (
                  <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-danger)]">
                    {error}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => switchMode("signin")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-60 py-2.5 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
                  >
                    {submitting ? "Resetting..." : "Reset Password"}
                  </button>
                </div>
              </form>
            ))}

          {/* Footer: Guest Mode */}
          {mode !== "recovery" && (
            <div className="pt-2 border-t border-[var(--t-divider)]">
              <button
                type="button"
                onClick={continueAsGuest}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)] border border-[var(--t-border)] py-2.5 text-xs font-bold text-[var(--t-ink)] transition-colors cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                {unclaimedLegacy ? "Continue as Guest (existing data)" : "Continue as Guest"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
