import { getRuntimePlatform } from "./updater";
import {
  hasAndroidBridge,
  requestAndroidNotificationPermission,
  sendAndroidNotification,
} from "./androidBridge";

export type SystemNotificationPermission = "granted" | "denied" | "default" | "unsupported";

export async function getSystemNotificationPermission(): Promise<SystemNotificationPermission> {
  const platform = getRuntimePlatform();

  if (platform === "desktop") {
    try {
      const { isPermissionGranted } = await import("@tauri-apps/plugin-notification");
      return (await isPermissionGranted()) ? "granted" : "default";
    } catch {
      return "unsupported";
    }
  }

  if (platform === "android") {
    return hasAndroidBridge() ? "default" : "unsupported";
  }

  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestSystemNotificationPermission(): Promise<SystemNotificationPermission> {
  const platform = getRuntimePlatform();

  if (platform === "desktop") {
    try {
      const { isPermissionGranted, requestPermission } = await import(
        "@tauri-apps/plugin-notification"
      );
      if (await isPermissionGranted()) return "granted";
      return await requestPermission();
    } catch {
      return "unsupported";
    }
  }

  if (platform === "android") {
    if (!hasAndroidBridge()) return "unsupported";
    requestAndroidNotificationPermission();
    return "granted";
  }

  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

export async function sendSystemNotification(title: string, body: string): Promise<boolean> {
  const platform = getRuntimePlatform();

  if (platform === "desktop") {
    try {
      const { isPermissionGranted, requestPermission, sendNotification } = await import(
        "@tauri-apps/plugin-notification"
      );
      let granted = await isPermissionGranted();
      if (!granted) {
        granted = (await requestPermission()) === "granted";
      }
      if (!granted) return false;
      sendNotification({ title, body });
      return true;
    } catch {
      return false;
    }
  }

  if (platform === "android") {
    return sendAndroidNotification(title, body);
  }

  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission !== "granted") {
    return false;
  }
  try {
    new Notification(title, { body, icon: "/icon-192.png" });
    return true;
  } catch {
    return false;
  }
}
