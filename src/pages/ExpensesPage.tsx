import { useEffect, useMemo, useState } from "react";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { EXPENSE_CATEGORIES, type CurrencyCode, type ExpenseCategory } from "../types";
import { useApp } from "../store/AppContext";
import { formatCurrency } from "../lib/analytics";
import { convertCurrency } from "../lib/fx";
import { PAGE_SIZE, Pagination, paginate } from "../components/ui/Pagination";

interface ExpensesPageProps {
  searchQuery: string;
}

export function ExpensesPage({ searchQuery }: ExpensesPageProps) {
  const { state, fxRates, addExpense, deleteExpense } = useApp();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const ym = todayIso.slice(0, 7);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Software & AI");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(state.settings.currency);
  const [date, setDate] = useState(todayIso);
  const [projectId, setProjectId] = useState("");
  const [deductible, setDeductible] = useState(true);
  const [catFilter, setCatFilter] = useState<string>("All");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [catFilter, searchQuery]);

  const expenses = state.expenses ?? [];
  const projectMap = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects]
  );

  const { monthTotal, allTimeTotal, deductibleTotal } = useMemo(() => {
    let mTotal = 0;
    let aTotal = 0;
    let dTotal = 0;
    for (const x of expenses) {
      const converted = convertCurrency(x.amount, x.currency, state.settings.currency, fxRates);
      aTotal += converted;
      if (x.date.startsWith(ym)) mTotal += converted;
      if (x.deductible) dTotal += converted;
    }
    return { monthTotal: mTotal, allTimeTotal: aTotal, deductibleTotal: dTotal };
  }, [expenses, ym, state.settings.currency, fxRates]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses
      .filter((x) => {
        if (catFilter !== "All" && x.category !== catFilter) return false;
        if (!q) return true;
        return (
          x.title.toLowerCase().includes(q) ||
          x.category.toLowerCase().includes(q) ||
          (x.projectId ? projectMap.get(x.projectId)?.name.toLowerCase().includes(q) ?? false : false)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, catFilter, searchQuery, projectMap]);

  const paged = useMemo(() => paginate(filtered, page, PAGE_SIZE), [filtered, page]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Math.max(0, Number(amount) || 0);
    if (!title.trim() || numAmount <= 0) return;
    addExpense({
      title: title.trim(),
      category,
      amount: Number(numAmount.toFixed(2)),
      currency,
      date,
      projectId: projectId || undefined,
      deductible,
    });
    setTitle("");
    setAmount("");
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
          Expenses
        </h1>
        <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
          Track tools, API costs, and hardware to calculate true net profit.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[24px] bg-[var(--t-hero-bg)] border border-[var(--t-live-border)] text-[var(--t-hero-ink)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-hero-muted)] uppercase">
            This Month
          </div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-hero-accent)]">
            {formatCurrency(monthTotal, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-muted)] uppercase">All-Time</div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-ink)]">
            {formatCurrency(allTimeTotal, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-muted)] uppercase">Deductible</div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-ink)]">
            {formatCurrency(deductibleTotal, state.settings.currency, 0)}
          </div>
        </div>
        <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-5">
          <div className="text-[11px] font-semibold text-[var(--t-muted)] uppercase">Entries</div>
          <div className="text-2xl sm:text-[28px] font-bold tracking-tight mt-2 tabular-nums text-[var(--t-ink)]">
            {expenses.length}
          </div>
        </div>
      </div>

      {/* Add Expense */}
      <form
        onSubmit={handleAdd}
        className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-4 sm:p-5 flex flex-col gap-3 gpu-card"
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Expense title (e.g. OpenAI API, Fiber Internet)..."
            className="sm:col-span-5 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-4 py-2.5 text-sm font-medium text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
            required
          />
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            className="sm:col-span-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-sm font-medium text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
            required
          />
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="sm:col-span-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-2.5 text-xs font-semibold text-[var(--t-ink)] outline-none"
          >
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="TRY">TRY</option>
          </select>
          <button
            type="submit"
            disabled={!title.trim() || !(Number(amount) > 0)}
            className="sm:col-span-3 btn-primary inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-40 px-5 py-2.5 text-sm font-semibold text-[var(--t-primary-ink)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] outline-none"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] tabular-nums outline-none"
          />

          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] outline-none max-w-[180px]"
          >
            <option value="">General</option>
            {state.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--t-muted)] pl-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={deductible}
              onChange={(e) => setDeductible(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--t-primary)]"
            />
            Tax-deductible
          </label>
        </div>
      </form>

      {/* Category Filter */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {["All", ...EXPENSE_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold shrink-0 cursor-pointer ${
              catFilter === cat
                ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                : "bg-[var(--t-surface)] border border-[var(--t-card-border)] text-[var(--t-muted)] hover:text-[var(--t-ink)]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Expense List */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center gap-2">
            <div className="h-11 w-11 rounded-2xl bg-[var(--t-surface-subtle)] flex items-center justify-center text-[var(--t-muted)]">
              <Receipt className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-[var(--t-ink)]">No expenses recorded</p>
            <p className="text-xs text-[var(--t-muted)]">Add business costs above to see true net profit.</p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--t-divider)]">
              {paged.items.map((x) => (
                <div
                  key={x.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-[var(--t-surface-subtle)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[var(--t-ink)] truncate">{x.title}</span>
                      <span className="rounded-full bg-[var(--t-surface-hover)] px-2 py-0.5 text-[10px] font-bold text-[var(--t-muted)]">
                        {x.category}
                      </span>
                      {x.deductible && (
                        <span className="rounded-full bg-[var(--t-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--t-success)]">
                          Deductible
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--t-muted)] tabular-nums mt-0.5">
                      {x.date}
                      {x.projectId ? ` · ${projectMap.get(x.projectId)?.name ?? "Project"}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold text-[var(--t-danger)] tabular-nums">
                      -{formatCurrency(x.amount, x.currency, 2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteExpense(x.id)}
                      aria-label="Delete expense"
                      className="h-7 w-7 rounded-full hover:bg-[var(--t-danger-bg)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              page={paged.safePage}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              className="px-5 py-3.5"
            />
          </>
        )}
      </div>
    </div>
  );
}
