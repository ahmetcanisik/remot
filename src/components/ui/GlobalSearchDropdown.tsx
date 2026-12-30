import {
  CheckSquare,
  Compass,
  FileText,
  Layers,
  ListChecks,
  MessageSquare,
  Receipt,
  Settings,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  SEARCH_CATEGORY_ORDER,
  type GlobalSearchItem,
  type SearchResultCategory,
} from "../../lib/globalSearch";

const CATEGORY_ICONS: Record<SearchResultCategory, React.ReactNode> = {
  Tabs: <Compass className="h-3.5 w-3.5" />,
  Settings: <Settings className="h-3.5 w-3.5" />,
  Features: <Sparkles className="h-3.5 w-3.5" />,
  Projects: <Layers className="h-3.5 w-3.5" />,
  Tasks: <ListChecks className="h-3.5 w-3.5" />,
  Todos: <CheckSquare className="h-3.5 w-3.5" />,
  Notes: <FileText className="h-3.5 w-3.5" />,
  Expenses: <Receipt className="h-3.5 w-3.5" />,
  Payouts: <Wallet className="h-3.5 w-3.5" />,
  Chats: <MessageSquare className="h-3.5 w-3.5" />,
};

interface GlobalSearchDropdownProps {
  query: string;
  results: GlobalSearchItem[];
  activeIndex: number;
  onHoverIndex: (idx: number) => void;
  onSelect: (item: GlobalSearchItem) => void;
  isMobile?: boolean;
}

export function GlobalSearchDropdown({
  query,
  results,
  activeIndex,
  onHoverIndex,
  onSelect,
  isMobile = false,
}: GlobalSearchDropdownProps) {
  const groups = SEARCH_CATEGORY_ORDER.map((category) => ({
    category,
    items: results.filter((r) => r.category === category),
  })).filter((g) => g.items.length > 0);

  let runningIndex = 0;

  return (
    <div
      className={`${
        isMobile
          ? "mt-2 max-h-[60vh] rounded-[20px]"
          : "absolute right-0 top-full mt-2 w-[360px] max-h-[420px] rounded-[22px]"
      } z-50 overflow-y-auto smooth-scroll bg-[var(--t-surface)] border border-[var(--t-border)] shadow-2xl p-2 animate-popover-in`}
      role="listbox"
      aria-label="Search results"
    >
      {results.length === 0 ? (
        <div className="py-8 px-4 text-center">
          <div className="text-xs font-semibold text-[var(--t-ink)]">
            No matches for &ldquo;{query.trim()}&rdquo;
          </div>
          <div className="text-[11px] text-[var(--t-muted)] mt-1">
            Try searching notes, tasks, todos, projects, settings, or features.
          </div>
        </div>
      ) : (
        groups.map(({ category, items }) => (
          <div key={category} className="mb-1.5 last:mb-0">
            <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--t-muted)]">
              {category}
            </div>
            {items.map((item) => {
              const idx = runningIndex++;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => onHoverIndex(idx)}
                  onMouseDown={(e) => {
                    // Prevent input blur before click executes
                    e.preventDefault();
                    onSelect(item);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                      : "text-[var(--t-ink)] hover:bg-[var(--t-surface-hover)]"
                  }`}
                >
                  <span
                    className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                      active
                        ? "bg-white/18 text-[var(--t-primary-ink)]"
                        : "bg-[var(--t-surface-subtle)] text-[var(--t-muted)]"
                    }`}
                  >
                    {CATEGORY_ICONS[item.category]}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12.5px] font-semibold truncate">{item.title}</span>
                    <span
                      className={`block text-[11px] truncate ${
                        active ? "opacity-80" : "text-[var(--t-muted)]"
                      }`}
                    >
                      {item.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
}
