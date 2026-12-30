export type RuntimePlatform = "desktop" | "android" | "web";

export const REPO_SLUG = "ahmetcanisik/remot";
export const RELEASES_URL = `https://github.com/${REPO_SLUG}/releases`;
export const ANDROID_MANIFEST_URL = `https://github.com/${REPO_SLUG}/releases/latest/download/android-latest.json`;
export const GITHUB_LATEST_API = `https://api.github.com/repos/${REPO_SLUG}/releases/latest`;

export interface UpdateInfo {
  version: string;
  notes: string;
  pubDate?: string;
  apkUrl?: string;
  releaseUrl?: string;
  desktopInstall?: (onProgress?: (pct: number) => void) => Promise<void>;
}

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function getRuntimePlatform(): RuntimePlatform {
  if (!isTauri()) return "web";
  const ua = typeof navigator !== "undefined" ? navigator.userAgent.toLowerCase() : "";
  if (ua.includes("android")) return "android";
  return "desktop";
}

export function parseSemver(v: string): [number, number, number] {
  const clean = v.replace(/^v/i, "").trim();
  const parts = clean.split(".").map((n) => parseInt(n, 10));
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

export function isNewerVersion(remote: string, current: string): boolean {
  const [rMaj, rMin, rPat] = parseSemver(remote);
  const [cMaj, cMin, cPat] = parseSemver(current);
  if (rMaj !== cMaj) return rMaj > cMaj;
  if (rMin !== cMin) return rMin > cMin;
  return rPat > cPat;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  if (isTauri()) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return;
    } catch {
      // Fallback below
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

async function fetchLatestManifest(): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(ANDROID_MANIFEST_URL, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data?.version) {
        return {
          version: String(data.version).replace(/^v/i, ""),
          notes: String(data.notes ?? ""),
          pubDate: data.pub_date,
          apkUrl: data.apkUrl,
          releaseUrl: data.releaseUrl ?? RELEASES_URL,
        };
      }
    }
  } catch {
    // Try GitHub API fallback
  }

  try {
    const res = await fetch(GITHUB_LATEST_API, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const tag = String(data?.tag_name ?? "").replace(/^v/i, "");
    if (!tag) return null;
    const assets: Array<{ name: string; browser_download_url: string }> = data.assets ?? [];
    const apk = assets.find((a) => a.name.toLowerCase().endsWith(".apk"));
    return {
      version: tag,
      notes: String(data.body ?? ""),
      pubDate: data.published_at,
      apkUrl: apk?.browser_download_url,
      releaseUrl: data.html_url ?? RELEASES_URL,
    };
  } catch {
    return null;
  }
}

export function isValidUpdateDownloadUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    return (
      parsed.hostname === "github.com" ||
      parsed.hostname === "objects.githubusercontent.com" ||
      parsed.hostname === "release-assets.githubusercontent.com"
    );
  } catch {
    return false;
  }
}

export async function relaunchApp(): Promise<void> {
  const { relaunch } = await import("@tauri-apps/plugin-process");
  await relaunch();
}

export async function checkForAppUpdate(
  currentVersion: string,
  options?: { throwOnError?: boolean }
): Promise<{
  available: boolean;
  update: UpdateInfo | null;
}> {
  const platform = getRuntimePlatform();

  if (platform === "web") {
    return { available: false, update: null };
  }

  if (platform === "desktop") {
    try {
      const { check } = await import("@tauri-apps/plugin-updater");
      const result = await check();
      if (result && isNewerVersion(result.version, currentVersion)) {
        const info: UpdateInfo = {
          version: result.version.replace(/^v/i, ""),
          notes: result.body ?? "",
          pubDate: result.date,
          releaseUrl: RELEASES_URL,
          desktopInstall: async (onProgress) => {
            let downloaded = 0;
            let total = 0;
            await result.downloadAndInstall((event) => {
              if (event.event === "Started") {
                total = event.data.contentLength ?? 0;
                onProgress?.(0);
              } else if (event.event === "Progress") {
                downloaded += event.data.chunkLength;
                if (total > 0) {
                  onProgress?.(Math.min(99, (downloaded / total) * 100));
                }
              } else if (event.event === "Finished") {
                onProgress?.(100);
              }
            });
          },
        };
        return { available: true, update: info };
      }
      return { available: false, update: null };
    } catch (err) {
      if (options?.throwOnError) throw err;
      return { available: false, update: null };
    }
  }

  const manifest = await fetchLatestManifest();
  if (manifest && isNewerVersion(manifest.version, currentVersion)) {
    return { available: true, update: manifest };
  }
  return { available: false, update: null };
}
