import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  checkForAppUpdate,
  getRuntimePlatform,
  isValidUpdateDownloadUrl,
  openExternalUrl,
  relaunchApp,
  RELEASES_URL,
  type RuntimePlatform,
  type UpdateInfo,
} from "../lib/updater";
import {
  hasAndroidBridge,
  onAndroidUpdateEvent,
  startAndroidApkUpdate,
  triggerAndroidApkInstall,
} from "../lib/androidBridge";
import { useNotifications } from "./NotificationContext";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "permission_required"
  | "ready"
  | "up_to_date"
  | "error";

interface UpdaterContextValue {
  platform: RuntimePlatform;
  currentVersion: string;
  status: UpdateStatus;
  updateInfo: UpdateInfo | null;
  readyVersion: string | null;
  statusMessage: string | null;
  progress: number;
  error: string | null;
  checkNow: (silent?: boolean) => Promise<void>;
  installNow: () => Promise<void>;
  restartNow: () => Promise<void>;
}

const UpdaterContext = createContext<UpdaterContextValue | null>(null);

export function UpdaterProvider({ children }: { children: React.ReactNode }) {
  const platform = getRuntimePlatform();
  const currentVersion = __APP_VERSION__;
  const { notify } = useNotifications();

  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [readyVersion, setReadyVersion] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const announcedVersionRef = useRef<string | null>(null);
  const didAutoCheckRef = useRef(false);
  const updateInfoRef = useRef<UpdateInfo | null>(null);
  updateInfoRef.current = updateInfo;
  const statusRef = useRef<UpdateStatus>(status);
  statusRef.current = status;
  const installNowRef = useRef<() => Promise<void>>(async () => {});

  const restartNow = useCallback(async () => {
    if (platform === "desktop") {
      try {
        await relaunchApp();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not restart app automatically.";
        setError(msg);
        notify({
          title: "Restart Required",
          body: "Close and reopen remot to switch to the installed version.",
          tone: "warning",
          dedupeKey: "updater-restart-manual",
        });
      }
      return;
    }

    if (platform === "android" && hasAndroidBridge()) {
      triggerAndroidApkInstall();
      return;
    }

    const fallback = updateInfoRef.current?.apkUrl ?? updateInfoRef.current?.releaseUrl ?? RELEASES_URL;
    await openExternalUrl(fallback);
  }, [platform, notify]);

  const installNow = useCallback(async () => {
    if (status === "ready" || status === "permission_required") {
      await restartNow();
      return;
    }
    const info = updateInfoRef.current;
    if (!info) return;

    setError(null);
    setStatusMessage(null);

    if (platform === "desktop" && info.desktopInstall) {
      setStatus("downloading");
      setProgress(0);
      setStatusMessage("Downloading and installing update...");
      try {
        await info.desktopInstall((pct) => setProgress(pct));
        setProgress(100);
        setReadyVersion(info.version);
        setStatus("ready");
        setStatusMessage(`v${info.version} installed. Restart remot to apply.`);
        notify({
          title: "Update Installed",
          body: `remot v${info.version} is ready. Restart the app to switch to the new version.`,
          tone: "success",
          persistent: true,
          actionLabel: "Restart Now",
          onAction: () => void restartNow(),
          dedupeKey: `update-ready-${info.version}`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Update installation failed.";
        setError(msg);
        setStatus("error");
        notify({
          title: "Update Failed",
          body: msg,
          tone: "warning",
          dedupeKey: `update-err-${info.version}`,
        });
      }
      return;
    }

    if (platform === "android" && info.apkUrl && isValidUpdateDownloadUrl(info.apkUrl)) {
      if (hasAndroidBridge()) {
        setStatus("downloading");
        setProgress(0);
        setStatusMessage("Starting in-app download...");
        const started = startAndroidApkUpdate(info.apkUrl, info.version);
        if (started) return;
      }
    }

    const target = info.apkUrl ?? info.releaseUrl ?? RELEASES_URL;
    await openExternalUrl(target);
  }, [platform, status, restartNow, notify]);

  installNowRef.current = installNow;

  const checkNow = useCallback(
    async (silent = false) => {
      if (platform === "web") return;
      if (statusRef.current === "downloading" || statusRef.current === "ready") return;
      if (!silent) {
        setStatus("checking");
        setError(null);
        setStatusMessage(null);
      }
      try {
        const res = await checkForAppUpdate(currentVersion, { throwOnError: !silent });
        if (res.available && res.update) {
          setUpdateInfo(res.update);
          setStatus("available");
          if (announcedVersionRef.current !== res.update.version) {
            announcedVersionRef.current = res.update.version;
            notify({
              title: "Update Available",
              body: `remot v${res.update.version} is ready to download and install.`,
              tone: "update",
              durationMs: 7000,
              actionLabel: "Download & Install",
              onAction: () => void installNowRef.current(),
              dedupeKey: `update-avail-${res.update.version}`,
            });
          }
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
    [currentVersion, platform, notify]
  );

  // Subscribe to native Android APK download/install progress events
  useEffect(() => {
    if (platform !== "android") return;
    return onAndroidUpdateEvent((evt) => {
      setProgress(Math.max(0, Math.min(100, evt.progress ?? 0)));
      if (evt.message) setStatusMessage(evt.message);

      if (evt.phase === "downloading") {
        setStatus("downloading");
        setError(null);
      } else if (evt.phase === "permission_required") {
        setStatus("permission_required");
        setError(null);
        notify({
          title: "Install Permission Needed",
          body: evt.message ?? "Allow 'Install unknown apps' for remot, then tap Install Update.",
          tone: "warning",
          persistent: true,
          actionLabel: "Install Update",
          onAction: () => void restartNow(),
          dedupeKey: "android-install-perm",
        });
      } else if (evt.phase === "ready") {
        const ver = updateInfoRef.current?.version ?? null;
        setReadyVersion(ver);
        setStatus("ready");
        setError(null);
        notify({
          title: "Update Downloaded",
          body: evt.message ?? "Confirm installation to switch to the new version.",
          tone: "success",
          persistent: true,
          actionLabel: "Install Update",
          onAction: () => void restartNow(),
          dedupeKey: `android-update-ready-${ver ?? "latest"}`,
        });
      } else if (evt.phase === "error") {
        const msg = evt.message ?? "Update download failed.";
        setError(msg);
        setStatus("error");
        notify({
          title: "Update Failed",
          body: msg,
          tone: "warning",
          dedupeKey: "android-update-error",
        });
      }
    });
  }, [platform, notify, restartNow]);

  useEffect(() => {
    if (platform === "web" || didAutoCheckRef.current) return;
    didAutoCheckRef.current = true;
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
        readyVersion,
        statusMessage,
        progress,
        error,
        checkNow,
        installNow,
        restartNow,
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
