<div align="center">

<img src="docs/assets/banner.png" alt="remot — Multi-Platform Remote Earnings & Work Tracker" width="100%" />

<br />

<p align="center">
  <img src="src-tauri/icons/app-icon.svg" alt="remot logo" width="44" height="44" />
</p>

# remot

**A calm, fast, AI-ready workspace to track remote earnings, hours, projects, and payouts across every platform.**

[![Version](https://img.shields.io/badge/version-1.2.0-D4F35E?style=flat-square&labelColor=18181B)](https://github.com/ahmetcanisik/remot/releases/latest)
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

- **See all your income in one place** — Know exactly how much you earned today, this week, or this month across every platform, with platform fees, business expenses, and optional tax reserves already factored in.
- **Earn in multiple currencies** — Track USD, EUR, GBP, and TRY projects together with automatic live exchange-rate conversion into your preferred display currency.
- **Works with your platforms & custom clients** — Pick from 20 popular remote work platforms or add your own clients. Once you add a custom platform, it stays saved for future projects.
- **Track time across phone, desktop & browser** — Start a timer on your computer (or right from the Chrome/Firefox extension) and stop it from your phone. Use **Pomodoro** focus rounds or **Idle Detection** if you step away, and everything stays in sync automatically.
- **Create PDF invoices & forecast payouts** — Turn logged client work into clean PDF invoices in one click, check when upcoming payouts are expected on your schedule, and see your projected month-end income.
- **Import payout files without duplicate headaches** — Drop a CSV, Excel, PDF, XML, or JSON statement and let AI turn it into clean entries. If a record already exists, `remot` highlights it and asks whether you want to skip, replace, or keep both.
- **Ask AI plain questions about your work** — Get clear answers, tables, and goal estimates about your earnings using your preferred AI model. Set up your AI once and your chats, model, and encrypted key follow you across every device.
- **Organize your day with Todos, Notes & Recurring rules** — Keep prioritized checklists with due dates, write searchable Markdown notes, and automate repeating retainers or weekly todos.
- **Work faster & choose your look** — Search across notes, tasks, todos, projects, settings, and features from the top bar or `Ctrl/Cmd + K`, stay informed with native system notifications and top in-app alerts, download updates right inside the app, switch between **Obsidian Lime**, **Dark Mode**, **Nordic Calm**, and **Nordic Dark**, and export your data anytime as **JSON**, **CSV**, **Excel (`.xlsx`)**, **XML**, or **PDF**.
- **Always up to date** — Get smooth automatic updates on Linux desktop and update alerts on Android, or use the web app right from your browser.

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
