import { AlertTriangle, Bell, CheckCircle2, Download, X } from "lucide-react";
import { useNotifications, type NotificationTone } from "../../store/NotificationContext";

const TONE_STYLES: Record<
  NotificationTone,
  { icon: React.ReactNode; badgeClass: string }
> = {
  info: {
    icon: <Bell className="h-4 w-4" />,
    badgeClass: "bg-[var(--t-info-bg)] text-[var(--t-info)]",
  },
  success: {
    icon: <CheckCircle2 className="h-4 w-4" />,
    badgeClass: "bg-[var(--t-success-bg)] text-[var(--t-success)]",
  },
  warning: {
    icon: <AlertTriangle className="h-4 w-4" />,
    badgeClass: "bg-[var(--t-warning-bg)] text-[var(--t-warning)]",
  },
  update: {
    icon: <Download className="h-4 w-4" />,
    badgeClass: "bg-[var(--t-accent-soft)] text-[var(--t-accent-soft-ink)]",
  },
};

export function TopAlertBanner() {
  const { activeToasts, dismissToast } = useNotifications();

  if (activeToasts.length === 0) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[70] pointer-events-none flex flex-col items-center gap-2 px-4 pt-safe-header"
      aria-live="polite"
      aria-atomic="false"
    >
      {activeToasts.map((toast) => {
        const style = TONE_STYLES[toast.tone];
        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto w-full max-w-md rounded-2xl bg-[var(--t-surface)] border border-[var(--t-border)] shadow-2xl px-4 py-3 flex items-start gap-3 animate-toast-down"
          >
            <div
              className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${style.badgeClass}`}
            >
              {style.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-bold text-[var(--t-ink)] leading-snug">
                {toast.title}
              </div>
              <div className="text-[11.5px] font-medium text-[var(--t-muted)] mt-0.5 leading-snug break-words">
                {toast.body}
              </div>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    dismissToast(toast.id);
                  }}
                  className="mt-2 inline-flex items-center rounded-full bg-[var(--t-primary)] hover:bg-[var(--t-primary-hover)] px-3 py-1 text-[11px] font-bold text-[var(--t-primary-ink)] cursor-pointer"
                >
                  {toast.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss alert"
              className="h-6 w-6 rounded-full hover:bg-[var(--t-surface-hover)] flex items-center justify-center text-[var(--t-muted)] hover:text-[var(--t-ink)] shrink-0 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
