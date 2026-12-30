<div align="center">

<img src="docs/assets/banner.png" alt="remot — Multi-Platform Remote Earnings & Work Tracker" width="100%" />

<br />

<p align="center">
  <img src="src-tauri/icons/app-icon.svg" alt="remot logo" width="44" height="44" />
</p>

# remot

**A calm, fast, AI-ready workspace to track remote earnings, hours, projects, and payouts across every platform.**

[![Version](https://img.shields.io/badge/version-1.1.0-D4F35E?style=flat-square&labelColor=18181B)](https://github.com/ahmetcanisik/remot/releases/latest)
[![Platforms](https://img.shields.io/badge/platforms-Web%20%7C%20Linux%20%7C%20Android-B8B3F7?style=flat-square&labelColor=18181B)](#download--install)
[![Stack](https://img.shields.io/badge/stack-React%2019%20%C2%B7%20TypeScript%20%C2%B7%20Tauri%20v2-2F6FED?style=flat-square&labelColor=18181B)](#architecture)
[![Web App](https://img.shields.io/badge/live-remot--app.vercel.app-18181B?style=flat-square&logo=vercel&logoColor=white)](https://remot-app.vercel.app)

[Launch Web App](https://remot-app.vercel.app) · [Download Latest Release](https://github.com/ahmetcanisik/remot/releases/latest) · [Features](#features) · [Local Development](#local-development)

</div>

---

## Preview

<p align="center">
  <img src="docs/assets/landing.png" alt="remot SaaS Landing Page" width="100%" />
</p>

### Work Overview — Obsidian Lime

<p align="center">
  <img src="docs/assets/dashboard-obsidian.png" alt="remot Overview Dashboard — Obsidian Lime Theme" width="100%" />
</p>

### Themes — Dark Mode & Nordic Calm

| Dark Mode | Nordic Calm |
| :---: | :---: |
| <img src="docs/assets/dashboard-dark.png" alt="remot Dark Mode" width="100%" /> | <img src="docs/assets/dashboard-nordic.png" alt="remot Nordic Calm" width="100%" /> |

### AI Chat (Markdown) & Live Timer

| AI Chat with Rendered Markdown | Live Timer & Themed Project Selector |
| :---: | :---: |
| <img src="docs/assets/ai-chat.png" alt="remot AI Chat Markdown Rendering" width="100%" /> | <img src="docs/assets/timer-obsidian.png" alt="remot Timer" width="100%" /> |

---

## Features

- **Modern SaaS Web Entry & Protected `/dashboard`** — Visitors land on a responsive product showcase at `/` with live theme switching; authenticated users work inside the protected `/dashboard` workspace (native Linux & Android apps launch straight into the app).
- **Animated Bento Dashboard** — Net earnings summary with period delta, animated KPI count-ups, staggered Bubble Breakdown chart, 12-day Consistency Dot Matrix, hatched Monthly/Weekly Income Analysis chart, and shimmer skeleton hydration.
- **Projects & Persistent Custom Platforms** — 20 built-in presets (`Outlier`, `DataAnnotation`, `AppenExperts`, `Scale AI`, `Remotasks`, `Alignerr`, `Stellar AI`, `Mercor`, `TELUS Digital`, `OneForma`, `Welocalize`, `Upwork`, `Fiverr`, `Toptal`, `Freelancer`, `Prolific`, `UserTesting`, `uTest`, `Clickworker`, `Direct Client`) plus custom **Other** platforms that persist permanently across sessions and cloud sync.
- **AI Chat with Full Markdown** — Ask questions about your earnings, projects, payouts, and goals using `Google Gemini` (default: `gemini-2.5-flash-lite`), `OpenAI`, `Anthropic`, `OpenRouter`, `Ollama`, or any custom endpoint. Responses render rich XSS-safe Markdown (headings, GFM tables, lists, blockquotes, inline code, and copyable code blocks) with persistent per-account chat history.
- **Smart AI Import with Duplicate Conflict Guard** — Drop `.csv`, `.xlsx`, `.xml`, `.json`, or `.pdf` statements. Detected duplicates trigger an interactive side-by-side **Existing Records Detected** alert letting you **Skip**, **Replace**, or **Keep Both** per row or in bulk.
- **Zero-Drift Live Timer** — Epoch-based stopwatch (`accumulatedMs + (Date.now() - startedAt)`) synced with the collapsible hover-expand sidebar card so backgrounding or switching tabs never loses time.
- **Tasks, Payouts & Analytics** — Status workflow (`Active` → `Review` → `Pending` → `Paid`), pagination, 1-click **Mark Paid**, sector distribution, effective hourly rate comparison, and monthly/weekly goals.
- **Accounts, Google OAuth & Cloud Sync** — Offline-first local cache backed by **Neon Postgres** via a hardened Vercel Serverless API with HS256 JWTs, rotating refresh tokens, recovery codes, lock screen, active session revocation, and **Google OAuth 2.0 + OIDC**. Your AI API key stays strictly local on device.
- **3 Crafted Themes & Tactile Motion** — Switch between **Obsidian Lime**, **Dark Mode**, and **Nordic Calm** with theme-aware button micro-interactions, smooth scrolling, and animated modals/popovers (honoring `prefers-reduced-motion`).
- **Portable Exports** — Export your full workspace in **JSON**, **CSV**, **XML**, **XLSX**, or **PDF**, or restore backups anytime in **Settings**.
- **Cross-Platform Auto-Updates** — Signed Linux `.AppImage` in-app updates via `tauri-plugin-updater` and Android APK manifest checking via GitHub Releases.

---

## Download & Install

### Web
Open **[https://remot-app.vercel.app](https://remot-app.vercel.app)** in any modern browser.

### Linux Desktop
Download from **[GitHub Releases](https://github.com/ahmetcanisik/remot/releases/latest)**:

- **AppImage** *(recommended — supports in-app auto-updates)*:
  ```bash
  chmod +x remot_*_amd64.AppImage
  ./remot_*_amd64.AppImage
  ```
- **Debian / Ubuntu (`.deb`)**:
  ```bash
  sudo dpkg -i remot_*_amd64.deb
  ```

### Android
1. Download `remot_*_arm64.apk` from **[GitHub Releases](https://github.com/ahmetcanisik/remot/releases/latest)**.
2. Open the APK on your device and allow installation from unknown sources if prompted.

---

## Architecture

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript (strict), Vite 6, Tailwind CSS v4, `lucide-react`, custom SVG charts |
| **Desktop & Mobile** | Tauri v2 (Rust 2021), `opener`, desktop-gated `updater` & `process` plugins |
| **Backend API** | Single-function Vercel Serverless API (`api/index.ts`), scrypt, HS256 JWT, PKCE Google OAuth |
| **Database** | Neon Postgres (`@neondatabase/serverless`) — 8 tables with atomic per-user sync |
| **AI Layer** | Client-side multi-provider adapter + pure-TS file parser (`csv`, `xlsx`, `xml`, `json`, `pdf`) |
| **CI/CD** | GitHub Actions (`main` branch builds signed Linux AppImage/`.deb` + Android `.apk` + updater manifests) |

---

## Local Development

**Prerequisites:** Node.js 22+, npm, Rust stable, and Tauri v2 Linux system dependencies (`libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`, `libssl-dev`, `libxdo-dev`).

```bash
npm ci
npm run dev        # Web dev server (http://localhost:1420)
npm run dev:api    # Local serverless API runner (optional)
npm run db:migrate # Apply Neon Postgres schema migrations (optional)
npm run typecheck  # Strict TypeScript check (frontend + api)
npm run build      # Production web bundle (dist/)
npm run tauri dev  # Linux desktop dev window
```

Bump version across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and Android `tauri.properties`:

```bash
npm run version:patch   # or minor / major / version:set -- X.Y.Z
```

See [AGENT.md](AGENT.md) for architecture invariants and [docs/progress.md](docs/progress.md) for the full milestone log.
