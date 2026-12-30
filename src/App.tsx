import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage, ChatSession, NavTab, WorkEntry } from "./types";
import { AppProvider, useApp } from "./store/AppContext";
import { AuthProvider, useAuth } from "./store/AuthContext";
import { NotificationProvider } from "./store/NotificationContext";
import { UpdaterProvider, useUpdater } from "./store/UpdaterContext";
import {
  getWorkspaceStorageKey,
  loadLastTheme,
  saveChatSessions,
} from "./lib/auth";
import { isTauri, openExternalUrl } from "./lib/updater";
import { applyDocumentTheme } from "./lib/theme";
import { isAiConfigured, sendAiChat } from "./lib/ai";
import type { GlobalSearchAction, SettingsSectionId } from "./lib/globalSearch";
import { LoadingScreen } from "./components/brand/LoadingScreen";
import { AppShell } from "./components/layout/AppShell";
import { OverviewPage } from "./pages/OverviewPage";
import { AuthPage, type AuthMode } from "./pages/AuthPage";
import type { LegalDoc } from "./pages/LegalPage";
import { LockScreen } from "./pages/LockScreen";
import { RecoveryCodeCard } from "./components/auth/RecoveryCodeCard";
import { QuickLogModal } from "./components/modals/QuickLogModal";
import { AiImportModal } from "./components/modals/AiImportModal";
import { CommandPalette } from "./components/ui/CommandPalette";
import { TopAlertBanner } from "./components/ui/TopAlertBanner";

const ChatPage = lazy(() => import("./pages/ChatPage").then((m) => ({ default: m.ChatPage })));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage").then((m) => ({ default: m.ProjectsPage })));
const TasksPage = lazy(() => import("./pages/TasksPage").then((m) => ({ default: m.TasksPage })));
const TodosPage = lazy(() => import("./pages/TodosPage").then((m) => ({ default: m.TodosPage })));
const NotesPage = lazy(() => import("./pages/NotesPage").then((m) => ({ default: m.NotesPage })));
const PayoutsPage = lazy(() => import("./pages/PayoutsPage").then((m) => ({ default: m.PayoutsPage })));
const ExpensesPage = lazy(() => import("./pages/ExpensesPage").then((m) => ({ default: m.ExpensesPage })));
const TimerPage = lazy(() => import("./pages/TimerPage").then((m) => ({ default: m.TimerPage })));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const LegalPage = lazy(() => import("./pages/LegalPage").then((m) => ({ default: m.LegalPage })));
const SetupWizard = lazy(() =>
  import("./components/setup/SetupWizard").then((m) => ({ default: m.SetupWizard }))
);
const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);

function PageFallback() {
  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="h-9 w-48 rounded-2xl bg-[var(--t-surface)] border border-[var(--t-card-border)] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="h-36 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] animate-pulse" />
        <div className="h-36 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] animate-pulse" />
        <div className="h-36 rounded-[24px] bg-[var(--t-surface)] border border-[var(--t-card-border)] animate-pulse hidden lg:block" />
      </div>
    </div>
  );
}

function normalizePathname(raw: string): string {
  const clean = raw.replace(/\/+$/, "");
  return clean || "/";
}

function getLegalDocFromPath(pathname: string): LegalDoc | null {
  if (pathname === "/privacy") return "privacy";
  if (pathname === "/terms") return "terms";
  return null;
}

function deriveChatTitle(prompt: string): string {
  const collapsed = prompt.trim().replace(/\s+/g, " ");
  if (collapsed.length <= 44) return collapsed || "New Chat";
  return `${collapsed.slice(0, 41).trimEnd()}...`;
}

