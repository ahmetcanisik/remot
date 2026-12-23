import { useState } from "react";
import type { ChatMessage, NavTab, WorkEntry } from "./types";
import { AppProvider, useApp } from "./store/AppContext";
import { UpdaterProvider, useUpdater } from "./store/UpdaterContext";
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
import { QuickLogModal } from "./components/modals/QuickLogModal";
import { AiImportModal } from "./components/modals/AiImportModal";
import { SetupWizard } from "./components/setup/SetupWizard";

function RemotApp() {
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
        {activeTab === "settings" && <SettingsPage onOpenImport={openImport} />}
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

export default function App() {
  return (
    <AppProvider>
      <UpdaterProvider>
        <RemotApp />
      </UpdaterProvider>
    </AppProvider>
  );
}
