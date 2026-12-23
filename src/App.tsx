import { useState } from "react";
import type { NavTab, WorkEntry } from "./types";
import { AppProvider } from "./store/AppContext";
import { UpdaterProvider, useUpdater } from "./store/UpdaterContext";
import { openExternalUrl } from "./lib/updater";
import { AppShell } from "./components/layout/AppShell";
import { OverviewPage } from "./pages/OverviewPage";
import { PlatformsPage } from "./pages/PlatformsPage";
import { TasksPage } from "./pages/TasksPage";
import { PayoutsPage } from "./pages/PayoutsPage";
import { TimerPage } from "./pages/TimerPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { QuickLogModal } from "./components/modals/QuickLogModal";

function RemotApp() {
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WorkEntry | null>(null);
  const updater = useUpdater();

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        update={{
          availableVersion:
            updater.status === "available" || updater.status === "downloading"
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
            onQuickLog={() => {
              setEditingEntry(null);
              setLogModalOpen(true);
            }}
            onOpenTimer={() => setActiveTab("timer")}
            onOpenPlatforms={() => setActiveTab("platforms")}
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
          />
        )}
        {activeTab === "payouts" && <PayoutsPage />}
        {activeTab === "timer" && <TimerPage />}
        {activeTab === "analytics" && <AnalyticsPage />}
        {activeTab === "settings" && <SettingsPage />}
      </AppShell>

      <QuickLogModal
        open={logModalOpen}
        onClose={() => {
          setLogModalOpen(false);
          setEditingEntry(null);
        }}
        editingEntry={editingEntry}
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
