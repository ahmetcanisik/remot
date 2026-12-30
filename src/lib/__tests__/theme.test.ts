import { describe, expect, it } from "vitest";
import { isValidTheme, THEME_META, THEMES } from "../theme";

describe("theme helpers", () => {
  it("includes all four themes including nordic-dark", () => {
    expect(THEMES).toEqual(["obsidian", "nordic", "nordic-dark", "dark"]);
  });

  it("validates theme identifiers strictly", () => {
    expect(isValidTheme("obsidian")).toBe(true);
    expect(isValidTheme("nordic")).toBe(true);
    expect(isValidTheme("nordic-dark")).toBe(true);
    expect(isValidTheme("dark")).toBe(true);
    expect(isValidTheme("midnight")).toBe(false);
    expect(isValidTheme(null)).toBe(false);
    expect(isValidTheme(undefined)).toBe(false);
  });

  it("sets light/dark shell polarity accurately for Android system bars", () => {
    expect(THEME_META.nordic.isLightShell).toBe(true);
    expect(THEME_META.obsidian.isLightShell).toBe(false);
    expect(THEME_META["nordic-dark"].isLightShell).toBe(false);
    expect(THEME_META.dark.isLightShell).toBe(false);
    expect(THEME_META["nordic-dark"].isDark).toBe(true);
    expect(THEME_META["nordic-dark"].isNordicFamily).toBe(true);
    expect(THEME_META.nordic.isNordicFamily).toBe(true);
  });
});
