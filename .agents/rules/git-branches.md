---
description: Git branching and release guardrail for remot (dev for all work, main strictly for releases)
---

# Git Branching & Release Rules

- Always develop, verify, and commit on the `dev` branch.
- Keep `origin/dev` up to date whenever changes are completed (`git push origin dev`).
- Use `main` exclusively for production releases: merge verified `dev` into `main` and push `origin main` only when performing a release (pushes to `main` trigger `.github/workflows/release.yml`).
- Immediately switch back to `dev` (`git checkout dev`) after pushing a release to `main`. Never leave the workspace checked out on `main`.
- Never commit directly to `main` or force-push `dev` or `main`.
