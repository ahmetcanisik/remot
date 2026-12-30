import type { AppTheme } from "../types";
import { syncAndroidSystemBars } from "./androidBridge";

export const THEMES: readonly AppTheme[] = ["obsidian", "nordic", "nordic-dark", "dark"];

export interface ThemeMeta {
  label: string;
  subtitle: string;
  themeColor: string;
  shellColor: string;
  isLightShell: boolean;
  isDark: boolean;
  isNordicFamily: boolean;
}

export const THEME_META: Record<AppTheme, ThemeMeta> = {
  obsidian: {
    label: "Obsidian Lime",
    subtitle: "Dark shell · Acid lime",
    themeColor: "#18181B",
    shellColor: "#18181B",
    isLightShell: false,
    isDark: false,
    isNordicFamily: false,
  },
  nordic: {
    label: "Nordic Calm",
    subtitle: "Light shell · Crisp blue",
    themeColor: "#FFFFFF",
    shellColor: "#FFFFFF",
    isLightShell: true,
    isDark: false,
    isNordicFamily: true,
  },
  "nordic-dark": {
    label: "Nordic Dark",
    subtitle: "Deep slate · Crisp blue",
    themeColor: "#0E141B",
    shellColor: "#0E141B",
    isLightShell: false,
    isDark: true,
    isNordicFamily: true,
  },
  dark: {
    label: "Dark Mode",
    subtitle: "Full dark · Lime accent",
    themeColor: "#0E0E11",
    shellColor: "#0E0E11",
    isLightShell: false,
    isDark: true,
    isNordicFamily: false,
  },
};

export function isValidTheme(value: unknown): value is AppTheme {
  return (
    value === "obsidian" ||
    value === "nordic" ||
    value === "nordic-dark" ||
    value === "dark"
  );
}

export function applyDocumentTheme(theme: AppTheme): void {
  const safeTheme: AppTheme = isValidTheme(theme) ? theme : "obsidian";
  const meta = THEME_META[safeTheme];

  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = safeTheme;
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", meta.themeColor);
    }
  }

  syncAndroidSystemBars(meta.isLightShell, meta.shellColor);
}
