import { useState } from "react";
import { ArrowRight, Check, Copy, Download, ShieldCheck } from "lucide-react";
import { downloadTextFile } from "../../lib/analytics";

interface RecoveryCodeCardProps {
  code: string;
  email: string;
  title?: string;
  subtitle?: string;
  continueLabel?: string;
  onContinue: () => void;
}

export function RecoveryCodeCard({
  code,
  email,
  title = "Save Your Recovery Code",
  subtitle = "Use this code to reset your password offline.",
  continueLabel = "Continue",
  onContinue,
}: RecoveryCodeCardProps) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = code;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const content = [
      "remot Recovery Code",
      `Account: ${email}`,
      `Code: ${code}`,
      `Generated: ${new Date().toISOString().slice(0, 10)}`,
      "",
      "Keep this file in a safe place. It is only shown once.",
    ].join("\n");
    downloadTextFile("remot-recovery-code.txt", content, "text/plain;charset=utf-8");
  };

  return (
    <div className="min-h-screen bg-[var(--t-canvas)] text-[var(--t-ink)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[460px] rounded-[28px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-6 sm:p-8 shadow-sm flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--t-ink)]">{title}</h1>
            <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-1">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-4 flex flex-col items-center gap-3">
          <div className="text-[11px] font-semibold text-[var(--t-muted)] truncate max-w-full">
            {email}
          </div>
          <div className="font-mono text-lg sm:text-xl font-extrabold tracking-wider text-[var(--t-ink)] tabular-nums select-all">
            {code}
          </div>
          <div className="flex items-center gap-2 w-full pt-1">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] py-2 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] hover:bg-[var(--t-surface-hover)] py-2 text-xs font-bold text-[var(--t-ink)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download .txt
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={saved}
            onChange={(e) => setSaved(e.target.checked)}
            className="h-4 w-4 rounded border-[var(--t-border)] accent-[var(--t-primary)] cursor-pointer"
          />
          I saved this recovery code
        </label>

        <button
          type="button"
          onClick={onContinue}
          disabled={!saved}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-45 disabled:cursor-not-allowed py-3 text-sm font-bold text-[var(--t-primary-ink)] transition-colors cursor-pointer"
        >
          {continueLabel}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
