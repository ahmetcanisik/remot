import { useEffect, useRef, useState } from "react";
import { Loader2, Paperclip, Send, Sparkles, Trash2 } from "lucide-react";
import type { ChatMessage } from "../types";
import { useApp } from "../store/AppContext";
import { getEffectiveModel, isAiConfigured } from "../lib/ai";

interface ChatPageProps {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  onSendPrompt: (prompt: string) => void;
  onClear: () => void;
  onOpenImport: (file?: File) => void;
  onOpenSettings: () => void;
}

const STARTER_PROMPTS = [
  "This month summary",
  "Top hourly platform",
  "Pending payouts",
  "How many hours to reach monthly goal?",
];

function isSupportedDropFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return [".csv", ".xlsx", ".xml", ".json", ".pdf"].some((ext) => lower.endsWith(ext));
}

export function ChatPage({
  messages,
  loading,
  error,
  onSendPrompt,
  onClear,
  onOpenImport,
  onOpenSettings,
}: ChatPageProps) {
  const { state } = useApp();
  const [input, setInput] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const configured = isAiConfigured(state.settings.ai);
  const activeModel = getEffectiveModel(state.settings.ai);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || loading) return;
    setInput("");
    onSendPrompt(clean);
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
      className="flex flex-col h-[calc(100vh-148px)] md:h-[calc(100vh-116px)] min-h-[440px] gap-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--t-ink)] leading-tight">
            AI Chat
          </h1>
          <p className="text-xs sm:text-[13px] font-medium text-[var(--t-muted)] mt-0.5">
            Ask about earnings, platforms, payouts, or goals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {configured ? (
            <span className="rounded-full bg-[var(--t-info-bg)] px-3 py-1.5 text-[11px] font-bold text-[var(--t-info)] truncate max-w-[190px]">
              {activeModel}
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="rounded-full bg-[var(--t-accent-soft)] hover:opacity-90 px-3.5 py-1.5 text-xs font-bold text-[var(--t-accent-soft-ink)] cursor-pointer"
            >
              Set up AI
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenImport()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Paperclip className="h-3.5 w-3.5" />
            Import
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-danger-bg)] hover:text-[var(--t-danger)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-muted)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Thread Card */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto rounded-[24px] bg-[var(--t-surface)] border transition-colors p-5 flex flex-col gap-3 ${
          dragOver
            ? "border-[var(--t-primary)] bg-[var(--t-surface-selected)]"
            : "border-[var(--t-card-border)]"
        }`}
      >
        {messages.length === 0 && !loading && !error ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-8">
            <div className="h-12 w-12 rounded-2xl bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)] flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-[var(--t-ink)]">Ask anything about your data</div>
              <div className="text-xs font-medium text-[var(--t-muted)] mt-1">
                Drop a CSV, XLSX, XML, JSON, or PDF file here to import.
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-[480px]">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendPrompt(prompt)}
                  className="rounded-full bg-[var(--t-surface-subtle)] hover:bg-[var(--t-surface-hover)] border border-[var(--t-border)] px-3.5 py-2 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-wrap ${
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
                <div className="rounded-2xl bg-[var(--t-surface-subtle)] border border-[var(--t-border)] px-4 py-2.5 text-xs font-semibold text-[var(--t-muted)] inline-flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Thinking...
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-[var(--t-danger-bg)] px-4 py-3 text-xs font-semibold text-[var(--t-danger)] flex items-center justify-between gap-3">
                <span>{error}</span>
                {!configured && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="rounded-full bg-[var(--t-danger)] text-white px-3 py-1 text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    Open Settings
                  </button>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Bottom Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex items-center gap-2 px-3.5 py-2"
      >
        <button
          type="button"
          onClick={() => onOpenImport()}
          title="Import CSV, XLSX, XML, JSON, or PDF"
          className="h-9 w-9 rounded-full bg-[var(--t-surface-hover)] hover:bg-[var(--t-border)] flex items-center justify-center text-[var(--t-ink)] shrink-0 cursor-pointer"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about earnings, hours, or platforms..."
          className="flex-1 min-w-0 bg-transparent text-[13.5px] font-medium text-[var(--t-ink)] placeholder:text-[var(--t-muted)] outline-none"
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="h-9 w-9 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] disabled:opacity-40 flex items-center justify-center text-[var(--t-primary-ink)] shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
