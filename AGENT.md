# AGENT.md — remot

Authoritative operating guide for AI coding sessions on `remot`.

## 1. Project Identity & Minimalism Standard

- **Scope:** `remot` is a 100% English, local-first multi-platform remote-work tracker for Outlier, AppenExperts, Upwork, DataAnnotation, freelance, and custom sectors. It tracks earnings, tasks, payouts, live billable hours, and analytics across **Web**, **Linux Desktop**, and **Android**.
- **Visual System (`src/index.css`):** Dark outer shell (`#18181B`), rounded light canvas (`#EFEFF1`), white cards (`#FFFFFF`), dark hero cards (`#1F1F23`), acid lime (`#D4F35E`), lavender (`#B8B3F7`), primary ink (`#16161A`), muted (`#787885`).
- **UI Minimalism:** Crisp labels only. No filler paragraphs, redundant tooltips, or decorative clutter. Always apply `.tabular-nums` to currencies, rates, percentages, counts, and timers.
- **Responsive Parity:** Desktop (`md:`) uses a fixed dark sidebar + lime timer/update card; mobile (`< md`) uses a compact dark header + bottom tab bar with `.pt-safe` / `.pb-safe` insets (`src/components/layout/AppShell.tsx`).

## 2. Verified Tech Stack & Architecture Map

- **Package manager:** `npm` (`package-lock.json`, ESM `"type": "module"`).
- **Frontend:** React `19.3.1`, TypeScript `5.9.3` (`strict: true`), Vite `6.4.6`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), `lucide-react` `1.96.0`, custom SVG charts (no chart library).
- **Desktop/Mobile Shell:** Tauri `2.13.1` (`@tauri-apps/api` `2.13.0`, `@tauri-apps/cli` `2.13.1`), Rust edition `2021`, `serde` `1.0.230`, `serde_json` `1.0.157`.
- **Tauri Plugins:**
  - All targets: `tauri-plugin-opener` `2.7.3`.
  - Desktop-only (`#[cfg(desktop)]` & target-gated `Cargo.toml`): `tauri-plugin-updater` `2.14.1`, `tauri-plugin-process` `2.4.0`.
- **Persistence:** `React.useReducer` + `localStorage` (`remot_state_v1` in `src/store/AppContext.tsx`). Portable via JSON backup/restore and CSV export (`src/lib/analytics.ts`). No remote database or custom Rust IPC commands.
- **Hosting & CI/CD:** Vercel SPA (`vercel.json`) at `https://remot-app.vercel.app`; GitHub Actions release pipeline on `main` (`.github/workflows/release.yml`).

```text
src/
  types/index.ts                    Domain models, SECTORS, PLATFORM_COLORS
  data/seed.ts                      PLATFORM_PRESETS, createSeedState, createEmptyState
  store/AppContext.tsx              AppState reducer, localStorage sync, timer & CRUD
  store/UpdaterContext.tsx          Auto-update lifecycle & UI state
  lib/analytics.ts                  Currency/time formatters, metrics, CSV export
  lib/updater.ts                    Runtime detection, semver compare, update adapters
  components/layout/AppShell.tsx    Responsive shell, nav, search, bell, lime card
  components/charts/DashboardCharts.tsx  Bubble, DotMatrix, hatched MonthlyAnalysis SVGs
  components/modals/                PlatformModal.tsx, QuickLogModal.tsx
  pages/                            Overview, Platforms, Tasks, Payouts, Timer, Analytics, Settings
src-tauri/
  src/lib.rs & src/main.rs          Tauri entry point & cfg-gated plugin registration
  Cargo.toml & tauri.conf.json      Rust deps, bundle config, updater endpoint/pubkey
  capabilities/default.json         Cross-platform perms (core, opener)
  capabilities/desktop.json         Desktop-only perms (updater, process)
  gen/android/app/build.gradle.kts  Android build (compileSdk 37, minSdk 24, env signing)
scripts/bump-version.mjs            Syncs version across package, Tauri, Cargo, Android
.github/workflows/release.yml       Main-branch CI: Linux AppImage/deb + Android APK + manifests
docs/progress.md                    Milestone history & release log
```

## 3. Verified Commands

```bash
# Install
npm ci                                  # or: npm install

# Web (port 1420, strictPort: true)
npm run dev
npm run build
npm run preview
npm run typecheck                       # tsc --noEmit

# Lint / Format / Test
npm test                                # Vitest unit & integration suite
npm run test:watch                      # Vitest watch mode
# ESLint / Biome / Prettier are not configured.

# Desktop (Linux)
npm run tauri dev
cargo check --manifest-path src-tauri/Cargo.toml
NO_STRIP=true npx tauri build --bundles appimage,deb

# Android (cargo check requires NDK clang env vars)
export NDK_HOME=/path/to/Android/Sdk/ndk/<version>
export CC_aarch64_linux_android="$NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64/bin/aarch64-linux-android24-clang"
export AR_aarch64_linux_android="$NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-ar"
export CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="$CC_aarch64_linux_android"
cargo check --manifest-path src-tauri/Cargo.toml --target aarch64-linux-android
npx tauri android build --apk --target aarch64   # CI uses Java 21 + NDK 27.2.12479018

# Versioning (always use script, never edit version strings manually)
npm run version:patch
npm run version:minor
npm run version:major
npm run version:set -- X.Y.Z
```

## 4. Cross-Platform Invariants (Web, Linux, Android)

