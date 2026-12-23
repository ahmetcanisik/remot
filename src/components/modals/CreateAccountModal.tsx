import { useEffect, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { AVATAR_COLORS, type AvatarColor } from "../../types";
import { useApp } from "../../store/AppContext";
import { useAuth } from "../../store/AuthContext";
import { evaluatePasswordStrength } from "../../lib/auth";

interface CreateAccountModalProps {
  open: boolean;
  onClose: () => void;
}

const AVATAR_COLOR_KEYS: AvatarColor[] = [
  "obsidian",
  "lime",
  "lavender",
  "blue",
  "emerald",
  "rose",
];

export function CreateAccountModal({ open, onClose }: CreateAccountModalProps) {
  const { state } = useApp();
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [avatarColor, setAvatarColor] = useState<AvatarColor>("obsidian");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(state.settings.name !== "Remote Worker" ? state.settings.name : "");
    setEmail(state.settings.email !== "me@remot.app" ? state.settings.email : "");
    setPassword("");
    setConfirmPassword("");
    setAvatarColor("obsidian");
    setRemember(true);
    setError(null);
  }, [open, state.settings.name, state.settings.email]);

  if (!open) return null;

  const strength = evaluatePasswordStrength(password);
  const activeColors = ["bg-red-500", "bg-orange-400", "bg-amber-400", "bg-emerald-500"];
  const barColor = strength.score > 0 ? activeColors[strength.score - 1] : "bg-[var(--t-border)]";

  const handleSubmit = async (e: React.FormEvent) => {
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
        upgradeFromGuest: true,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not create account.");
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[440px] rounded-t-[28px] sm:rounded-[28px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 shadow-2xl flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--t-ink)]">Create Account</h2>
            <p className="text-xs font-medium text-[var(--t-muted)] mt-0.5">
              Keep your current guest workspace under a locked account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Full Name</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            />
          </label>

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
                    className={`h-7 w-7 rounded-full flex items-center justify-center cursor-pointer ${
                      active ? "ring-2 ring-offset-2 ring-[var(--t-primary)]" : ""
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
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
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
            {password && (
              <div className="flex flex-col gap-1 pt-0.5">
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className={`h-1 rounded-full ${
                        strength.score >= level ? barColor : "bg-[var(--t-border)]"
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[var(--t-muted)]">Strength</span>
                  <span className="text-[var(--t-ink)]">{strength.label}</span>
                </div>
              </div>
            )}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--t-muted)]">Confirm Password</span>
            <input
              type={showPassword ? "text" : "password"}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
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

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-4 py-2.5 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-60 py-2.5 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
            >
              {submitting ? "Creating..." : "Create Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
