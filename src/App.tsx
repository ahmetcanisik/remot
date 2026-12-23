import { useEffect, useState } from "react";
import type { ChatMessage, NavTab, WorkEntry } from "./types";
import { AppProvider, useApp } from "./store/AppContext";
import { AuthProvider, useAuth } from "./store/AuthContext";
import { UpdaterProvider, useUpdater } from "./store/UpdaterContext";
import { getWorkspaceStorageKey, loadLastTheme } from "./lib/auth";
import { openExternalUrl } from "./lib/updater";
import { isAiConfigured, sendAiChat } from "./lib/ai";
import { AppShell } from "./components/layout/AppShell";
import { OverviewPage } from "./pages/OverviewPage";
import { ChatPage } from "./pages/ChatPage";
import { PlatformsPage } from "./pages/PlatformsPage";
import { TasksPage } from "./pages/TasksPage";
import { PayoutsPage } from "./pages/PayoutsPage";
import { TimerPage } from "./pages/TimerPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AuthPage, type AuthMode } from "./pages/AuthPage";
import { LegalPage, type LegalDoc } from "./pages/LegalPage";
import { LockScreen } from "./pages/LockScreen";
import { RecoveryCodeCard } from "./components/auth/RecoveryCodeCard";
import { QuickLogModal } from "./components/modals/QuickLogModal";
import { AiImportModal } from "./components/modals/AiImportModal";
import { SetupWizard } from "./components/setup/SetupWizard";

function getLegalDocFromPath(): LegalDoc | null {
  if (typeof window === "undefined") return null;
  const path = window.location.pathname.replace(/\/+$/, "");
  if (path === "/privacy") return "privacy";
  if (path === "/terms") return "terms";
  return null;
}

function RemotApp({ onOpenLegal }: { onOpenLegal: (doc: LegalDoc) => void }) {
  const { state } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WorkEntry | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importInitialFile, setImportInitialFile] = useState<File | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const updater = useUpdater();

  if (!state.setupCompleted) {
    return <SetupWizard />;
  }

  const openImport = (file?: File) => {
    setImportInitialFile(file ?? null);
    setImportModalOpen(true);
  };

  const handleSendChat = async (promptText: string, navigateToChat = false) => {
    const clean = promptText.trim();
    if (!clean) return;
    if (navigateToChat) {
      setActiveTab("chat");
    }
    if (chatLoading) return;

    if (!isAiConfigured(state.settings.ai)) {
      setChatError("Configure your AI provider and model in Settings first.");
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now().toString(36)}`,
      role: "user",
      content: clean,
      createdAt: new Date().toISOString(),
    };
    const prevMessages = chatMessages;
    const nextMessages = [...prevMessages, userMsg];
    setChatMessages(nextMessages);
    setChatLoading(true);
    setChatError(null);

    try {
      const reply = await sendAiChat(state.settings.ai, prevMessages, clean, state);
      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now().toString(36)}`,
        role: "assistant",
        content: reply,
        createdAt: new Date().toISOString(),
      };
      setChatMessages([...nextMessages, assistantMsg]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        update={{
          availableVersion:
            updater.platform !== "web" &&
            (updater.status === "available" || updater.status === "downloading")
              ? updater.updateInfo?.version
              : null,
          progress: updater.progress,
          status: updater.status,
          onInstall: () => void updater.installNow(),
          onCheck: () => void updater.checkNow(false),
        }}
      >
        {activeTab === "overview" && (
          <OverviewPage
            chatMessageCount={chatMessages.length}
            chatLoading={chatLoading}
            onSubmitChat={(prompt) => void handleSendChat(prompt, true)}
            onOpenChat={() => setActiveTab("chat")}
            onQuickLog={() => {
              setEditingEntry(null);
              setLogModalOpen(true);
            }}
            onOpenTimer={() => setActiveTab("timer")}
            onOpenPlatforms={() => setActiveTab("platforms")}
            onOpenImport={openImport}
            onOpenSettings={() => setActiveTab("settings")}
          />
        )}
        {activeTab === "chat" && (
          <ChatPage
            messages={chatMessages}
            loading={chatLoading}
            error={chatError}
            onSendPrompt={(prompt) => void handleSendChat(prompt, false)}
            onClear={() => {
              setChatMessages([]);
              setChatError(null);
            }}
            onOpenImport={openImport}
            onOpenSettings={() => setActiveTab("settings")}
          />
        )}
        {activeTab === "platforms" && (
          <PlatformsPage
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
        {activeTab === "payouts" && <PayoutsPage onOpenImport={() => openImport()} />}
        {activeTab === "timer" && <TimerPage />}
        {activeTab === "analytics" && <AnalyticsPage />}
        {activeTab === "settings" && (
          <SettingsPage onOpenImport={openImport} onOpenLegal={onOpenLegal} />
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
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>("signin");
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(() => getLegalDocFromPath());

  const navigateLegal = (doc: LegalDoc | null) => {
    setLegalDoc(doc);
    const nextPath = doc ? `/${doc}` : "/";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
  };

  useEffect(() => {
    const onPopState = () => setLegalDoc(getLegalDocFromPath());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const theme = loadLastTheme();
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", theme === "nordic" ? "#F6F8FA" : "#18181B");
    }
  }, []);

  useEffect(() => {
    if (currentUser && authInitialMode !== "signin") {
      setAuthInitialMode("signin");
    }
  }, [currentUser, authInitialMode]);

  // Public legal pages must render without authentication (for OAuth verification & users)
  if (legalDoc) {
    return (
      <LegalPage
        doc={legalDoc}
        onBack={() => navigateLegal(null)}
        onSwitchDoc={(doc) => navigateLegal(doc)}
      />
    );
  }

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-[var(--t-canvas)] flex items-center justify-center">
        <div className="h-6 w-6 rounded-full border-2 border-[var(--t-border)] border-t-[var(--t-primary)] animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return <AuthPage initialMode={authInitialMode} onOpenLegal={(doc) => navigateLegal(doc)} />;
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
      <RemotApp onOpenLegal={(doc) => navigateLegal(doc)} />
    </AppProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <UpdaterProvider>
        <AppGate />
      </UpdaterProvider>
    </AuthProvider>
  );
}
