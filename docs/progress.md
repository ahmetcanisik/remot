# Progress — remot

Remote work & multi-platform earnings tracker (`0.0.1` -> `1.2.1`).
Active development branch: `dev` | Production release branch: `main`.

## Milestones

- [x] **M1 (`v0.0.1`)** — Repo, branching (`main` / `dev`), Vite + React + TS + Tailwind scaffolding, automated versioning script.
- [x] **M2 (`v0.1.0`)** — Design system & responsive AppShell modeled on `example.webp`.
- [x] **M3 (`v0.2.0`)** — Core types, seed presets (Outlier, AppenExperts, Upwork, etc.), localStorage store & analytics engine.
- [x] **M4 (`v0.3.0`)** — Interactive Overview dashboard (Bubble chart, Dot matrix, dark hatched Income Analysis chart, Quick Log modal).
- [x] **M5 (`v0.4.0`)** — Platforms & sectors CRUD, presets, external portal links.
- [x] **M6 (`v0.5.0`)** — Tasks / work logs manager & Payout ledger with CSV export.
- [x] **M7 (`v0.6.0`)** — Live session timer (synced with sidebar), Analytics breakdown & Settings view.
- [x] **M8 (`v0.7.0`)** — Tauri v2 integration for Linux desktop & Android native builds + app icons.
- [x] **M9 (`v0.8.0`)** — Auto-updater system for Desktop (`tauri-plugin-updater`) & Android (APK manifest checker) + signing keys.
- [x] **M10 (`v0.9.0` -> `v1.0.0`)** — GitHub Actions release workflow on `main`, Vercel deployment & `v1.0.0` production release.
- [x] **M11 (`v1.1.0`)** — Accounts & Neon Postgres cloud sync, Google OAuth, AI chat/import & history, Dark Mode & Nordic Calm themes, Projects refactor, and refreshed brand/icons.
- [ ] **M12 (Planned)** — Transactional email authentication via Resend (6-digit email verification OTP on sign-up, email-based password reset, and optional email OTP / 2FA).
- [x] **M13 (`v1.2.0`)** — Web SaaS landing page & protected `/dashboard`, revision-checked multi-device sync + encrypted AI key & chat sync, AI Markdown & duplicate guard, Todos, Notes, Expenses, Multi-Currency FX, Tax Reserve, Forecast & Payout Calendar, PDF Invoices, Pomodoro & Idle Detection, Recurring Rules, Command Palette, Linux System Tray, Browser Extension, Vitest suite, and modernized README with banner & screenshots.

- [x] **M14 (`v1.2.1`)** — Classic in-app download/install/restart update flow (Desktop & Android APK), mobile notification panel fix + native OS notifications + top in-app alert banners, Android system bar polarity sync & drawer contrast fix, unified global search (data, tabs, settings, features), and **Nordic Dark** theme.

## Changelog

### `v1.2.1`
- Overhauled in-app update system on **Desktop** and **Android**: downloads & installs from inside the app with live progress and applies cleanly on restart (`Restart Now` on Desktop via `relaunch()`, `FileProvider` package installer + `REQUEST_INSTALL_PACKAGES` flow in `MainActivity.kt` on Android).
- Fixed mobile notification bell bug by unifying Desktop and Mobile onto a single responsive Notification Panel (desktop popover / mobile bottom sheet).
- Added native OS system notifications (`tauri-plugin-notification` on Desktop, `NotificationCompat` channel + `POST_NOTIFICATIONS` on Android, Web Notification API fallback) alongside animated top in-app alert banners (`TopAlertBanner.tsx`), wired to updates, Pomodoro completions, idle detection, AI imports, and recurring items, plus a **Notifications** section in Settings with a test alert button.
- Synced Android status bar and navigation bar icon/background polarity dynamically with the active theme via `WindowCompat.getInsetsController` (no activity recreation), fixed safe-area header/drawer padding, and improved mobile More drawer contrast.
- Replaced passive search with unified live **Global Search** (`src/lib/globalSearch.ts`, `GlobalSearchDropdown.tsx`) on both Desktop and Mobile, indexing Notes, Todos, Tasks, Payouts, Projects, Expenses, AI Chats, Navigation Tabs, Settings sections (with smooth scroll + highlight), and Features/Quick Actions.
- Added **Nordic Dark** (`nordic-dark`) theme across CSS tokens, `src/lib/theme.ts`, validation, logo, charts, analytics, timer, landing page, setup wizard, settings, and command palette.

