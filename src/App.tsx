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
import { LockScreen } from "./pages/LockScreen";
import { RecoveryCodeCard } from "./components/auth/RecoveryCodeCard";
import { QuickLogModal } from "./components/modals/QuickLogModal";
import { AiImportModal } from "./components/modals/AiImportModal";
import { CreateAccountModal } from "./components/modals/CreateAccountModal";
import { SetupWizard } from "./components/setup/SetupWizard";

function RemotApp() {
  const { state } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WorkEntry | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importInitialFile, setImportInitialFile] = useState<File | null>(null);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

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
        onOpenUpgradeModal={() => setUpgradeModalOpen(true)}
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
          <SettingsPage
            onOpenImport={openImport}
            onOpenUpgradeModal={() => setUpgradeModalOpen(true)}
          />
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

      <CreateAccountModal
        open={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
      />
    </>
  );
}

function AppGate() {
  const { session, currentUser, isLocked, pendingRecoveryCode, dismissRecoveryCode, signOut } =
    useAuth();
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>("signin");

  useEffect(() => {
    const theme = loadLastTheme();
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", theme === "nordic" ? "#F6F8FA" : "#18181B");
    }
  }, []);

  useEffect(() => {
    if (session && authInitialMode !== "signin") {
      setAuthInitialMode("signin");
    }
  }, [session, authInitialMode]);

  if (!session) {
    return <AuthPage initialMode={authInitialMode} />;
  }

  if (pendingRecoveryCode && currentUser) {
    return (
      <RecoveryCodeCard
        code={pendingRecoveryCode}
        email={currentUser.email}
        onContinue={dismissRecoveryCode}
      />
    );
  }

  if (isLocked && currentUser) {
    return (
      <LockScreen
        onForgotPassword={() => {
          setAuthInitialMode("recovery");
          signOut(currentUser.email);
        }}
      />
    );
  }

  const workspaceKey = currentUser ? currentUser.id : "guest";
  const storageKey = getWorkspaceStorageKey(currentUser?.id ?? null);

  return (
    <AppProvider
      key={workspaceKey}
      storageKey={storageKey}
      accountProfile={
        currentUser ? { name: currentUser.name, email: currentUser.email } : null
      }
    >
      <RemotApp />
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
