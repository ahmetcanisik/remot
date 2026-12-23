import type { AppTheme } from "../../types";

interface RemotLogoProps {
  theme: AppTheme;
  size?: number;
  animated?: boolean;
}

export function RemotLogo({ theme, size = 30, animated = false }: RemotLogoProps) {
  const isNordic = theme === "nordic";
  const isDark = theme === "dark";
  const bg = isNordic ? "#16212C" : isDark ? "#202026" : "#242429";
  const stroke = isNordic ? "#16212C" : isDark ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.12)";
  const accent = isNordic ? "#2F6FED" : "#D4F35E";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="9.5" fill={bg} stroke={stroke} strokeWidth="1.5" />
      <path
        d="M 12 25.5 V 16 C 12 12 15 10.5 19.2 10.5 H 23.8"
        stroke="#FFFFFF"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? "remot-logo-path" : undefined}
      />
      <circle
        cx="23.4"
        cy="23.2"
        r="3.1"
        fill={accent}
        className={animated ? "remot-logo-dot" : undefined}
      />
    </svg>
  );
}
