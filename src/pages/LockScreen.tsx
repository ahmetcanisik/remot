import { useState } from "react";
import { Eye, EyeOff, Lock, LogOut } from "lucide-react";
import { AVATAR_COLORS } from "../types";
import { useAuth } from "../store/AuthContext";
import { getInitials } from "../lib/auth";

interface LockScreenProps {
  onForgotPassword: () => void;
}

export function LockScreen({ onForgotPassword }: LockScreenProps) {
  const { currentUser, unlockWorkspace, signInWithGoogle, signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!currentUser) return null;
  const color = AVATAR_COLORS[currentUser.avatarColor] ?? AVATAR_COLORS.obsidian;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await unlockWorkspace(password);
      if (!res.ok) {
        setError(res.error ?? "Incorrect password.");
        setPassword("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--t-canvas)] text-[var(--t-ink)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[400px] rounded-[28px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 sm:p-8 shadow-sm flex flex-col gap-5">
        <div className="flex flex-col items-center text-center gap-3">
          <div
            className="h-14 w-14 rounded-full flex items-center justify-center text-base font-extrabold"
            style={{ backgroundColor: color.hex, color: color.ink }}
          >
            {getInitials(currentUser.name)}
          </div>
          <div>
            <div className="inline-flex items-center gap-1 rounded-full bg-[var(--t-surface-subtle)] border border-[var(--t-border)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--t-muted)] mb-2">
              <Lock className="h-3 w-3" />
              Locked
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--t-ink)]">
              {currentUser.name}
            </h1>
            <p className="text-xs font-medium text-[var(--t-muted)] mt-0.5">
              {currentUser.email}
            </p>
          </div>
        </div>

        {currentUser.hasPassword ? (
          <form onSubmit={(e) => void handleUnlock(e)} className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--t-muted)]">Password</span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password to unlock"
                  className="w-full rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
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

            {error && (
              <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-danger)]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-60 py-3 text-sm font-bold text-[var(--t-primary-ink)] cursor-pointer"
            >
              {submitting ? "Unlocking..." : "Unlock"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] py-3 text-sm font-bold text-[var(--t-primary-ink)] cursor-pointer"
          >
            Unlock with Google
          </button>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[var(--t-divider)]">
          {currentUser.hasPassword ? (
            <button
              type="button"
              onClick={onForgotPassword}
              className="text-xs font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
            >
              Forgot password?
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
