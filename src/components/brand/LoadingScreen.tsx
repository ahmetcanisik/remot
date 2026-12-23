import type { AppTheme } from "../../types";
import { RemotLogo } from "./RemotLogo";

interface LoadingScreenProps {
  theme: AppTheme;
  label?: string;
}

export function LoadingScreen({ theme, label }: LoadingScreenProps) {
  return (
    <div
      className="min-h-screen bg-[var(--t-canvas)] text-[var(--t-ink)] flex flex-col items-center justify-center p-6 select-none"
      role="status"
      aria-live="polite"
      aria-label={label ?? "Loading remot"}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="relative h-24 w-24 flex items-center justify-center">
          <div
            className="absolute inset-2 rounded-full blur-2xl"
            style={{
              backgroundColor: "var(--t-accent)",
              opacity: 0.22,
              animation: "remot-breathe 2.4s ease-in-out infinite",
            }}
            aria-hidden="true"
          />

          <svg
            width="88"
            height="88"
            viewBox="0 0 88 88"
            fill="none"
            className="absolute inset-0 m-auto remot-orbit-ring"
            aria-hidden="true"
          >
            <circle
              cx="44"
              cy="44"
              r="39"
              stroke="var(--t-border)"
              strokeWidth="2.5"
            />
            <circle
              cx="44"
              cy="44"
              r="39"
              stroke="var(--t-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="62 184"
            />
          </svg>

          <div className="relative z-10 drop-shadow-sm">
            <RemotLogo theme={theme} size={52} animated />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <span className="text-lg font-bold tracking-tight text-[var(--t-ink)] leading-none">
            remot
          </span>
          <div className="w-28 h-1 rounded-full bg-[var(--t-border)] overflow-hidden relative">
            <div className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-[var(--t-primary)] remot-shimmer-bar" />
          </div>
          {label && (
            <span className="text-[11px] font-medium text-[var(--t-muted)]">
              {label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
