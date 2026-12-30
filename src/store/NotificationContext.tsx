import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  getSystemNotificationPermission,
  requestSystemNotificationPermission,
  sendSystemNotification,
  type SystemNotificationPermission,
} from "../lib/notifications";

export type NotificationTone = "info" | "success" | "warning" | "update";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  tone: NotificationTone;
  createdAt: string;
  read: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

export interface NotifyOptions {
  title: string;
  body: string;
  tone?: NotificationTone;
  system?: boolean;
  persistent?: boolean;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
  dedupeKey?: string;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  activeToasts: AppNotification[];
  unreadCount: number;
  systemEnabled: boolean;
  permission: SystemNotificationPermission;
  notify: (opts: NotifyOptions) => void;
  dismissToast: (id: string) => void;
  markAllRead: () => void;
  clearNotifications: () => void;
  setSystemEnabled: (enabled: boolean) => void;
  enableSystemNotifications: () => Promise<SystemNotificationPermission>;
}

const SYS_NOTIF_KEY = "remot_sys_notifications";
const MAX_NOTIFICATIONS = 30;
const MAX_TOASTS = 3;
const DEDUPE_WINDOW_MS = 10_000;

const NotificationContext = createContext<NotificationContextValue | null>(null);

function loadSystemEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SYS_NOTIF_KEY);
    if (raw === "0") return false;
    return true;
  } catch {
    return true;
  }
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activeToasts, setActiveToasts] = useState<AppNotification[]>([]);
  const [systemEnabled, setSystemEnabledState] = useState<boolean>(loadSystemEnabled);
  const [permission, setPermission] = useState<SystemNotificationPermission>("default");

  const systemEnabledRef = useRef(systemEnabled);
  systemEnabledRef.current = systemEnabled;

  const dedupeMapRef = useRef<Map<string, number>>(new Map());
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    void getSystemNotificationPermission().then(setPermission);
  }, []);

  useEffect(() => {
    return () => {
      for (const timerId of toastTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      toastTimersRef.current.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (opts: NotifyOptions) => {
      const now = Date.now();
      if (opts.dedupeKey) {
        const last = dedupeMapRef.current.get(opts.dedupeKey);
        if (last && now - last < DEDUPE_WINDOW_MS) return;
        dedupeMapRef.current.set(opts.dedupeKey, now);
      }

      const item: AppNotification = {
        id: `notif-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title: opts.title,
        body: opts.body,
        tone: opts.tone ?? "info",
        createdAt: new Date(now).toISOString(),
        read: false,
        actionLabel: opts.actionLabel,
        onAction: opts.onAction,
      };

      setNotifications((prev) => [item, ...prev].slice(0, MAX_NOTIFICATIONS));

      // Show sleek top alert banner while user is in the app
      setActiveToasts((prev) => [item, ...prev].slice(0, MAX_TOASTS));

      if (!opts.persistent) {
        const duration = opts.durationMs ?? 5000;
        const timerId = window.setTimeout(() => {
          dismissToast(item.id);
        }, duration);
        toastTimersRef.current.set(item.id, timerId);
      }

      // Send native system notification when enabled
      if (opts.system !== false && systemEnabledRef.current) {
        void sendSystemNotification(item.title, item.body);
      }
    },
    [dismissToast]
  );

  // Listen for decoupled notification events (e.g., from AppContext)
  useEffect(() => {
    const handler = (evt: Event) => {
      const custom = evt as CustomEvent<NotifyOptions>;
      if (!custom.detail?.title) return;
      notify(custom.detail);
    };
    window.addEventListener("remot:notify", handler);
    return () => window.removeEventListener("remot:notify", handler);
  }, [notify]);

  const markAllRead = useCallback(() => {
    setNotifications((prev) =>
      prev.some((n) => !n.read) ? prev.map((n) => ({ ...n, read: true })) : prev
    );
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const setSystemEnabled = useCallback((enabled: boolean) => {
    setSystemEnabledState(enabled);
    try {
      localStorage.setItem(SYS_NOTIF_KEY, enabled ? "1" : "0");
    } catch {
      // ignore
    }
  }, []);

  const enableSystemNotifications = useCallback(async () => {
    const perm = await requestSystemNotificationPermission();
    setPermission(perm);
    if (perm === "granted") {
      setSystemEnabled(true);
      notify({
        title: "Notifications Enabled",
        body: "System alerts and in-app top banners are now active.",
        tone: "success",
        dedupeKey: "notif-enabled",
      });
    } else if (perm === "denied") {
      notify({
        title: "Permission Blocked",
        body: "Allow notifications in your device or browser settings to receive system alerts.",
        tone: "warning",
        system: false,
        dedupeKey: "notif-denied",
      });
    }
    return perm;
  }, [notify, setSystemEnabled]);

  const unreadCount = notifications.reduce((acc, n) => acc + (n.read ? 0 : 1), 0);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        activeToasts,
        unreadCount,
        systemEnabled,
        permission,
        notify,
        dismissToast,
        markAllRead,
        clearNotifications,
        setSystemEnabled,
        enableSystemNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationProvider");
  return ctx;
}

export function dispatchAppNotification(opts: NotifyOptions): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<NotifyOptions>("remot:notify", { detail: opts }));
}
