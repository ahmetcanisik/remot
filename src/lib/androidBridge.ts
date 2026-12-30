export type AndroidUpdatePhase = "downloading" | "permission_required" | "ready" | "error";

export interface AndroidUpdateEvent {
  phase: AndroidUpdatePhase;
  progress: number;
  message?: string;
}

interface RemotAndroidBridge {
  setSystemBarAppearance?: (isLightShell: boolean, shellColorHex: string) => void;
  showNotification?: (title: string, body: string) => void;
  requestNotificationPermission?: () => void;
  downloadAndInstallApk?: (apkUrl: string, version: string) => void;
  installDownloadedApk?: () => void;
}

declare global {
  interface Window {
    RemotAndroid?: RemotAndroidBridge;
    __remotAndroidUpdateEvent?: (event: AndroidUpdateEvent) => void;
  }
}

export function getAndroidBridge(): RemotAndroidBridge | null {
  if (typeof window === "undefined") return null;
  return window.RemotAndroid ?? null;
}

export function hasAndroidBridge(): boolean {
  return getAndroidBridge() !== null;
}

export function syncAndroidSystemBars(isLightShell: boolean, shellColorHex: string): void {
  try {
    getAndroidBridge()?.setSystemBarAppearance?.(isLightShell, shellColorHex);
  } catch {
    // ignore bridge errors outside Android WebView
  }
}

export function requestAndroidNotificationPermission(): void {
  try {
    getAndroidBridge()?.requestNotificationPermission?.();
  } catch {
    // ignore
  }
}

export function sendAndroidNotification(title: string, body: string): boolean {
  try {
    const bridge = getAndroidBridge();
    if (!bridge?.showNotification) return false;
    bridge.showNotification(title, body);
    return true;
  } catch {
    return false;
  }
}

export function startAndroidApkUpdate(apkUrl: string, version: string): boolean {
  try {
    const bridge = getAndroidBridge();
    if (!bridge?.downloadAndInstallApk) return false;
    bridge.downloadAndInstallApk(apkUrl, version);
    return true;
  } catch {
    return false;
  }
}

export function triggerAndroidApkInstall(): boolean {
  try {
    const bridge = getAndroidBridge();
    if (!bridge?.installDownloadedApk) return false;
    bridge.installDownloadedApk();
    return true;
  } catch {
    return false;
  }
}

export function onAndroidUpdateEvent(listener: (event: AndroidUpdateEvent) => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.__remotAndroidUpdateEvent = (event) => {
    if (!event || typeof event !== "object") return;
    listener(event);
  };
  return () => {
    if (window.__remotAndroidUpdateEvent) {
      delete window.__remotAndroidUpdateEvent;
    }
  };
}