- **Web safety:** Gate all Tauri calls behind `isTauri()` / `getRuntimePlatform()` (`src/lib/updater.ts`). Use lazy dynamic `import("@tauri-apps/plugin-...")` with browser fallbacks (`window.open`, `fetch`). Never statically import Tauri plugins at module top level in shared UI files.
- **Tauri v2 security:** Register any new IPC command via `.invoke_handler(...)` in `src-tauri/src/lib.rs`. Keep shared permissions minimal in `src-tauri/capabilities/default.json` and desktop-only permissions (`updater`, `process`) strictly in `src-tauri/capabilities/desktop.json` (`"platforms": ["linux", "macOS", "windows"]`). Keep desktop-only Rust deps under `[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]`.
- **Android constraints:** Preserve touch-friendly sizing and `.pt-safe`/`.pb-safe` spacing for `< md` viewports. Never rely on `setInterval` ticks for elapsed time—`ActiveTimer` uses `accumulatedMs + (Date.now() - startedAt)` via `getTimerElapsedMs()` so backgrounding or WebView suspension never loses time. Keep `src-tauri/gen/android/app/build.gradle.kts` (`compileSdk = 37`, `targetSdk = 37`, `minSdk = 24`) aligned with AGP `9.5.2`, Gradle `9.9.2`, and Java `21`.
- **Auto-updates:**
  - **Linux:** `tauri-plugin-updater` fetches `https://github.com/ahmetcanisik/remot/releases/latest/download/latest.json` (verified against `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`), installs signed `.AppImage`, and invokes `relaunch()`.
  - **Android & Web:** Fetches `android-latest.json` (fallback: GitHub Releases API); Android launches the signed `.apk` download via `opener`.
  - **Secrets:** Signing keys live strictly outside the repo (`~/.config/remot-keys/`) and in GitHub Actions secrets (`TAURI_SIGNING_PRIVATE_KEY`, `ANDROID_KEYSTORE_*`). Never commit or hardcode private keys, keystores, or passwords.

## 5. Domain & Data Integrity Rules

- **Platform extensibility:** Keep platforms (`Platform`), sectors (`SECTORS`), billing modes (`hourly | task | project`), payout cycles, and presets (`PLATFORM_PRESETS` in `src/data/seed.ts`) data-driven. Never add UI conditionals matching hardcoded platform names like `"Outlier"` or `"Upwork"`.
- **Financial & time accuracy:** Compute `grossAmount`, `feeAmount`, and `netAmount` exclusively inside `calcAmounts()` (`src/store/AppContext.tsx`) with consistent 2-decimal rounding. Keep timer math strictly epoch-based (`startedAt` + `accumulatedMs`). Keep all period filtering, rate, consistency, and series aggregations deterministic in `src/lib/analytics.ts`.
- **Data safety:** Never silently clear, overwrite, or reset `localStorage` key `remot_state_v1`. Any future `AppState` schema change must include a backwards-compatible migration preserving existing `platforms`, `entries`, `timer`, and `settings`, and keep `importJson()` compatible with older backups.

## 6. Repository Conventions

- **Branches:** Latest changes always live on `dev`, and `origin/dev` must be kept up to date after completed work. `main` is strictly for releases: merge verified `dev` -> `main`, push `origin main` (triggers `.github/workflows/release.yml`), and immediately `git checkout dev`. Record completed milestones in `docs/progress.md`.
- **TypeScript:** Respect `strict`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch` (`tsconfig.json`). Define shared types in `src/types/index.ts`. `__APP_VERSION__` is injected by Vite `define` and declared in `src/vite-env.d.ts`.
- **React & State:** Use functional components with named exports (`App.tsx` default-exports). Name pages `*Page.tsx` and modals `*Modal.tsx`. Context hooks (`useApp`, `useUpdater`) throw if rendered outside their provider.
- **Rust:** Keep app bootstrap in `remot_lib::run()` (`#[cfg_attr(mobile, tauri::mobile_entry_point)]`) called from `src-tauri/src/main.rs`. Return `Result<T, String>` (or a serializable error type) from any future IPC command—avoid `unwrap()` in runtime handlers.
- **Versioning:** Always bump via `scripts/bump-version.mjs`, which synchronizes `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `src-tauri/gen/android/app/tauri.properties` (if present).

## 7. Hard Guardrails ("Never Do")

- Never add unrequested npm or Cargo dependencies.
- Never break the Web build (`npm run build`) when adding Tauri or Android features.
- Never add verbose UI explanations, marketing copy, feature bloat, or non-English UI text.
- Never leave fabricated mock/debug data in production flows outside `src/data/seed.ts`.
- Never commit secrets, `*.key`, `*.jks`, `*.keystore`, `.env.local`, or `.vercel/`.
- Never push directly to `main` or skip `dev` verification (pushes to `main` publish production releases).
- Never commit directly to `main`, force-push `dev`/`main`, or leave the workspace checked out on `main` after a release.

## 8. Agent Execution & Verification Protocol

1. Read every affected file before editing; keep diffs minimal and scoped to the task.
2. Run verified checks for every modified layer:
   - Frontend: `npm run typecheck && npm run build`
   - Rust desktop: `cargo check --manifest-path src-tauri/Cargo.toml`
   - Rust Android: `cargo check --manifest-path src-tauri/Cargo.toml --target aarch64-linux-android`
3. Explicitly state any check or target that could not be verified locally (e.g., full Android APK Gradle build without Java 21 / `android-37`, or unconfigured lint/test runners).
4. Update `docs/progress.md` after significant changes and commit to `dev`.
