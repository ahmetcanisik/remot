import { useEffect, useRef, useState } from "react";
import {
  Check,
  History,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { AiProviderId, ChatMessage, ChatSession } from "../types";
import { useApp } from "../store/AppContext";
import { AI_PROVIDERS, getEffectiveModel, getProviderMeta, isAiConfigured } from "../lib/ai";
import { MarkdownMessage } from "../components/ai/MarkdownMessage";

interface ChatPageProps {
  sessions: ChatSession[];
  activeChatId: string | null;
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  onSendPrompt: (prompt: string) => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onDeleteChat: (id: string) => void;
  onOpenImport: (file?: File) => void;
  onOpenSettings: () => void;
}

const STARTER_PROMPTS = [
  "This month summary",
  "Top hourly project",
  "Pending payouts",
  "How many hours to reach monthly goal?",
];

function isSupportedDropFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return [".csv", ".xlsx", ".xml", ".json", ".pdf"].some((ext) => lower.endsWith(ext));
}

function formatChatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(date);
}

export function ChatPage({
  sessions,
  activeChatId,
  messages,
  loading,
  error,
  onSendPrompt,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onDeleteChat,
  onOpenImport,
  onOpenSettings,
}: ChatPageProps) {
  const { state, updateSettings } = useApp();
  const [input, setInput] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const ai = state.settings.ai;
  const configured = isAiConfigured(ai);
  const activeModel = getEffectiveModel(ai);
  const selectedModelValue = `${ai.provider}::${activeModel}`;
  const isCustomActive =
    ai.useCustomModel ||
    ai.provider === "custom" ||
    !AI_PROVIDERS.some((p) => p.id === ai.provider && p.models.includes(activeModel));

  const sortedSessions = sessions
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleModelChange = (value: string) => {
    const sepIdx = value.indexOf("::");
    if (sepIdx === -1) return;
    const provider = value.slice(0, sepIdx) as AiProviderId;
    const model = value.slice(sepIdx + 2);
    if (!provider || !model) return;
    if (provider === ai.provider && ai.useCustomModel && model === activeModel) return;

    const meta = getProviderMeta(provider);
    updateSettings({
      ai: {
        ...ai,
        provider,
        model,
        useCustomModel: false,
        baseUrl:
          provider === "ollama"
            ? ai.baseUrl || meta.defaultBaseUrl
            : provider === "custom"
            ? ai.baseUrl
            : "",
      },
    });
  };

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

  const startRename = (session: ChatSession) => {
    setEditingId(session.id);
    setEditingTitle(session.title);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      onRenameChat(editingId, editingTitle);
    }
    setEditingId(null);
    setEditingTitle("");
  };

  const renderSessionList = (onPicked?: () => void) => (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--t-divider)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-bold text-[var(--t-ink)]">Chats</span>
          <span className="rounded-full bg-[var(--t-surface-hover)] px-2 py-0.5 text-[10px] font-bold text-[var(--t-muted)] tabular-nums">
            {sortedSessions.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onPicked?.();
          }}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-2.5 py-1 text-[11px] font-bold text-[var(--t-primary-ink)] cursor-pointer shrink-0"
        >
          <Plus className="h-3 w-3" />
          New
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pt-2.5 flex flex-col gap-1 no-scrollbar">
        {sortedSessions.length === 0 ? (
          <div className="py-10 text-center text-xs font-medium text-[var(--t-muted)]">
            No saved chats yet.
          </div>
        ) : (
          sortedSessions.map((session) => {
            const active = session.id === activeChatId;
            const isEditing = editingId === session.id;
            return (
              <div
                key={session.id}
                className={`group rounded-2xl px-3 py-2.5 transition-colors flex items-center gap-2 ${
                  active
                    ? "bg-[var(--t-surface-selected)] border border-[var(--t-border)]"
                    : "border border-transparent hover:bg-[var(--t-surface-subtle)]"
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitRename();
                    }}
                    className="flex-1 flex items-center gap-1.5 min-w-0"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setEditingTitle("");
                        }
                      }}
                      className="flex-1 min-w-0 rounded-lg border border-[var(--t-primary)] bg-[var(--t-surface)] px-2 py-1 text-xs font-semibold text-[var(--t-ink)] outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save title"
                      className="h-6 w-6 rounded-full bg-[var(--t-primary)] text-[var(--t-primary-ink)] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChat(session.id);
                        onPicked?.();
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <MessageSquare className="h-3 w-3 text-[var(--t-muted)] shrink-0" />
                        <span className="text-xs font-semibold text-[var(--t-ink)] truncate">
                          {session.title}
                        </span>
                      </div>
                      <div className="text-[10px] font-medium text-[var(--t-muted)] mt-0.5 tabular-nums pl-[18px]">
                        {formatChatDate(session.updatedAt)} · {session.messages.length} msg
                        {session.messages.length === 1 ? "" : "s"}
                      </div>
                    </button>
                    <div
                      className={`flex items-center gap-0.5 shrink-0 ${
                        active ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                      } transition-opacity`}
                    >
                      <button
                        type="button"
                        onClick={() => startRename(session)}
                        title="Rename chat"
                        aria-label="Rename chat"
                        className="h-6 w-6 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-ink)] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteChat(session.id)}
                        title="Delete chat"
                        aria-label="Delete chat"
                        className="h-6 w-6 rounded-full hover:bg-[var(--t-danger-bg)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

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
            Ask about earnings, projects, payouts, or goals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <History className="h-3.5 w-3.5" />
            Chats
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            title={historyOpen ? "Hide chat history" : "Show chat history"}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <History className="h-3.5 w-3.5" />
            {historyOpen ? "Hide Chats" : "Chats"}
          </button>

          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-surface)] border border-[var(--t-card-border)] hover:bg-[var(--t-surface-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </button>

          <select
            value={selectedModelValue}
            onChange={(e) => handleModelChange(e.target.value)}
            aria-label="AI model"
            className="rounded-full bg-[var(--t-surface)] border border-[var(--t-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-ink)] outline-none focus:border-[var(--t-primary)] max-w-[220px] cursor-pointer"
          >
            {isCustomActive && (
              <optgroup label="Custom">
                <option value={selectedModelValue} className="bg-[var(--t-surface)] text-[var(--t-ink)]">
                  {activeModel || "Custom model"}
                </option>
              </optgroup>
            )}
            {AI_PROVIDERS.filter((p) => p.models.length > 0).map((provider) => (
              <optgroup key={provider.id} label={provider.label}>
                {provider.models.map((model) => (
                  <option
                    key={`${provider.id}::${model}`}
                    value={`${provider.id}::${model}`}
                    className="bg-[var(--t-surface)] text-[var(--t-ink)]"
                  >
                    {model}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {!configured && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="rounded-full bg-[var(--t-accent-soft)] hover:opacity-90 px-3.5 py-1.5 text-xs font-bold text-[var(--t-accent-soft-ink)] cursor-pointer"
            >
              Set up AI
            </button>
          )}
        </div>
      </div>

      {/* Main Split Area */}
      <div className="flex-1 min-h-0 flex gap-4">
        {/* Desktop History Sidebar */}
        {historyOpen && (
          <aside className="hidden lg:flex w-[256px] shrink-0 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] p-4 flex-col min-h-0">
            {renderSessionList()}
          </aside>
        )}

        {/* Active Conversation Column */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3">
          {/* Thread Card */}
          <div
            className={`flex-1 min-h-0 overflow-y-auto smooth-scroll rounded-[24px] bg-[var(--t-surface)] border transition-colors p-5 flex flex-col gap-3 ${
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
                  <div className="text-base font-bold text-[var(--t-ink)]">
                    Ask anything about your data
                  </div>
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
                      className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed ${
                        msg.role === "user"
                          ? "bg-[var(--t-primary)] text-[var(--t-primary-ink)] font-medium whitespace-pre-wrap"
                          : "bg-[var(--t-surface-subtle)] border border-[var(--t-border)] text-[var(--t-ink)]"
                      }`}
                    >
                      {msg.role === "assistant" ? (
                        <MarkdownMessage content={msg.content} />
                      ) : (
                        msg.content
                      )}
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
              placeholder="Ask about earnings, hours, or projects..."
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
      </div>

      {/* Mobile History Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-black/50 animate-backdrop-in"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-[290px] max-w-[85vw] h-full bg-[var(--t-surface)] border-r border-[var(--t-border)] p-4 flex flex-col gap-2 animate-drawer-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close chat history"
                className="h-8 w-8 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              {renderSessionList(() => setMobileDrawerOpen(false))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
