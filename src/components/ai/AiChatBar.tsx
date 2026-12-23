import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Paperclip, Send, Sparkles, Trash2 } from "lucide-react";
import type { ChatMessage } from "../../types";
import { useApp } from "../../store/AppContext";
import { getEffectiveModel, isAiConfigured, sendAiChat } from "../../lib/ai";

interface AiChatBarProps {
  onOpenImport: (file?: File) => void;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  "This month summary",
  "Top hourly platform",
  "Pending payouts",
];

function isSupportedDropFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return [".csv", ".xlsx", ".xml", ".json", ".pdf"].some((ext) => lower.endsWith(ext));
}

export function AiChatBar({ onOpenImport, onOpenSettings }: AiChatBarProps) {
  const { state } = useApp();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const configured = isAiConfigured(state.settings.ai);
  const activeModel = getEffectiveModel(state.settings.ai);

  const submitPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    if (!configured) {
      setExpanded(true);
      setError("Set up your AI provider and model in Settings to start chatting.");
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now().toString(36)}`,
      role: "user",
      content: clean,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setExpanded(true);
    setLoading(true);
    setError(null);

    try {
      const reply = await sendAiChat(state.settings.ai, messages, clean, state);
      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now().toString(36)}`,
        role: "assistant",
        content: reply,
        createdAt: new Date().toISOString(),
      };
      setMessages([...nextHistory, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitPrompt(input);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && isSupportedDropFile(file)) {
      onOpenImport(file);
    } else if (file) {
      setExpanded(true);
      setError("Unsupported file. Drop CSV, XLSX, XML, JSON, or PDF.");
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
      className={`rounded-[22px] bg-[var(--t-surface)] border transition-colors ${
        dragOver
          ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)]"
          : "border-[var(--t-card-border)]"
      } shadow-[0_1px_2px_rgba(0,0,0,0.03)]`}
    >
      {/* Top Input Row */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 px-3.5 sm:px-4 py-2.5"
      >
        <div className="h-8 w-8 rounded-full bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center shrink-0">
          <Sparkles className="h-4 w-4" />
        </div>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about earnings, hours, or platforms..."
          className="flex-1 min-w-0 bg-transparent text-[13px] font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none"
        />

        {configured ? (
          <span className="hidden lg:inline-flex items-center rounded-full bg-[var(--t-info-bg)] px-2.5 py-1 text-[10px] font-bold text-[var(--t-info)] truncate max-w-[140px]">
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

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Collapse chat" : "Expand chat"}
            className="h-8 w-8 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] shrink-0 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        )}

        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="h-8 w-8 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-40 flex items-center justify-center text-[var(--t-primary-ink)] shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        </button>
      </form>

      {/* Quick Prompts */}
      {!expanded && messages.length === 0 && (
        <div className="flex items-center gap-1.5 px-4 pb-2.5 overflow-x-auto no-scrollbar">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void submitPrompt(q)}
              className="rounded-full bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)] border border-[var(--t-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] shrink-0 transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Message Thread */}
      {expanded && (
        <div className="border-t border-[var(--t-divider)] px-4 py-3 flex flex-col gap-3">
          {messages.length > 0 && (
            <div className="flex flex-col gap-2.5 max-h-[260px] overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)] font-medium"
                        : "bg-[var(--t-surface-subtle)] border border-[var(--t-border)] text-[var(--t-ink)]"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] px-3.5 py-2 text-xs font-medium text-[var(--t-muted)] flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Thinking...
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-2xl bg-[var(--t-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--t-danger)] flex items-center justify-between gap-2">
              <span>{error}</span>
              {!configured && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="rounded-full bg-[var(--t-danger)] text-white px-2.5 py-1 text-[10px] font-bold shrink-0 cursor-pointer"
                >
                  Open Settings
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitPrompt(q)}
                  className="rounded-full bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)] border border-[var(--t-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--t-muted)] hover:text-[var(--t-ink)] shrink-0 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                    setExpanded(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full hover:bg-[var(--t-surface-hover)] px-2.5 py-1 text-[11px] font-semibold text-[var(--t-muted)] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="rounded-full hover:bg-[var(--t-surface-hover)] px-2.5 py-1 text-[11px] font-semibold text-[var(--t-muted)] cursor-pointer"
              >
                Collapse
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
