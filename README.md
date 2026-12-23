# remot

Minimalist multi-platform tracker for remote work across **Outlier**, **AppenExperts**, **Upwork**, **DataAnnotation**, freelance, and custom sectors. Track earnings, tasks, payouts, live billable hours, and analytics on **Web**, **Linux**, and **Android**.

**Web App:** https://reap-chi.vercel.app · https://remot-app.vercel.app
**Latest Release:** https://github.com/ahmetcanisik/remot/releases/latest

---

## Features

- **Overview Dashboard** — Net earnings summary with period delta, interactive top-platform bubble breakdown, effective hourly rate, billable time, 12-day consistency matrix, and monthly/weekly income analysis chart.
- **Platforms & Sectors** — One-click presets (`Outlier`, `AppenExperts`, `Upwork`, `DataAnnotation`, `Scale AI`, `Fiverr`, `Toptal`, `Prolific`, `Direct Client`) plus custom platforms with billing type (`hourly`, `task`, `project`), fee %, payout cycle, and portal links.
- **Tasks & Payouts** — Status workflow (`Active` → `Review` → `Pending` → `Paid`), platform & status filters, search, pending payout queue, 1-click **Mark Paid**, and CSV export.
- **Live Timer** — Timestamp-based stopwatch synced with the sidebar card so you can start, pause, resume, or **Stop & Log** from any view without losing elapsed time.
- **Analytics & Goals** — Sector distribution, effective hourly rate comparison, monthly revenue goal, and weekly hours goal.
- **Local-First Privacy** — All data stays on your device (`localStorage`). Export or import full JSON backups, export CSV reports, load sample data, or clear everything in **Settings**.
- **In-App Auto-Updates** — Automatic release checks from GitHub Releases on Desktop, Android, and Web.

---

## Download & Install

### Web
Open https://reap-chi.vercel.app (or https://remot-app.vercel.app) in any modern browser. No installation required.

### Linux Desktop
Download from [GitHub Releases](https://github.com/ahmetcanisik/remot/releases/latest):

- **AppImage** (recommended — supports in-app auto-updates):
  ```bash
  chmod +x remot_*_amd64.AppImage
  ./remot_*_amd64.AppImage
  ```
- **Debian / Ubuntu (`.deb`)**:
  ```bash
  sudo dpkg -i remot_*_amd64.deb
  ```

### Android
1. Download `remot_*_arm64.apk` from [GitHub Releases](https://github.com/ahmetcanisik/remot/releases/latest).
2. Open the APK on your device and allow installation from unknown sources if prompted.

---

## Auto-Updates

- **Linux (AppImage):** Checks `latest.json` automatically on launch and from **Settings → Version**. When an update is ready, click **Update Now** to download, verify the signature, install, and restart.
- **Android:** Checks `android-latest.json` automatically and shows an update badge when a newer APK is published. Tap **Download APK** to install the latest release.
- **Web:** Always serves the latest deployed version and notifies you when a newer native release is available.

---

## Data & Backups

Data is stored locally in your browser or app storage under `remot_state_v1`. No account or cloud backend is required.

- **Export JSON** — Full backup of platforms, tasks, and settings.
- **Import JSON** — Restore a backup on another device or browser.
- **Export CSV** — Spreadsheet-ready ledger of all work entries.
- **Clear All** — Start fresh with a blank workspace.

---

## Local Development

**Prerequisites:** Node.js 22+, npm, Rust stable, and Tauri v2 Linux dependencies (`libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`, `libssl-dev`, `libxdo-dev`).

```bash
npm ci
npm run dev        # Web dev server (http://localhost:1420)
npm run typecheck  # TypeScript strict check
npm run build      # Production web bundle (dist/)
npm run tauri dev  # Linux desktop dev window
```

Bump version across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and Android `tauri.properties`:

```bash
npm run version:patch   # or minor / major / version:set -- X.Y.Z
```

See [AGENT.md](AGENT.md) for architecture invariants and AI workflow rules, and [docs/progress.md](docs/progress.md) for the milestone history.