function RemotApp({
  accountId,
  onOpenLegal,
}: {
  accountId: string;
  onOpenLegal: (doc: LegalDoc) => void;
}) {
  const { state, upsertChatSession, renameChatSession, deleteChatSession, updateSettings } =
    useApp();
  const { lockWorkspace } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [settingsFocusSection, setSettingsFocusSection] = useState<SettingsSectionId | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WorkEntry | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importInitialFile, setImportInitialFile] = useState<File | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const chatSessions = state.chatSessions ?? [];
  const [activeChatId, setActiveChatId] = useState<string | null>(
    () => (state.chatSessions ?? [])[0]?.id ?? null
  );
  const [loadingChatId, setLoadingChatId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  const updater = useUpdater();

  useEffect(() => {
    saveChatSessions(accountId, chatSessions);
  }, [accountId, chatSessions]);

  if (!state.setupCompleted) {
    return (
      <Suspense fallback={<LoadingScreen theme={state.settings.theme} />}>
        <SetupWizard />
      </Suspense>
    );
  }

  const activeSession = chatSessions.find((s) => s.id === activeChatId) ?? null;
  const activeMessages = activeSession?.messages ?? [];
  const isChatLoading = Boolean(loadingChatId && loadingChatId === activeChatId);

  const openImport = (file?: File) => {
    setImportInitialFile(file ?? null);
    setImportModalOpen(true);
  };

  const handleNewChat = () => {
    setActiveChatId(null);
    setChatError(null);
  };

  const handleSelectChat = (id: string) => {
    setActiveChatId(id);
    setChatError(null);
  };

  const handleRenameChat = (id: string, title: string) => {
    renameChatSession(id, title);
  };

  const handleDeleteChat = (id: string) => {
    const remaining = chatSessions.filter((session) => session.id !== id);
    deleteChatSession(id);
    if (activeChatId === id) {
      setActiveChatId(remaining[0]?.id ?? null);
      setChatError(null);
    }
  };

  const handleSendChat = async (promptText: string, navigateToChat = false) => {
    const clean = promptText.trim();
    if (!clean) return;
    if (navigateToChat) {
      setActiveTab("chat");
    }
    if (loadingChatId) return;

    if (!isAiConfigured(state.settings.ai)) {
      setChatError("Configure your AI provider and model in Settings first.");
      return;
    }

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now().toString(36)}`,
      role: "user",
      content: clean,
      createdAt: now,
    };

    const existing = chatSessions.find((s) => s.id === activeChatId) ?? null;
    const prevMessages = existing?.messages ?? [];
    const targetChatId =
      existing?.id ?? `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const optimisticSession: ChatSession = existing
      ? { ...existing, messages: [...existing.messages, userMsg], updatedAt: now }
      : {
          id: targetChatId,
          title: deriveChatTitle(clean),
          messages: [userMsg],
          createdAt: now,
          updatedAt: now,
        };
    upsertChatSession(optimisticSession);
    if (!existing) setActiveChatId(targetChatId);

    setLoadingChatId(targetChatId);
    setChatError(null);

    try {
      const reply = await sendAiChat(state.settings.ai, prevMessages, clean, state);
      const replyTime = new Date().toISOString();
      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now().toString(36)}`,
        role: "assistant",
        content: reply,
        createdAt: replyTime,
      };
      upsertChatSession({
        ...optimisticSession,
        messages: [...optimisticSession.messages, assistantMsg],
        updatedAt: replyTime,
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setLoadingChatId((cur) => (cur === targetChatId ? null : cur));
    }
  };

  const handleExecuteSearchAction = (action: GlobalSearchAction) => {
    if (action.type === "tab") {
      setActiveTab(action.tab);
      setSearchQuery(action.filterQuery ?? "");
      return;
    }
    if (action.type === "settings") {
      setSettingsFocusSection(action.sectionId);
      setActiveTab("settings");
      setSearchQuery("");
      return;
    }
    if (action.type === "chat") {
      setActiveChatId(action.sessionId);
      setChatError(null);
      setActiveTab("chat");
      setSearchQuery("");
      return;
    }
    setSearchQuery("");
    switch (action.featureId) {
      case "quick_log":
        setEditingEntry(null);
        setLogModalOpen(true);
        break;
      case "ai_import":
        openImport();
        break;
      case "start_timer":
      case "pomodoro":
        setActiveTab("timer");
        break;
      case "lock":
        lockWorkspace();
        break;
      case "check_updates":
        setSettingsFocusSection("version");
        setActiveTab("settings");
        void updater.checkNow(false);
        break;
      case "theme_obsidian":
        updateSettings({ theme: "obsidian" });
        break;
      case "theme_nordic":
        updateSettings({ theme: "nordic" });
        break;
      case "theme_nordic_dark":
        updateSettings({ theme: "nordic-dark" });
        break;
      case "theme_dark":
        updateSettings({ theme: "dark" });
        break;
    }
  };

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onExecuteSearchAction={handleExecuteSearchAction}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        update={{
          availableVersion:
            updater.platform !== "web" &&
            (updater.status === "available" ||
              updater.status === "downloading" ||
              updater.status === "ready" ||
              updater.status === "permission_required")
              ? (updater.readyVersion ?? updater.updateInfo?.version ?? null)
              : null,
          readyVersion: updater.readyVersion,
          platform: updater.platform,
          progress: updater.progress,
          status: updater.status,
          onInstall: () => void updater.installNow(),
          onRestart: () => void updater.restartNow(),
          onCheck: () => void updater.checkNow(false),
        }}
      >
        {activeTab === "overview" ? (
          <OverviewPage
            chatMessageCount={activeMessages.length}
            chatLoading={isChatLoading}
            onSubmitChat={(prompt) => void handleSendChat(prompt, true)}
            onOpenChat={() => setActiveTab("chat")}
            onQuickLog={() => {
              setEditingEntry(null);
              setLogModalOpen(true);
            }}
            onOpenTimer={() => setActiveTab("timer")}
            onOpenProjects={() => setActiveTab("projects")}
            onOpenImport={openImport}
            onOpenSettings={() => setActiveTab("settings")}
          />
        ) : (
          <Suspense fallback={<PageFallback />}>
            {activeTab === "chat" && (
              <ChatPage
                sessions={chatSessions}
                activeChatId={activeChatId}
                messages={activeMessages}
                loading={isChatLoading}
                error={chatError}
                onSendPrompt={(prompt) => void handleSendChat(prompt, false)}
                onNewChat={handleNewChat}
                onSelectChat={handleSelectChat}
                onRenameChat={handleRenameChat}
                onDeleteChat={handleDeleteChat}
                onOpenImport={openImport}
                onOpenSettings={() => setActiveTab("settings")}
              />
            )}
            {activeTab === "projects" && (
              <ProjectsPage
                searchQuery={searchQuery}
                onOpenExternal={(url) => void openExternalUrl(url)}
              />
            )}
            {activeTab === "tasks" && (
              <TasksPage
                searchQuery={searchQuery}
                onAddLog={() => {
                  setEditingEntry(null);
                  setLogModalOpen(true);
                }}
                onEditLog={(entry) => {
                  setEditingEntry(entry);
                  setLogModalOpen(true);
                }}
                onOpenImport={() => openImport()}
              />
            )}
            {activeTab === "todos" && <TodosPage searchQuery={searchQuery} />}
            {activeTab === "notes" && <NotesPage searchQuery={searchQuery} />}
            {activeTab === "payouts" && <PayoutsPage onOpenImport={() => openImport()} />}
            {activeTab === "expenses" && <ExpensesPage searchQuery={searchQuery} />}
            {activeTab === "timer" && <TimerPage />}
            {activeTab === "analytics" && <AnalyticsPage />}
            {activeTab === "settings" && (
              <SettingsPage
                onOpenImport={openImport}
                onOpenLegal={onOpenLegal}
                focusSection={settingsFocusSection}
                onFocusSectionHandled={() => setSettingsFocusSection(null)}
              />
            )}
          </Suspense>
        )}
      </AppShell>

      <QuickLogModal
        open={logModalOpen}
        onClose={() => {
          setLogModalOpen(false);
          setEditingEntry(null);
        }}
        editingEntry={editingEntry}
      />

      <AiImportModal
        open={importModalOpen}
        initialFile={importInitialFile}
        onClose={() => {
          setImportModalOpen(false);
          setImportInitialFile(null);
        }}
        onOpenSettings={() => setActiveTab("settings")}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveTab}
        onQuickLog={() => {
          setEditingEntry(null);
          setLogModalOpen(true);
        }}
        onOpenImport={() => openImport()}
      />
    </>
  );
}

function AppGate() {
  const {
    bootstrapping,
    currentUser,
    isLocked,
    pendingRecoveryCode,
    dismissRecoveryCode,
    signOut,
  } = useAuth();
  const isNative = isTauri();
  const [pathname, setPathname] = useState<string>(() =>
    typeof window === "undefined" ? "/" : normalizePathname(window.location.pathname)
  );
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>(() =>
    typeof window !== "undefined" && normalizePathname(window.location.pathname) === "/signup"
      ? "signup"
      : "signin"
  );
  const hadOAuthCodeRef = useRef<boolean>(
    typeof window !== "undefined" && new URLSearchParams(window.location.search).has("oauth_code")
  );
  const prevUserRef = useRef<boolean>(Boolean(currentUser));
  const pendingForgotRef = useRef<boolean>(false);

  const navigate = useCallback((to: string, replace = false) => {
    const nextPath = normalizePathname(to);
    setPathname(nextPath);
    if (typeof window !== "undefined" && normalizePathname(window.location.pathname) !== nextPath) {
      if (replace) window.history.replaceState({}, "", nextPath);
      else window.history.pushState({}, "", nextPath);
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  const navigateLegal = useCallback(
    (doc: LegalDoc | null) => {
      if (doc) navigate(`/${doc}`);
      else navigate(currentUser ? "/dashboard" : "/", false);
    },
    [navigate, currentUser]
  );

  useEffect(() => {
    const onPopState = () => setPathname(normalizePathname(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    applyDocumentTheme(loadLastTheme());
  }, []);

  // Web route synchronization & auth guards
  useEffect(() => {
    if (bootstrapping) return;

    const wasAuthed = prevUserRef.current;
    const isAuthed = Boolean(currentUser);
    prevUserRef.current = isAuthed;

    if (isAuthed && authInitialMode !== "signin") {
      setAuthInitialMode("signin");
    }

    if (isNative) return;

    const isLegal = pathname === "/privacy" || pathname === "/terms";
    if (isLegal) return;

    // Google OAuth callback landed on /?oauth_code=... -> redirect to /dashboard once signed in
    if (hadOAuthCodeRef.current && isAuthed) {
      hadOAuthCodeRef.current = false;
      navigate("/dashboard", true);
      return;
    }

    // Signed out while authenticated (logout or lock-screen forgot password)
    if (wasAuthed && !isAuthed) {
      if (pendingForgotRef.current) {
        pendingForgotRef.current = false;
        setAuthInitialMode("recovery");
        navigate("/login", true);
      } else {
        navigate("/", true);
      }
      return;
    }

    // Authenticated user on /login or /signup -> /dashboard
    if (isAuthed && (pathname === "/login" || pathname === "/signup")) {
      navigate("/dashboard", true);
      return;
    }

    // Unauthenticated user attempting /dashboard -> /login
    if (!isAuthed && pathname.startsWith("/dashboard")) {
      setAuthInitialMode("signin");
      navigate("/login", true);
      return;
    }

    // Unknown paths
    const isKnown =
      pathname === "/" ||
      pathname === "/login" ||
      pathname === "/signup" ||
      pathname.startsWith("/dashboard");
    if (!isKnown) {
      navigate(isAuthed ? "/dashboard" : "/", true);
    }
  }, [bootstrapping, currentUser, pathname, isNative, authInitialMode, navigate]);

  const legalDoc = getLegalDocFromPath(pathname);

  // Public legal pages must render without authentication (for OAuth verification & users)
  if (legalDoc) {
    return (
      <Suspense fallback={<LoadingScreen theme={loadLastTheme()} />}>
        <LegalPage
          doc={legalDoc}
          onBack={() => navigateLegal(null)}
          onSwitchDoc={(doc) => navigateLegal(doc)}
        />
      </Suspense>
    );
  }

  // Web Landing Page at "/" (wait with splash only while completing Google OAuth callback)
  if (!isNative && pathname === "/" && !(hadOAuthCodeRef.current && bootstrapping)) {
    return (
      <Suspense fallback={<LoadingScreen theme={loadLastTheme()} />}>
        <LandingPage
          isAuthenticated={Boolean(currentUser)}
          onNavigateAuth={(mode) => {
            setAuthInitialMode(mode);
            navigate(mode === "signup" ? "/signup" : "/login");
          }}
          onOpenDashboard={() => navigate("/dashboard")}
          onOpenLegal={(doc) => navigateLegal(doc)}
        />
      </Suspense>
    );
  }

  if (bootstrapping) {
    return <LoadingScreen theme={loadLastTheme()} />;
  }

  if (!currentUser) {
    const routeMode: AuthMode =
      !isNative && pathname === "/signup" ? "signup" : authInitialMode;
    return (
      <AuthPage
        initialMode={routeMode}
        onOpenLegal={(doc) => navigateLegal(doc)}
        onBackToHome={!isNative ? () => navigate("/") : undefined}
      />
    );
  }

  if (pendingRecoveryCode) {
    return (
      <RecoveryCodeCard
        code={pendingRecoveryCode}
        email={currentUser.email}
        onContinue={dismissRecoveryCode}
      />
    );
  }

  if (isLocked) {
    return (
      <LockScreen
        onForgotPassword={() => {
          pendingForgotRef.current = true;
          setAuthInitialMode("recovery");
          void signOut(currentUser.email);
        }}
      />
    );
  }

  return (
    <AppProvider
      key={currentUser.id}
      accountId={currentUser.id}
      storageKey={getWorkspaceStorageKey(currentUser.id)}
      accountProfile={{ name: currentUser.name, email: currentUser.email }}
      cloudSyncEnabled={!currentUser.isLocalDevAdmin}
    >
      <RemotApp accountId={currentUser.id} onOpenLegal={(doc) => navigateLegal(doc)} />
    </AppProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <UpdaterProvider>
          <TopAlertBanner />
          <AppGate />
        </UpdaterProvider>
      </NotificationProvider>
    </AuthProvider>
  );
}
