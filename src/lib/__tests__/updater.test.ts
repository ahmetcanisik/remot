import { describe, expect, it } from "vitest";
import { isNewerVersion, isValidUpdateDownloadUrl, parseSemver } from "../updater";

describe("updater helpers", () => {
  it("parses semver strings with or without v prefix", () => {
    expect(parseSemver("1.2.1")).toEqual([1, 2, 1]);
    expect(parseSemver("v2.0.5")).toEqual([2, 0, 5]);
    expect(parseSemver("1.3")).toEqual([1, 3, 0]);
  });

  it("compares semantic versions accurately", () => {
    expect(isNewerVersion("1.2.1", "1.2.0")).toBe(true);
    expect(isNewerVersion("v1.3.0", "1.2.9")).toBe(true);
    expect(isNewerVersion("2.0.0", "1.9.9")).toBe(true);
    expect(isNewerVersion("1.2.0", "1.2.0")).toBe(false);
    expect(isNewerVersion("1.1.9", "1.2.0")).toBe(false);
  });

  it("validates HTTPS GitHub release download URLs only", () => {
    expect(
      isValidUpdateDownloadUrl(
        "https://github.com/ahmetcanisik/remot/releases/download/v1.2.1/remot.apk"
      )
    ).toBe(true);
    expect(
      isValidUpdateDownloadUrl("https://objects.githubusercontent.com/abc/remot.apk")
    ).toBe(true);
    expect(
      isValidUpdateDownloadUrl("https://release-assets.githubusercontent.com/abc/remot.apk")
    ).toBe(true);
    expect(isValidUpdateDownloadUrl("http://github.com/ahmetcanisik/remot/remot.apk")).toBe(false);
    expect(isValidUpdateDownloadUrl("https://evil.example.com/remot.apk")).toBe(false);
    expect(isValidUpdateDownloadUrl("not-a-url")).toBe(false);
  });
});
