import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  checkForAppUpdate,
  getRuntimePlatform,
  openExternalUrl,
  RELEASES_URL,
  type RuntimePlatform,
  type UpdateInfo,
} from "../lib/updater";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "ready"
  | "up_to_date"
  | "error";

interface UpdaterContextValue {
  platform: RuntimePlatform;
  currentVersion: string;
  status: UpdateStatus;
  updateInfo: UpdateInfo | null;
  progress: number;
  error: string | null;
  checkNow: (silent?: boolean) => Promise<void>;
  installNow: () => Promise<void>;
}

const UpdaterContext = createContext<UpdaterContextValue | null>(null);

export function UpdaterProvider({ children }: { children: React.ReactNode }) {
  const platform = getRuntimePlatform();
  const currentVersion = __APP_VERSION__;
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const checkNow = useCallback(
    async (silent = false) => {
      if (platform === "web") return;
      if (!silent) {
        setStatus("checking");
        setError(null);
      }
      try {
        const res = await checkForAppUpdate(currentVersion);
        if (res.available && res.update) {
          setUpdateInfo(res.update);
          setStatus("available");
        } else if (!silent) {
          setUpdateInfo(null);
          setStatus("up_to_date");
        }
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Update check failed.");
          setStatus("error");
        }
      }
    },
    [currentVersion, platform]
  );

  const installNow = useCallback(async () => {
    if (!updateInfo) return;
    setError(null);

    if (platform === "desktop" && updateInfo.desktopInstall) {
      setStatus("downloading");
      setProgress(0);
      try {
        await updateInfo.desktopInstall((pct) => setProgress(pct));
        setStatus("ready");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Install failed.");
        setStatus("error");
      }
      return;
    }

    const target = updateInfo.apkUrl ?? updateInfo.releaseUrl ?? RELEASES_URL;
    await openExternalUrl(target);
  }, [platform, updateInfo]);

  useEffect(() => {
    if (platform === "web") return;
    const id = window.setTimeout(() => {
      void checkNow(true);
    }, 1500);
    return () => window.clearTimeout(id);
  }, [checkNow, platform]);

  return (
    <UpdaterContext.Provider
      value={{
        platform,
        currentVersion,
        status,
        updateInfo,
        progress,
        error,
        checkNow,
        installNow,
      }}
    >
      {children}
    </UpdaterContext.Provider>
  );
}

export function useUpdater() {
  const ctx = useContext(UpdaterContext);
  if (!ctx) throw new Error("useUpdater must be used inside UpdaterProvider");
  return ctx;
}
