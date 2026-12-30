import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, FileText, List, PenLine, Pin, Plus, Tag, Trash2, X } from "lucide-react";
import { PROJECT_COLORS, type NoteItem } from "../types";
import { useApp } from "../store/AppContext";
import { MarkdownMessage } from "../components/ai/MarkdownMessage";

interface NotesPageProps {
  searchQuery: string;
}

function formatNoteDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(date);
  }
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(date);
}

export function NotesPage({ searchQuery }: NotesPageProps) {
  const { state, addNote, updateNote, togglePinNote, deleteNote } = useApp();
  const notes = state.notes ?? [];

  const [selectedId, setSelectedId] = useState<string | null>(() => notes[0]?.id ?? null);
  const [filterMode, setFilterMode] = useState<"all" | "pinned">("all");
  const [localQuery, setLocalQuery] = useState("");
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [tagDraft, setTagDraft] = useState("");
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const projectMap = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects]
  );

  const sortedFiltered = useMemo(() => {
    const q = (localQuery.trim() || searchQuery.trim()).toLowerCase();
    return notes
      .filter((n) => {
        if (filterMode === "pinned" && !n.pinned) return false;
        if (!q) return true;
        const prj = n.projectId ? projectMap.get(n.projectId) : undefined;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          (prj?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, filterMode, localQuery, searchQuery, projectMap]);

  const selectNewestAfterAddRef = useRef(false);
  const prevNoteIdsRef = useRef<Set<string>>(new Set(notes.map((n) => n.id)));

  // Keep selectedId pointing to a valid note, and select freshly created note
  useEffect(() => {
    if (selectNewestAfterAddRef.current) {
      const added = notes.find((n) => !prevNoteIdsRef.current.has(n.id));
      if (added) {
        selectNewestAfterAddRef.current = false;
        setSelectedId(added.id);
      }
    }
    prevNoteIdsRef.current = new Set(notes.map((n) => n.id));
    if (selectedId && notes.some((n) => n.id === selectedId)) return;
    setSelectedId(sortedFiltered[0]?.id ?? notes[0]?.id ?? null);
  }, [notes, selectedId, sortedFiltered]);

  const activeNote: NoteItem | null = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  const handleCreateNote = () => {
    selectNewestAfterAddRef.current = true;
    addNote({ title: "", content: "" });
    setViewMode("edit");
    setMobileDrawerOpen(false);
  };

  const handleAddTag = (raw: string) => {
    if (!activeNote) return;
    const clean = raw.replace(/,/g, "").trim().slice(0, 32);
    if (!clean) return;
    if (activeNote.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagDraft("");
      return;
    }
    updateNote({ ...activeNote, tags: [...activeNote.tags, clean].slice(0, 20) });
    setTagDraft("");
  };

  const handleRemoveTag = (tag: string) => {
    if (!activeNote) return;
    updateNote({ ...activeNote, tags: activeNote.tags.filter((t) => t !== tag) });
  };

  const wordCount = useMemo(() => {
    if (!activeNote?.content.trim()) return 0;
    return activeNote.content.trim().split(/\s+/).length;
  }, [activeNote?.content]);

  const renderNoteList = (onPicked?: () => void) => (
    <div className="flex flex-col h-full min-h-0 gap-3">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--t-divider)] shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-[var(--t-ink)]">Notes</span>
          <span className="rounded-full bg-[var(--t-surface-hover)] px-2 py-0.5 text-[10px] font-bold text-[var(--t-muted)] tabular-nums">
            {sortedFiltered.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            handleCreateNote();
            onPicked?.();
          }}
          className="btn-primary inline-flex items-center gap-1 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-2.5 py-1 text-[11px] font-bold text-[var(--t-primary-ink)] cursor-pointer shrink-0"
        >
          <Plus className="h-3 w-3" />
          New
        </button>
      </div>

      <div className="flex flex-col gap-2 shrink-0">
        <input
          type="text"
          value={localQuery}
          onChange={(e) => setLocalQuery(e.target.value)}
          placeholder="Filter notes..."
          className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none focus:border-[var(--t-primary)]"
        />
        <div className="grid grid-cols-2 gap-1 rounded-full bg-[var(--t-surface-subtle)] p-0.5 border border-[var(--t-border)]">
          {(["all", "pinned"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`rounded-full py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                filterMode === mode
                  ? "bg-[var(--t-surface)] text-[var(--t-ink)] shadow-sm"
                  : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
              }`}
            >
              {mode === "all" ? "All" : "Pinned"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto smooth-scroll flex flex-col gap-1.5 pr-0.5">
        {sortedFiltered.length === 0 ? (
          <div className="py-10 text-center text-xs font-medium text-[var(--t-muted)]">
            {filterMode === "pinned" ? "No pinned notes." : "No notes yet."}
          </div>
        ) : (
          sortedFiltered.map((note) => {
            const active = note.id === activeNote?.id;
            const prj = note.projectId ? projectMap.get(note.projectId) : undefined;
            const prjColor = prj ? PROJECT_COLORS[prj.color] ?? PROJECT_COLORS.lavender : null;
            const snippet = note.content.replace(/[#>*_`~-]/g, "").trim().slice(0, 72);
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => {
                  setSelectedId(note.id);
                  onPicked?.();
                }}
                className={`w-full text-left rounded-2xl p-3 border transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--t-surface-selected)] border-[var(--t-border)]"
                    : "border-transparent hover:bg-[var(--t-surface-subtle)]"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-[var(--t-ink)] truncate">
                    {note.title || "Untitled Note"}
                  </span>
                  {note.pinned && <Pin className="h-3 w-3 text-[var(--t-primary)] shrink-0 fill-current" />}
                </div>
                {snippet && (
                  <div className="text-[11px] font-medium text-[var(--t-muted)] mt-1 line-clamp-2">
                    {snippet}
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] font-medium text-[var(--t-muted)] tabular-nums">
                  <span className="flex items-center gap-1 min-w-0 truncate">
                    {prj && prjColor && (
                      <>
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: prjColor.hex }}
                        />
                        <span className="truncate">{prj.name}</span>
                      </>
                    )}
                  </span>
                  <span className="shrink-0">{formatNoteDate(note.updatedAt)}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-[calc(100vh-148px)] md:h-[calc(100vh-116px)] min-h-[460px] gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            Notes
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Capture project notes, guidelines, and ideas in Markdown.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="lg:hidden btn-secondary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <List className="h-3.5 w-3.5" />
            All Notes
          </button>
          <button
            type="button"
            onClick={handleCreateNote}
            className="btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-4 py-1.5 text-xs font-semibold text-[var(--t-primary-ink)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Note
          </button>
        </div>
      </div>

      {/* Split Workspace */}
      <div className="flex-1 min-h-0 flex gap-4">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-[268px] shrink-0 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-4 flex-col min-h-0">
          {renderNoteList()}
        </aside>

        {/* Editor / Preview */}
        <div className="flex-1 min-w-0 min-h-0 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] flex flex-col overflow-hidden">
          {!activeNote ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 p-8">
              <div className="h-12 w-12 rounded-2xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-bold text-[var(--t-ink)]">No note selected</div>
                <div className="text-xs font-medium text-[var(--t-muted)] mt-1">
                  Create a note to save guidelines, prompts, or meeting recaps.
                </div>
              </div>
              <button
                type="button"
                onClick={handleCreateNote}
                className="btn-primary mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--t-primary)] px-5 py-2 text-xs font-bold text-[var(--t-primary-ink)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Note
              </button>
            </div>
          ) : (
            <>
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[var(--t-divider)] shrink-0">
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => updateNote({ ...activeNote, title: e.target.value })}
                  placeholder="Note title..."
                  className="flex-1 min-w-[160px] bg-transparent text-lg font-bold tracking-tight text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none"
                />

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <div className="inline-flex rounded-full bg-[var(--t-surface-subtle)] border border-[var(--t-border)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode("edit")}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        viewMode === "edit"
                          ? "bg-[var(--t-surface)] text-[var(--t-ink)] shadow-sm"
                          : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
                      }`}
                    >
                      <PenLine className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("preview")}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        viewMode === "preview"
                          ? "bg-[var(--t-surface)] text-[var(--t-ink)] shadow-sm"
                          : "text-[var(--t-muted)] hover:text-[var(--t-ink)]"
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      Preview
                    </button>
                  </div>

                  <select
                    value={activeNote.projectId ?? ""}
                    onChange={(e) =>
                      updateNote({ ...activeNote, projectId: e.target.value || undefined })
                    }
                    aria-label="Link project"
                    className="rounded-full border border-[var(--t-border)] bg-[var(--t-surface-subtle)] px-3 py-1 text-[11px] font-semibold text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)] max-w-[140px]"
                  >
                    <option value="">No project</option>
                    {state.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => togglePinNote(activeNote.id)}
                    title={activeNote.pinned ? "Unpin note" : "Pin note"}
                    aria-label={activeNote.pinned ? "Unpin note" : "Pin note"}
                    className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer ${
                      activeNote.pinned
                        ? "bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)]"
                        : "bg-[var(--t-surface-hover)] text-[var(--t-muted)] hover:text-[var(--t-ink)]"
                    }`}
                  >
                    <Pin className={`h-3.5 w-3.5 ${activeNote.pinned ? "fill-current" : ""}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteNote(activeNote.id)}
                    title="Delete note"
                    aria-label="Delete note"
                    className="h-8 w-8 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-danger-bg)] text-[var(--t-muted)] hover:text-[var(--t-danger)] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Tags Row */}
              <div className="flex items-center gap-1.5 flex-wrap px-5 py-2 border-b border-[var(--t-divider)] bg-[var(--t-surface-subtle)]/50 shrink-0">
                <Tag className="h-3 w-3 text-[var(--t-muted)] shrink-0" />
                {activeNote.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--t-surface-hover)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--t-ink)]"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`Remove tag ${tag}`}
                      className="text-[var(--t-muted)] hover:text-[var(--t-danger)] cursor-pointer"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.endsWith(",")) handleAddTag(val);
                    else setTagDraft(val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddTag(tagDraft);
                    }
                  }}
                  placeholder="Add tag..."
                  className="bg-transparent text-[11px] font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none min-w-[90px] flex-1"
                />
              </div>

              {/* Body */}
              <div className="flex-1 min-h-0 overflow-y-auto smooth-scroll p-5">
                {viewMode === "edit" ? (
                  <textarea
                    value={activeNote.content}
                    onChange={(e) => updateNote({ ...activeNote, content: e.target.value })}
                    placeholder="Write notes, project guidelines, prompts, or checklists in Markdown..."
                    className="w-full h-full min-h-[260px] resize-none bg-transparent text-[13.5px] leading-relaxed font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none"
                  />
                ) : activeNote.content.trim() ? (
                  <MarkdownMessage content={activeNote.content} />
                ) : (
                  <div className="py-10 text-center text-xs font-medium text-[var(--t-muted)]">
                    Nothing to preview yet. Switch to Edit to start writing.
                  </div>
                )}
              </div>

              {/* Footer Status */}
              <div className="flex items-center justify-between gap-2 px-5 py-2.5 border-t border-[var(--t-divider)] text-[11px] font-medium text-[var(--t-muted)] tabular-nums shrink-0">
                <span>
                  {wordCount} word{wordCount === 1 ? "" : "s"} · {activeNote.content.length} chars
                </span>
                <span>Updated {formatNoteDate(activeNote.updatedAt)}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Notes Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-black/50 animate-backdrop-in"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-[300px] max-w-[85vw] h-full bg-[var(--t-surface)] border-r border-[var(--t-border)] p-4 flex flex-col gap-2 animate-drawer-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close notes list"
                className="h-8 w-8 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              {renderNoteList(() => setMobileDrawerOpen(false))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
