import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface ThemedSelectOption {
  value: string;
  label: string;
  dotColor?: string;
}

interface ThemedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ThemedSelectOption[];
  placeholder?: string;
  variant?: "default" | "hero";
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

export function ThemedSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  variant = "default",
  ariaLabel,
  className = "",
  disabled = false,
}: ThemedSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;
  const isHero = variant === "hero";

  useEffect(() => {
    if (!open) return;
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open, selectedIndex]);

  useEffect(() => {
    if (!open || highlightedIndex < 0 || !listboxRef.current) return;
    const item = listboxRef.current.children[highlightedIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [open, highlightedIndex]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % Math.max(1, options.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + options.length) % Math.max(1, options.length));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const picked = options[highlightedIndex];
      if (picked) {
        onChange(picked.value);
      }
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`w-full flex items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-[border-color,background-color,box-shadow] duration-150 ${
          isHero
            ? "bg-[var(--t-hero-control)] border-[var(--t-hero-muted)]/25 text-[var(--t-hero-ink)] hover:bg-[var(--t-hero-control-hover)] focus:border-[var(--t-hero-accent)]"
            : "bg-[var(--t-surface-subtle)] border-[var(--t-border)] text-[var(--t-ink)] hover:border-[var(--t-border-hover)] focus:border-[var(--t-primary)]"
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          {selected?.dotColor && (
            <span
              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                isHero ? "ring-1 ring-white/25" : "ring-1 ring-black/10"
              }`}
              style={{ backgroundColor: selected.dotColor }}
            />
          )}
          <span
            className={`truncate ${
              selected ? "" : isHero ? "text-[var(--t-hero-muted)]" : "text-[var(--t-muted)]"
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          } ${isHero ? "text-[var(--t-hero-muted)]" : "text-[var(--t-muted)]"}`}
        />
      </button>

      {open && (
        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          className={`absolute left-0 right-0 mt-2 z-50 max-h-64 overflow-y-auto smooth-scroll rounded-2xl border p-1.5 shadow-2xl animate-popover-in ${
            isHero
              ? "bg-[var(--t-hero-bg)] border-[var(--t-hero-muted)]/25 text-[var(--t-hero-ink)]"
              : "bg-[var(--t-surface)] border-[var(--t-border)] text-[var(--t-ink)]"
          }`}
        >
          {options.length === 0 ? (
            <div
              className={`px-3 py-2.5 text-xs font-medium ${
                isHero ? "text-[var(--t-hero-muted)]" : "text-[var(--t-muted)]"
              }`}
            >
              No options available
            </div>
          ) : (
            options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium cursor-pointer transition-colors duration-100 ${
                    isHero
                      ? isSelected
                        ? "bg-[var(--t-hero-accent)] text-[var(--t-hero-accent-ink)] font-semibold"
                        : isHighlighted
                        ? "bg-[var(--t-hero-control-hover)] text-[var(--t-hero-ink)]"
                        : "text-[var(--t-hero-ink)] hover:bg-[var(--t-hero-control)]"
                      : isSelected
                      ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)] font-semibold"
                      : isHighlighted
                      ? "bg-[var(--t-surface-hover)] text-[var(--t-ink)]"
                      : "text-[var(--t-ink)] hover:bg-[var(--t-surface-hover)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {opt.dotColor && (
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                          isHero && !isSelected ? "ring-1 ring-white/25" : "ring-1 ring-black/15"
                        }`}
                        style={{ backgroundColor: opt.dotColor }}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {isSelected && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