### `v1.2.0`
- Fixed `TimerPage` project selector contrast in `obsidian` theme with custom accessible `ThemedSelect` (`hero` and `default` variants with color dots and keyboard navigation).
- Updated collapsed desktop sidebar to reveal the expand toggle cleanly on hover/focus over the `r.` logo instead of placing a button underneath.
- Persisted custom platforms added via **Other** permanently in `settings.customPlatforms` (with backwards-compatible Neon Postgres auto-migration in `api/_lib/routes/workspace.ts` and `api/_lib/schema.ts`).
- Performance & scrolling overhaul: isolated live timer re-renders (`SidebarTimerSection`, `MobileTimerPill`, `LiveTimerReadout`), memoized `AppContext`, analytics, `ProjectsPage`, `TasksPage`, `PayoutsPage`, and chart components, lazy-loaded non-critical routes via `React.lazy`, and added sleek themed `.smooth-scroll` scrollbars + CSS containment.
- Added zero-dependency XSS-safe `MarkdownMessage` renderer for AI Chat (headings, GFM tables, nested lists, blockquotes, inline code, safe links, copyable fenced code blocks).
- Added AI Import duplicate conflict detection (`src/lib/importDuplicates.ts`) and interactive **Existing Records Detected** alert screen supporting per-row and bulk **Skip**, **Replace**, and **Keep Both** resolutions.
- Built theme-aware motion & micro-interaction system (`--ease-out-expo`, `--ease-spring`, `.btn-primary`/`.btn-secondary`, modal/popover/drawer/page entrances), `AnimatedNumber` KPI count-ups, staggered chart animations (`BubbleBreakdownChart`, `DotMatrixChart`, `MonthlyAnalysisChart`), and Overview shimmer skeleton loading.
- Added modern SaaS web landing page at `/` (`LandingPage.tsx`) with live 3-theme switcher, interactive bento preview, and protected `/dashboard`, `/login`, and `/signup` routing (while keeping native Tauri builds launching directly into the app).
- Generated custom 16:9 `remot` banner (`docs/assets/banner.png`), captured real app screenshots (`landing.png`, `dashboard-obsidian.png`, `dashboard-dark.png`, `dashboard-nordic.png`, `ai-chat.png`, `timer-obsidian.png`), and modernized `README.md`.
- Upgraded cloud sync to prevent stale-device overwrites: added `workspace_revision` optimistic concurrency (`409` conflict response), lightweight `?sinceRevision=` polling on focus/visibility/online/15s, timestamped `timerUpdatedAt` + 3-way merge engine (`src/lib/workspaceSync.ts`), and AES-256-GCM encrypted `ai_api_key_enc` cloud sync so AI model settings follow the account across devices (with automatic one-time migration of pre-existing local keys).
- Added synced **Todos** checklist (`src/pages/TodosPage.tsx`, `todos` Postgres table) with priorities (`High`/`Medium`/`Low`), due dates, overdue highlights, project links, inline edit, and clear-completed.
- Added synced **Notes** Markdown workspace (`src/pages/NotesPage.tsx`, `notes` Postgres table) with split sidebar/editor, Edit/Preview toggle using `MarkdownMessage`, pinning, tags, project links, word/char counters, and responsive mobile drawer.
- Rewrote `README.md` **Features** section in plain, end-user focused language.
- Added per-project multi-currency (`USD`/`EUR`/`GBP`/`TRY`) and live FX rate conversion (`src/lib/fx.ts` + `platforms.currency` migration + Settings refresh control).
- Synced AI Chat history (`chat_sessions` Postgres table) across all devices with 3-way merge and legacy localStorage migration.
- Added configurable Tax Reserve % estimator (`tax_rate_percent`) with take-home / reserve figures across Analytics, Overview, Payouts, and Settings.
- Added `Cmd/Ctrl+K` Command Palette (`src/components/ui/CommandPalette.tsx`) and Linux desktop System Tray icon (`tray-icon` feature in `src-tauri/Cargo.toml` + `src-tauri/src/lib.rs`).
- Added Cushion-style End-of-Month Income Forecast & Upcoming Payout Schedule Calendar (`src/lib/forecast.ts`).
- Added one-click pure-TS PDF Invoice Generator (`src/lib/invoicePdf.ts`, `src/components/modals/InvoiceModal.tsx`) in Payouts.
- Added Timer Pomodoro focus mode (25/50m, breaks, Web Audio chime, 1-click log) and 15-minute Idle Detection alert with Trim/Keep actions.
- Added Recurring Retainers & Recurring Todos (`src/lib/recurring.ts`, `src/components/modals/RecurringModal.tsx`, `recurring_rules` table) with automatic scheduling & month-end clamping.
- Added Chrome & Firefox MV3 Quick-Timer Browser Extension (`extension/`).
- Added synced Expense Tracker (`src/pages/ExpensesPage.tsx`, `expenses` table) and True Net Profit & Margin analytics card.
- Added Vitest unit & integration test suite (`npm test`) covering `workspaceSync`, `importDuplicates`, `analytics`/FX/`forecast`, and `recurring`. (M12 Resend email verification intentionally deferred.)

