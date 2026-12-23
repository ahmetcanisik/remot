# Progress — remot

Remote work & multi-platform earnings tracker (`0.0.1` -> `1.0.0`).
Active development branch: `dev` | Production release branch: `main`.

## Milestones

- [x] **M1 (`v0.0.1`)** — Repo, branching (`main` / `dev`), Vite + React + TS + Tailwind scaffolding, automated versioning script.
- [ ] **M2 (`v0.1.0`)** — Design system & responsive AppShell modeled on `example.webp`.
- [ ] **M3 (`v0.2.0`)** — Core types, seed presets (Outlier, AppenExperts, Upwork, etc.), localStorage store & analytics engine.
- [ ] **M4 (`v0.3.0`)** — Interactive Overview dashboard (Bubble chart, Dot matrix, dark hatched Income Analysis chart, Quick Log modal).
- [ ] **M5 (`v0.4.0`)** — Platforms & sectors CRUD, presets, external portal links.
- [ ] **M6 (`v0.5.0`)** — Tasks / work logs manager & Payout ledger with CSV export.
- [ ] **M7 (`v0.6.0`)** — Live session timer (synced with sidebar), Analytics breakdown & Settings view.
- [ ] **M8 (`v0.7.0`)** — Tauri v2 integration for Linux desktop & Android native builds + app icons.
- [ ] **M9 (`v0.8.0`)** — Auto-updater system for Desktop (`tauri-plugin-updater`) & Android (APK manifest checker) + signing keys.
- [ ] **M10 (`v0.9.0` -> `v1.0.0`)** — GitHub Actions release workflow on `main`, Vercel deployment & `v1.0.0` production release.

## Changelog

### `v0.0.1`
- Initialized project with Vite, React 19, TypeScript, Tailwind CSS v4, and Tauri v2 packages.
- Added `scripts/bump-version.mjs` to sync `package.json`, `tauri.conf.json`, `Cargo.toml`, and Android `tauri.properties`.
- Created public GitHub repo `ahmetcanisik/remot` with `main` and `dev` branches.
