import { useMemo, useState } from "react";
import { Calendar, Check, CheckSquare, Plus, Repeat, Trash2 } from "lucide-react";
import { PROJECT_COLORS, type TodoItem, type TodoPriority } from "../types";
import { useApp } from "../store/AppContext";
import { RecurringModal } from "../components/modals/RecurringModal";

interface TodosPageProps {
  searchQuery: string;
}

const PRIORITY_META: Record<TodoPriority, { label: string; badge: string; rank: number }> = {
  high: {
    label: "High",
    badge: "bg-[var(--t-danger-bg)] text-[var(--t-danger)]",
    rank: 0,
  },
  medium: {
    label: "Medium",
    badge: "bg-[var(--t-warning-bg)] text-[var(--t-warning)]",
    rank: 1,
  },
  low: {
    label: "Low",
    badge: "bg-[var(--t-passive-bg)] text-[var(--t-passive)]",
    rank: 2,
  },
};

export function TodosPage({ searchQuery }: TodosPageProps) {
  const { state, addTodo, updateTodo, toggleTodo, deleteTodo, clearCompletedTodos } = useApp();

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TodoPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [projectId, setProjectId] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [recurringOpen, setRecurringOpen] = useState(false);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const projectMap = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects]
  );

  const todos = state.todos ?? [];

  const counts = useMemo(() => {
    let completed = 0;
    for (const t of todos) {
      if (t.completed) completed += 1;
    }
    return {
      all: todos.length,
      active: todos.length - completed,
      completed,
    };
  }, [todos]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return todos
      .filter((t) => {
        if (filter === "active" && t.completed) return false;
        if (filter === "completed" && !t.completed) return false;
        if (q) {
          const prj = t.projectId ? projectMap.get(t.projectId) : undefined;
          return (
            t.title.toLowerCase().includes(q) ||
            (prj?.name.toLowerCase().includes(q) ?? false) ||
            t.priority.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pDiff = PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
        if (pDiff !== 0) return pDiff;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [todos, filter, searchQuery, projectMap]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    addTodo({
      title: clean,
      priority,
      dueDate: dueDate || undefined,
      projectId: projectId || undefined,
    });
    setTitle("");
    setDueDate("");
  };

  const startEdit = (todo: TodoItem) => {
    setEditingId(todo.id);
    setEditingTitle(todo.title);
  };

  const commitEdit = (todo: TodoItem) => {
    const clean = editingTitle.trim();
    if (clean && clean !== todo.title) {
      updateTodo({ ...todo, title: clean });
    }
    setEditingId(null);
    setEditingTitle("");
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Todos
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Quick action items synced across your devices.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setRecurringOpen(true)}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Repeat className="h-3.5 w-3.5" />
            Recurring
          </button>

          {counts.completed > 0 && (
            <button
              type="button"
              onClick={clearCompletedTodos}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-danger-bg)] hover:text-[var(--t-danger)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer tabular-nums"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Completed ({counts.completed})
            </button>
          )}
        </div>
      </div>

      {/* Quick Add Card */}
      <form
        onSubmit={handleAdd}
        className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-4 sm:p-5 flex flex-col gap-3 gpu-card"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a new todo item..."
            className="flex-1 min-w-0 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-4 py-2.5 text-sm font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none focus:border-[var(--t-primary)]"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-40 px-6 py-2.5 text-sm font-semibold text-[var(--t-primary-ink)] cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TodoPriority)}
            aria-label="Priority"
            className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)]"
          >
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Link project"
            className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)] max-w-[200px]"
          >
            <option value="">No project</option>
            {state.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            aria-label="Due date"
            className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] tabular-nums outline-none focus:border-[var(--t-primary)]"
          />
        </div>
      </form>

      {/* Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: "all", label: "All" },
            { id: "active", label: "Active" },
            { id: "completed", label: "Completed" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shrink-0 cursor-pointer ${
              filter === tab.id
                ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)]"
                : "bg-[var(--t-surface)] border border-[var(--t-card-border)] text-[var(--t-muted)] hover:text-[var(--t-ink)]"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                filter === tab.id
                  ? "bg-black/15 text-current"
                  : "bg-[var(--t-surface-hover)] text-[var(--t-ink)]"
              }`}
            >
              {counts[tab.id]}
            </span>
          </button>
        ))}
      </div>

      {/* Checklist */}
      <div className="rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center gap-2">
            <div className="h-11 w-11 rounded-2xl bg-[var(--t-surface-subtle)] flex items-center justify-center text-[var(--t-muted)]">
              <CheckSquare className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-[var(--t-ink)]">
              {todos.length === 0 ? "No todos yet" : "No matching todos"}
            </p>
            <p className="text-xs text-[var(--t-muted)]">
              {todos.length === 0
                ? "Add a quick item above to keep track of your day."
                : "Try switching filter or search query."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--t-divider)]">
            {filtered.map((todo) => {
              const prj = todo.projectId ? projectMap.get(todo.projectId) : undefined;
              const prjColor = prj ? PROJECT_COLORS[prj.color] ?? PROJECT_COLORS.lavender : null;
              const overdue = Boolean(!todo.completed && todo.dueDate && todo.dueDate < todayIso);
              const isEditing = editingId === todo.id;

              return (
                <div
                  key={todo.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-3.5 hover:bg-[var(--t-surface-subtle)] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleTodo(todo.id)}
                      aria-label={todo.completed ? "Mark incomplete" : "Mark complete"}
                      className={`h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        todo.completed
                          ? "bg-[var(--t-primary)] border-[var(--t-primary)] text-[var(--t-primary-ink)]"
                          : "border-[var(--t-border-hover)] hover:border-[var(--t-primary)] bg-transparent"
                      }`}
                    >
                      {todo.completed && <Check className="h-3 w-3 stroke-[3]" />}
                    </button>

                    {isEditing ? (
                      <input
                        type="text"
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={() => commitEdit(todo)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitEdit(todo);
                          if (e.key === "Escape") {
                            setEditingId(null);
                            setEditingTitle("");
                          }
                        }}
                        className="flex-1 min-w-0 rounded-xl border border-[var(--t-primary)] bg-[var(--t-surface)] px-2.5 py-1 text-sm font-medium text-[var(--t-ink)] outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(todo)}
                        title="Click to edit"
                        className={`text-left text-sm font-semibold truncate cursor-text ${
                          todo.completed
                            ? "line-through text-[var(--t-muted)]"
                            : "text-[var(--t-ink)]"
                        }`}
                      >
                        {todo.title}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pl-8 sm:pl-0 shrink-0 flex-wrap">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${PRIORITY_META[todo.priority].badge}`}
                    >
                      {PRIORITY_META[todo.priority].label}
                    </span>

                    {prj && prjColor && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--t-ink)]">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: prjColor.hex }}
                        />
                        {prj.name}
                      </span>
                    )}

                    {todo.dueDate && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          overdue
                            ? "bg-[var(--t-danger-bg)] text-[var(--t-danger)]"
                            : "bg-[var(--t-surface-hover)] text-[var(--t-muted)]"
                        }`}
                      >
                        <Calendar className="h-2.5 w-2.5" />
                        {todo.dueDate}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteTodo(todo.id)}
                      aria-label="Delete todo"
                      className="h-7 w-7 rounded-full hover:bg-[var(--t-danger-bg)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <RecurringModal
        open={recurringOpen}
        onClose={() => setRecurringOpen(false)}
        defaultKind="todo"
      />
    </div>
  );
}