### `v1.1.0`
- Added 4-step first-launch Setup Wizard (`Welcome`, `AI Model`, `Work Platforms`, `Theme`) with live preview, custom model input (`Other`), expanded preset list (20 platforms), and `Run Setup` trigger in Settings.
- Added pure-TS earnings file parser (`.csv`, `.xlsx`, `.xml`, `.json`, `.pdf`) and multi-provider AI client (`OpenAI`, `Anthropic`, `Google Gemini`, `OpenRouter`, `Ollama`, `Custom`) supporting both AI Earnings Import (with editable review table & atomic platform/entry import) and the top-of-screen AI Chat Bar on Overview.
- Added dual theme system (`Obsidian Lime` & `Nordic Calm`) via semantic CSS variables in `src/index.css`, theme-aware charts and shell, and a **Themes** section in Settings.
- Simplified web version card to display version info only (disabled update checks and install banners on `web` while preserving Desktop & Android updaters).
- Hardened AI extraction & chat system prompts in `src/lib/ai.ts`, added reasoning-model (`gpt-5`/`o1`/`o3`/`o4`) compatibility + `json_object` mode, updated OpenRouter presets, and gated OpenRouter `file` PDF blocks to native-PDF models to avoid `$0.002/page` OCR parser surcharges on text-only models. Benchmark (`7/7` across all 4 models): `google/gemini-2.5-flash-lite` won overall (`1210 ms` avg, `$0.119 / 1,000 req` incl. native PDF).
- Designed new minimalist `r.` squircle logo (`src/components/brand/RemotLogo.tsx`, `src-tauri/icons/app-icon.svg`, and `index.html` favicon).
- Added dedicated `Chat` tab (`src/pages/ChatPage.tsx`) and converted Overview's top `AiChatBar` into a fixed-height single-row launcher to eliminate layout shifts.
- Made desktop sidebar fixed (`md:h-screen`), collapsible to icon-only mode (`localStorage`-persisted), and updated sidebar badges to dismiss immediately when clicking their tab.
- Streamlined Settings → **Data** to `Format` (`JSON`, `CSV`, `XML`, `XLSX`, `PDF`), `Export`, `Import`, and two-step `Reset` with pure-TS XML, XLSX, and PDF exporters in `src/lib/analytics.ts`.
- Added local-first User Account System with zero new dependencies: mandatory account sign-in/sign-up (no guest mode, no legacy workspace signup alert), PBKDF2-HMAC-SHA256 password hashing (+ pure-TS iterative SHA-256 fallback), offline recovery codes with rotation & copy/download, isolated per-account workspaces (`remot_state_v1_acc_<id>`), lock screen, quick account switcher in desktop/mobile header menus, SetupWizard greeting/sign-out, and Settings **Account** & **Security** panels (profile/avatar color edit, password change, recovery code regeneration, password-confirmed account deletion).
- Provisioned free **Neon Postgres** (`remot-db`) on Vercel (`fvuars-projects/reap`) with generated `JWT_SECRET` and `APP_ENCRYPTION_KEY`, applied 8-table schema (`users`, `sessions`, `oauth_states`, `platforms`, `work_entries`, `user_settings`, `rate_limits`, `audit_logs`) via `scripts/migrate-db.mjs`.
- Built single-function hardened Vercel API Middleware (`api/index.ts`, `api/_lib/*`) with scrypt password/recovery hashing, HS256 JWT access tokens (`15m`, in-memory), rotating refresh tokens with reuse detection, `HttpOnly; Secure; SameSite=Strict` cookies (Web) and Bearer/refresh tokens (Desktop/Android), strict CORS allowlist, DB sliding-window rate limiting, progressive lockout, audit logging, server-side financial recomputation, and `ai.apiKey` strictly kept local-only on device.
- Added **Google OAuth 2.0 + OIDC** (`Continue with Google`) supporting Web redirect + Desktop/Android Tauri system-browser polling with PKCE, nonce, and RS256 JWKS verification, plus a **strictly local-dev-only Admin Account** (`admin@remot.local` / `Admin1234!`, 100% tree-shaken from production `dist/` and disabled outside `REMOT_LOCAL_DEV=1` + `localhost`).
- Upgraded `AuthContext`, `AppContext`, `AuthPage`, `LockScreen`, `AppShell`, and `SettingsPage` with offline-first cloud sync, sync status dot, and **Active Sessions** management (revoke device / sign out others).
- Consolidated production domain exclusively to `https://remot-app.vercel.app` (removed `reap-chi.vercel.app` from CORS allowlist, docs, and OAuth origin check), hardened OAuth `clientOrigin` against open redirects, and added public `/privacy` and `/terms` pages (`src/pages/LegalPage.tsx`) linked from `AuthPage` and `SettingsPage`.
- Added **Dark Mode** (`dark`) as a third theme across `src/index.css`, `SettingsPage`, `SetupWizard`, SVG charts, `AppContext`, `Auth`, and API workspace validation.
- Regenerated all Tauri desktop, iOS, and Android launcher icons from `src-tauri/icons/app-icon.svg` via `npx tauri icon` and removed old icon assets.
- Added modern animated logo loading screen (`src/components/brand/LoadingScreen.tsx`, `RemotLogo` `animated` mode, and `index.html` cold-start splash).
- Removed `Lock` and `Sign Out` buttons from Settings Account header (still available in the account menu) and moved `Delete Account` to the bottom of `SettingsPage`; synced `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to Vercel environments.
- Set default AI provider/model to Google Gemini (`gemini-2.5-flash-lite`), removed the top-right `Import` button from `ChatPage` (composer attachment and drag-and-drop retained), added a grouped model `<select>` dropdown in the Chat header, and added persistent per-account chat history (`New Chat`, select, inline rename, delete) with collapsible desktop sidebar and mobile drawer.
- Renamed `Platforms` to `Projects` across UI, store, types, seed presets, and API (`ProjectsPage`, `ProjectModal`, `platform` field on `Project` + `ALTER TABLE platforms ADD COLUMN IF NOT EXISTS platform` migration), and added reusable `Pagination` (`src/components/ui/Pagination.tsx`) for paginated lists.
- Fixed Vercel Serverless ESM `ERR_MODULE_NOT_FOUND` by switching relative imports in `api/` from `.ts` to `.js`, removing `allowImportingTsExtensions` from `tsconfig.api.json`, and adding a Node `registerHooks` `.js` → `.ts` resolver in `scripts/dev-api.mjs`.

### `v1.0.0` (Docs)
- Added root `AGENT.md` (AI workflow rules, verified stack, cross-platform invariants, data integrity rules, guardrails).
- Added end-user `README.md` with install, auto-update, backup, and local development guides.

### `v1.0.0`
- Configured GitHub Actions release workflow (`.github/workflows/release.yml`) triggered on `main`: commit-based release notes, signed Linux `.AppImage`/`.deb`, signed Android `.apk`, `latest.json`, and `android-latest.json`.
- Fixed Android SDK setup (preinstalled `sdkmanager`) and `gh release` `--repo`/`--target` flags; workflow run `51334517573` passed green across `prepare`, `build-linux`, `build-android`, and `publish-release`.
- Published GitHub Release: https://github.com/ahmetcanisik/remot/releases/tag/v1.0.0
  - `remot_1.0.0_amd64.AppImage` (80.17 MiB)
  - `remot_1.0.0_amd64.AppImage.sig` (436 B)
  - `remot_1.0.0_amd64.deb` (5.78 MiB)
  - `remot_1.0.0_arm64.apk` (11.12 MiB)
  - `latest.json` (1.08 KiB)
  - `android-latest.json` (692 B)
- Deployed web app to Vercel (HTTP `200 OK`): https://reap-chi.vercel.app and https://remot-app.vercel.app (`reap.vercel.app` and `remote-work.vercel.app` were already claimed on Vercel).
- Repository: https://github.com/ahmetcanisik/remot (active branch `dev`, production branch `main`).

### `v0.8.0`
- Added Tauri v2 desktop (`linux`) and Android (`aarch64-linux-android`) native projects with generated icons and cfg-gated desktop plugins.
- Configured env-driven Android release signing in `src-tauri/gen/android/app/build.gradle.kts` (`compileSdk = 37`, `targetSdk = 37`).
- Built Desktop (`tauri-plugin-updater` + `relaunch`) and Android/Web (`android-latest.json` + GitHub API fallback) auto-updater wired into Settings, header bell, and sidebar lime card.
- Generated signing keys outside repo (`~/.config/remot-keys/`), injected updater pubkey, and uploaded GitHub Actions secrets.
- Verified `npm run typecheck`, `npm run build`, `cargo check` (Linux), and `cargo check --target aarch64-linux-android`.

### `v0.6.0`
- Built responsive AppShell matching `example.webp` (dark sidebar, lime timer/update card, rounded light canvas, mobile bottom bar).
- Added core TypeScript models, presets for Outlier/AppenExperts/Upwork/DataAnnotation/Scale AI/Fiverr/Toptal/Prolific/Direct Client, and localStorage persistence.
- Built Overview bento dashboard with custom SVG Bubble Breakdown, Dot Matrix, and dark hatched Income Analysis charts.
- Implemented Platforms CRUD, Tasks manager, Payouts ledger with CSV export, Live Timer, Analytics breakdown, and Settings backup/restore.

### `v0.0.1`
- Initialized project with Vite, React 19, TypeScript, Tailwind CSS v4, and Tauri v2 packages.
- Added `scripts/bump-version.mjs` to sync `package.json`, `tauri.conf.json`, `Cargo.toml`, and Android `tauri.properties`.
- Created public GitHub repo `ahmetcanisik/remot` with `main` and `dev` branches.
