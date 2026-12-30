import { memo, useState } from "react";
import { ChevronDown, MoreVertical } from "lucide-react";
import type { CurrencyCode } from "../../types";
import type { ProjectBreakdown, SeriesPoint } from "../../lib/analytics";
import { formatCompactCurrency, formatCurrency, formatHours } from "../../lib/analytics";
import { useApp } from "../../store/AppContext";
import { AnimatedNumber } from "../ui/AnimatedNumber";

export const BubbleBreakdownChart = memo(function BubbleBreakdownChart({
  items,
  currency,
}: {
  items: ProjectBreakdown[];
  currency: CurrencyCode;
}) {
  const { state } = useApp();
  const isNordic = state.settings.theme === "nordic";
  const isNordicDark = state.settings.theme === "nordic-dark";
  const isDark = state.settings.theme === "dark";
  const [hovered, setHovered] = useState<string | null>(null);
  const top3 = items.slice(0, 3);

  const slots = isNordic
    ? [
        { cx: 112, cy: 112, r: 72, fill: "#2F6FED", text: "#FFFFFF" },
        { cx: 224, cy: 128, r: 58, fill: "#16212C", text: "#FFFFFF" },
        { cx: 156, cy: 194, r: 44, fill: "#2E7D61", text: "#FFFFFF" },
      ]
    : isNordicDark
    ? [
        { cx: 112, cy: 112, r: 72, fill: "#4C8BFF", text: "#FFFFFF" },
        { cx: 224, cy: 128, r: 58, fill: "#2B3F54", text: "#EEF4FA" },
        { cx: 156, cy: 194, r: 44, fill: "#34D399", text: "#0B1612" },
      ]
    : isDark
    ? [
        { cx: 112, cy: 112, r: 72, fill: "#B8B3F7", text: "#141417" },
        { cx: 224, cy: 128, r: 58, fill: "#32323D", text: "#FFFFFF" },
        { cx: 156, cy: 194, r: 44, fill: "#D4F35E", text: "#141417" },
      ]
    : [
        { cx: 112, cy: 112, r: 72, fill: "#B8B3F7", text: "#16161A" },
        { cx: 224, cy: 128, r: 58, fill: "#222226", text: "#FFFFFF" },
        { cx: 156, cy: 194, r: 44, fill: "#D4F35E", text: "#16161A" },
      ];

  const barColors = isNordic
    ? ["#2F6FED", "#16212C", "#2E7D61"]
    : isNordicDark
    ? ["#4C8BFF", "#6482A1", "#34D399"]
    : isDark
    ? ["#B8B3F7", "#71717A", "#D4F35E"]
    : ["#B8B3F7", "#222226", "#D4F35E"];
  const trackColor = "var(--t-divider)";

  if (top3.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-24 h-24 rounded-full bg-[var(--t-divider)] flex items-center justify-center text-xs font-semibold text-[var(--t-muted)]">
          No data
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 mt-3">
      <div className="relative w-full flex justify-center">
        <svg viewBox="0 0 320 250" className="w-full max-w-[300px] h-auto overflow-visible">
          {top3.map((item, idx) => {
            const slot = slots[idx];
            const ratio =
              top3[0].amount > 0 ? Math.max(0.68, Math.sqrt(item.amount / top3[0].amount)) : 1;
            const radius = idx === 0 ? 74 : Math.max(38, Math.round(70 * ratio));
            const isHovered = hovered === item.projectId;
            const dimmed = hovered !== null && !isHovered;
            return (
              <g
                key={item.projectId}
                className="cursor-pointer chart-bubble-in"
                style={{
                  transformOrigin: `${slot.cx}px ${slot.cy}px`,
                  animationDelay: `${idx * 90}ms`,
                }}
                onMouseEnter={() => setHovered(item.projectId)}
                onMouseLeave={() => setHovered(null)}
              >
                <g
                  style={{
                    transformOrigin: `${slot.cx}px ${slot.cy}px`,
                    transform: isHovered ? "scale(1.06)" : dimmed ? "scale(0.96)" : "scale(1)",
                    opacity: dimmed ? 0.6 : 1,
                    transition: "transform 220ms cubic-bezier(0.22,1.28,0.36,1), opacity 200ms ease",
                  }}
                >
                  <circle
                    cx={slot.cx}
                    cy={slot.cy}
                    r={radius}
                    fill={slot.fill}
                    stroke="var(--t-surface)"
                    strokeWidth="3"
                  />
                  <text
                    x={slot.cx}
                    y={slot.cy - 2}
                    textAnchor="middle"
                    fill={slot.text}
                    fontSize={idx === 0 ? 25 : idx === 1 ? 20 : 16}
                    fontWeight="700"
                    className="tabular-nums"
                  >
                    {formatCompactCurrency(item.amount, currency)}
                  </text>
                  <text
                    x={slot.cx}
                    y={slot.cy + (idx === 0 ? 18 : 15)}
                    textAnchor="middle"
                    fill={slot.text}
                    fontSize={10}
                    fontWeight="500"
                    opacity={slot.text === "#FFFFFF" ? 0.78 : 0.7}
                  >
                    {item.name.slice(0, 12)}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
        {hovered && (
          <div className="pointer-events-none absolute -top-2 right-0 rounded-full bg-[var(--t-primary)] px-3 py-1 text-[11px] font-medium text-[var(--t-primary-ink)] shadow-sm tabular-nums">
            {(() => {
              const found = top3.find((t) => t.projectId === hovered);
              if (!found) return null;
              return `${found.name}: ${formatCurrency(found.amount, currency, 0)} · ${found.hours.toFixed(1)}h`;
            })()}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3.5 pt-1">
        {top3.map((item, idx) => (
          <div key={item.projectId} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-1 tabular-nums">
                <span className="text-[22px] font-bold tracking-tight text-[var(--t-ink)]">
                  {item.percent}
                </span>
                <span className="text-xs font-medium text-[var(--t-muted)]">%</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--t-ink)]">
                <span>{item.name}</span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: barColors[idx] }}
                />
              </div>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: trackColor }}
            >
              <div
                className="h-full rounded-full chart-progress-in transition-[width] duration-500"
                style={{
                  width: `${Math.max(4, item.percent)}%`,
                  backgroundColor: barColors[idx],
                  animationDelay: `${180 + idx * 80}ms`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

export const DotMatrixChart = memo(function DotMatrixChart({ values }: { values: number[] }) {
  const { state } = useApp();
  const isNordic = state.settings.theme === "nordic";
  const isNordicDark = state.settings.theme === "nordic-dark";
  const isDark = state.settings.theme === "dark";
  const rows = 6;
  const cols = values.length;
  return (
    <div className="w-full pt-2">
      <svg viewBox={`0 0 ${cols * 20} ${rows * 15}`} className="w-full h-auto">
        {values.map((level, colIdx) =>
          Array.from({ length: rows }).map((_, rowIdx) => {
            const fromBottom = rows - rowIdx;
            const active = fromBottom <= level;
            const isPeak = fromBottom === level && level >= 4;
            const fill = isNordic
              ? !active
                ? "#EEF1F4"
                : isPeak
                ? "#2F6FED"
                : fromBottom >= 4
                ? "#6F9DF5"
                : fromBottom >= 2
                ? "#B4CCFA"
                : "#DCE6FB"
              : isNordicDark
              ? !active
                ? "#1F2D3A"
                : isPeak
                ? "#34D399"
                : fromBottom >= 4
                ? "#4C8BFF"
                : fromBottom >= 2
                ? "#365D8F"
                : "#263B54"
              : isDark
              ? !active
                ? "#272730"
                : isPeak
                ? "#D4F35E"
                : fromBottom >= 4
                ? "#B8B3F7"
                : fromBottom >= 2
                ? "#6F69B8"
                : "#403C66"
              : !active
              ? "#F0F0F4"
              : isPeak
              ? "#8E86F5"
              : fromBottom >= 4
              ? "#B8B3F7"
              : fromBottom >= 2
              ? "#D5D2FA"
              : "#E4E2FC";
            return (
              <circle
                key={`${colIdx}-${rowIdx}`}
                cx={colIdx * 20 + 10}
                cy={rowIdx * 15 + 7.5}
                r={5}
                fill={fill}
                className={active ? "chart-dot-in" : undefined}
                style={
                  active
                    ? { animationDelay: `${colIdx * 24 + fromBottom * 28}ms` }
                    : undefined
                }
              />
            );
          })
        )}
      </svg>
    </div>
  );
});

export const MonthlyAnalysisChart = memo(function MonthlyAnalysisChart({
  monthlySeries,
  weeklySeries,
  currency,
}: {
  monthlySeries: SeriesPoint[];
  weeklySeries: SeriesPoint[];
  currency: CurrencyCode;
}) {
  const { state } = useApp();
  const isNordic = state.settings.theme === "nordic";
  const isNordicDark = state.settings.theme === "nordic-dark";
  const [mode, setMode] = useState<"monthly" | "weekly">("monthly");
  const series = mode === "monthly" ? monthlySeries : weeklySeries;
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const activePoint =
    series.find((p) => p.key === selectedKey) ??
    series[series.length - 1] ?? {
      key: "",
      label: "-",
      earnings: 0,
      hours: 0,
      efficiency: 0,
      isCurrent: true,
    };

  const maxEarn = Math.max(100, ...series.map((s) => s.earnings));
  const maxHours = Math.max(10, ...series.map((s) => s.hours));
  const patternId = `hatch-${state.settings.theme}-${mode}`;

  const earnBarColor = isNordic ? "#2F6FED" : isNordicDark ? "#4C8BFF" : "#D4F35E";
  const hrsBarColor = isNordic ? "#2E7D61" : isNordicDark ? "#34D399" : "#B8B3F7";
  const hatchBg = isNordic
    ? "#F7F9FB"
    : isNordicDark
    ? "#1A2532"
    : state.settings.theme === "dark"
    ? "#1C1C23"
    : "#2A2A2F";
  const hatchStroke = isNordic ? "#DCE6FB" : isNordicDark ? "#2B415C" : "#4D542E";
  const labelActive = isNordic ? "#16212C" : isNordicDark ? "#EEF4FA" : "#FFFFFF";
  const labelMuted = isNordic ? "#6C7A89" : isNordicDark ? "#8FA3B8" : "#8B8B96";

  return (
    <div className="rounded-[24px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-[var(--t-hero-control)] flex items-center justify-center">
            <MoreVertical className="h-4 w-4 text-[var(--t-hero-muted)] rotate-90" />
          </div>
          <span className="text-[15px] font-semibold text-[var(--t-hero-ink)]">
            Income Analysis
          </span>
        </div>
        <button
          onClick={() => {
            setMode((m) => (m === "monthly" ? "weekly" : "monthly"));
            setSelectedKey(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-hero-control)] hover:bg-[var(--t-hero-control-hover)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-hero-ink)] transition-colors cursor-pointer"
        >
          {mode === "monthly" ? "Monthly" : "Weekly"}
          <ChevronDown className="h-3.5 w-3.5 opacity-80" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-5 mb-4 max-w-[380px]">
        <div className="flex items-start gap-2.5">
          <span
            className="mt-1 h-7 w-1.5 rounded-full shrink-0"
            style={{ backgroundColor: earnBarColor }}
          />
          <div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <AnimatedNumber
                value={activePoint.efficiency}
                format={(n) => String(Math.round(n))}
                duration={420}
                className="text-[28px] sm:text-[32px] font-bold leading-none tracking-tight"
              />
              <span className="text-xs font-medium text-[var(--t-hero-muted)]">%</span>
            </div>
            <div className="text-[11px] font-medium text-[var(--t-hero-muted)] mt-1 tabular-nums">
              Target ·{" "}
              <AnimatedNumber
                value={activePoint.earnings}
                format={(n) => formatCurrency(n, currency, 0)}
                duration={420}
              />
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <span
            className="mt-1 h-7 w-1.5 rounded-full shrink-0"
            style={{ backgroundColor: hrsBarColor }}
          />
          <div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <AnimatedNumber
                value={activePoint.hours}
                format={(n) => formatHours(n)}
                duration={420}
                className="text-[28px] sm:text-[32px] font-bold leading-none tracking-tight"
              />
            </div>
            <div className="text-[11px] font-medium text-[var(--t-hero-muted)] mt-1">
              Billable Duration
            </div>
          </div>
        </div>
      </div>

      <div className="w-full overflow-x-auto no-scrollbar">
        <svg viewBox="0 0 560 156" className="w-full min-w-[340px] h-auto">
          <defs>
            <pattern
              id={patternId}
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(42)"
            >
              <rect width="7" height="7" fill={hatchBg} />
              <line x1="0" y1="0" x2="0" y2="7" stroke={hatchStroke} strokeWidth="2.2" />
            </pattern>
          </defs>

          <g key={mode}>
            {series.map((point, idx) => {
              const xBase = idx * 78 + 20;
              const isSelected = point.key === activePoint.key;
              const earnH = Math.max(16, Math.round((point.earnings / maxEarn) * 116));
              const hrsH = Math.max(16, Math.round((point.hours / maxHours) * 100));
              return (
                <g
                  key={point.key}
                  onClick={() => setSelectedKey(point.key)}
                  className="cursor-pointer group"
                >
                  <rect
                    x={xBase}
                    y={128 - earnH}
                    width="22"
                    height={earnH}
                    rx="11"
                    fill={isSelected ? earnBarColor : `url(#${patternId})`}
                    className="chart-bar-rise transition-opacity duration-200 group-hover:opacity-90"
                    style={{ animationDelay: `${idx * 45}ms` }}
                  />
                  <rect
                    x={xBase + 26}
                    y={128 - hrsH}
                    width="22"
                    height={hrsH}
                    rx="11"
                    fill={isSelected ? hrsBarColor : `url(#${patternId})`}
                    className="chart-bar-rise transition-opacity duration-200 group-hover:opacity-90"
                    style={{ animationDelay: `${idx * 45 + 35}ms` }}
                  />
                  <text
                    x={xBase + 24}
                    y={149}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isSelected ? "700" : "500"}
                    fill={isSelected ? labelActive : labelMuted}
                  >
                    {point.label}
                    {isSelected ? " ↗" : ""}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
});
