import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { AVATAR_COLORS, type AvatarColor } from "../types";
import { useAuth } from "../store/AuthContext";
import {
  evaluatePasswordStrength,
  getLocalDevAdminCredentials,
  isLocalDevEnvironment,
  loadLastTheme,
} from "../lib/auth";
import { downloadTextFile } from "../lib/analytics";
import { RemotLogo } from "../components/brand/RemotLogo";

export type AuthMode = "signin" | "signup" | "recovery";

interface AuthPageProps {
  initialMode?: AuthMode;
  onOpenLegal?: (doc: "privacy" | "terms") => void;
  onBackToHome?: () => void;
}

const AVATAR_COLOR_KEYS: AvatarColor[] = [
  "obsidian",
  "lime",
  "lavender",
  "blue",
  "emerald",
  "rose",
];

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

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

export function AuthPage({ initialMode = "signin", onOpenLegal, onBackToHome }: AuthPageProps) {
  const {
    providers,
    googlePending,
    prefillEmail,
    authError,
    signIn,
    signUp,
    signInWithGoogle,
    cancelGoogleSignIn,
    signInAsLocalAdmin,
    resetPasswordWithRecovery,
    clearPrefillEmail,
    clearAuthError,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [avatarColor, setAvatarColor] = useState<AvatarColor>("obsidian");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rotatedCode, setRotatedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const theme = loadLastTheme();
  const showLocalAdmin = import.meta.env.DEV && isLocalDevEnvironment();
  const devAdminCreds = showLocalAdmin ? getLocalDevAdminCredentials() : null;
  const displayedError = error ?? authError;

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (prefillEmail) setEmail(prefillEmail);
  }, [prefillEmail]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    clearAuthError();
    setPassword("");
    setConfirmPassword("");
    setRecoveryCode("");
    setRotatedCode(null);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    clearAuthError();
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
    clearAuthError();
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
    clearAuthError();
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

  const handleGoogleClick = async () => {
    setError(null);
    clearAuthError();
    if (!providers.googleEnabled) {
      setError("Google Sign-In requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on Vercel.");
      return;
    }
    const res = await signInWithGoogle();
    if (!res.ok) setError(res.error ?? "Google Sign-In failed.");
  };

  const handleLocalAdmin = async () => {
    setError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      const res = await signInAsLocalAdmin();
      if (!res.ok) setError(res.error ?? "Local admin sign-in failed.");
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
      <div className="w-full max-w-[440px] flex flex-col gap-3.5 animate-modal-in">
        {onBackToHome && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] hover:bg-[var(--t-surface)] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </button>
          </div>
        )}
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
                {mode === "signin" && "Synced securely across Web, Linux, and Android."}
                {mode === "signup" && "Create your account to get started."}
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

          {/* Google OAuth Button */}
          {mode !== "recovery" && (
            <div className="flex flex-col gap-2">
              {googlePending ? (
                <div className="flex items-center justify-between gap-2 rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--t-ink)]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--t-primary)]" />
                    Waiting for Google sign-in...
                  </span>
                  <button
                    type="button"
                    onClick={cancelGoogleSignIn}
                    className="text-[11px] font-bold text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGoogleClick()}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] hover:bg-[var(--t-surface-hover)] py-2.5 text-xs font-bold text-[var(--t-ink)] transition-colors cursor-pointer"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>
              )}

              <div className="flex items-center gap-3 py-1">
                <span className="h-px flex-1 bg-[var(--t-divider)]" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--t-muted)]">
                  or
                </span>
                <span className="h-px flex-1 bg-[var(--t-divider)]" />
              </div>
            </div>
          )}

          {/* SIGN IN */}
          {mode === "signin" && (
            <form onSubmit={(e) => void handleSignIn(e)} className="flex flex-col gap-3.5">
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

              {displayedError && (
                <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-danger)]">
                  {displayedError}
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

              {displayedError && (
                <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-danger)]">
                  {displayedError}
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

                {displayedError && (
                  <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-danger)]">
                    {displayedError}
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
        </div>

        {/* Local Dev Only Admin Bar (completely removed from production builds) */}
        {import.meta.env.DEV && devAdminCreds && (
          <div className="rounded-[22px] bg-[var(--t-surface)] border border-dashed border-[var(--t-border-hover)] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center shrink-0">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-bold text-[var(--t-ink)]">Local Dev Admin</div>
                <div className="text-[10px] font-mono text-[var(--t-muted)] truncate">
                  {devAdminCreds.email} · {devAdminCreds.password}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLocalAdmin()}
              disabled={submitting}
              className="rounded-full bg-[var(--t-accent)] hover:opacity-90 disabled:opacity-60 px-3.5 py-1.5 text-[11px] font-bold text-[var(--t-accent-ink)] shrink-0 cursor-pointer"
            >
              Admin Sign In
            </button>
          </div>
        )}
        {/* Legal Links */}
        <div className="flex items-center justify-center gap-3 text-[11px] font-medium text-[var(--t-muted)] pt-0.5">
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
      </div>
    </div>
  );
}
