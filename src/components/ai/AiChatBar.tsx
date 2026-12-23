import { useState } from "react";
import { Loader2, MessageSquare, Paperclip, Send, Sparkles } from "lucide-react";
import { useApp } from "../../store/AppContext";
import { getEffectiveModel, isAiConfigured } from "../../lib/ai";

interface AiChatBarProps {
  messageCount: number;
  loading: boolean;
  onSubmitPrompt: (prompt: string) => void;
  onOpenChat: () => void;
  onOpenImport: (file?: File) => void;
  onOpenSettings: () => void;
}

function isSupportedDropFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return [".csv", ".xlsx", ".xml", ".json", ".pdf"].some((ext) => lower.endsWith(ext));
}

export function AiChatBar({
  messageCount,
  loading,
  onSubmitPrompt,
  onOpenChat,
  onOpenImport,
  onOpenSettings,
}: AiChatBarProps) {
  const { state } = useApp();
  const [input, setInput] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const configured = isAiConfigured(state.settings.ai);
  const activeModel = getEffectiveModel(state.settings.ai);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || loading) return;
    setInput("");
    onSubmitPrompt(clean);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && isSupportedDropFile(file)) {
      onOpenImport(file);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`h-[52px] rounded-full bg-[var(--t-surface)] border transition-colors flex items-center ${
        dragOver
          ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)]"
          : "border-[var(--t-card-border)]"
      } shadow-[0_1px_2px_rgba(0,0,0,0.03)]`}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full flex items-center gap-2 px-3 sm:px-3.5"
      >
        <div className="h-8 w-8 rounded-full bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center shrink-0">
          <Sparkles className="h-4 w-4" />
        </div>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask AI about earnings, hours, or platforms..."
          className="flex-1 min-w-0 bg-transparent text-[13px] font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none"
        />

        {messageCount > 0 && (
          <button
            type="button"
            onClick={onOpenChat}
            className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-2.5 py-1 text-[11px] font-bold text-[var(--t-ink)] shrink-0 tabular-nums cursor-pointer"
          >
            <MessageSquare className="h-3 w-3" />
            Chat ({messageCount})
          </button>
        )}

        {configured ? (
          <span className="hidden lg:inline-flex items-center rounded-full bg-[var(--t-info-bg)] px-2.5 py-1 text-[10px] font-bold text-[var(--t-info)] truncate max-w-[150px] shrink-0">
            {activeModel}
          </span>
        ) : (
          <button
            type="button"
            onClick={onOpenSettings}
            className="hidden sm:inline-flex items-center rounded-full bg-[var(--t-accent-soft)] hover:opacity-90 px-2.5 py-1 text-[10px] font-bold text-[var(--t-accent-soft-ink)] shrink-0 cursor-pointer"
          >
            Set up AI
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenImport()}
          title="Import CSV, XLSX, XML, JSON, or PDF"
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] px-3 py-1.5 text-xs font-semibold text-[var(--t-ink)] shrink-0 cursor-pointer"
        >
          <Paperclip className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Import</span>
        </button>

        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send to Chat"
          className="h-8 w-8 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-40 flex items-center justify-center text-[var(--t-primary-ink)] shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        </button>
      </form>
    </div>
  );
}
