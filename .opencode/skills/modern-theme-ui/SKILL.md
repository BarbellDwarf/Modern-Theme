---
name: modern-theme-ui
description: Modern Theme overlay for the reusable ui-review suite.
---

# Modern Theme UI overlay

Use the global **`ui-review`** skill for the workflow. This file adds only project-specific facts for the Modern Theme HumHub module.

## Read first

- `.ui-review.json` — routes, viewports, themes, staging URL, auth state, gate settings.
- `DESIGN.md` — the UI contract and definition of done for this theme.
- `docs/ui-findings.md` — the single findings ledger (open, accepted, fixed).
- `tests/playwright/README.md` — gate commands, auth refresh, and regression format.
- `.github/AGENTS.md` and the relevant `.github/instructions/*.md` — HumHub module boundaries and build rules.

If `ui-review` is not loaded, read `~/.config/opencode/skills/ui-review/SKILL.md` before continuing. The area specialists are `ui-review-layout`, `ui-review-a11y`, `ui-review-forms`, `ui-review-flows`, and `ui-review-visual`; load the ones in scope (all five for a comprehensive audit). `ui-defect-review` is the deep measurement reference, not the front door.

## Project-specific rules

- This is a self-contained HumHub theme module; no HumHub core edits. Keep all changes under the module and follow `.github/AGENTS.md`.
- Rebuild after SCSS changes (`php compile-css.php`, `php update.php`, and the deploy checklist). A source edit that was never compiled is not a fix.
- Staging is `https://social.gracebaptistvan.net` via `.ui-review.json`. Review passes do not deploy to production and do not push.
- Automated suite: `node "$HOME/.config/opencode/ui-review/run.js" audit --all` writes `tests/playwright/artifacts/audit.json` (report-only: layout, axe, semantics, console/network/load signals). Gate: `npm run test:ui`; `npm run test:ui:all` and `npm run test:screenshots` for wider/shared changes. Regressions live in `tests/playwright/regressions.js`; artifacts under `tests/playwright/artifacts/`.
- Follow the `ui-review` mode contract. Bounded pass: one surface group, record before edits, fix only P0/P1, add a regression per fix. Comprehensive audit (explicit brief only): all routes × configured viewports × themes, all five specialists, coverage matrix, report/ledger only unless a fix pass is separately authorised. Use a fresh session per audit.

## Current known items

Read `docs/ui-findings.md` for open/accepted items. Do not re-open accepted items without new measured evidence. UI-0001 is fixed with a regression; the remaining open items include desktop/phone ledger entries that are outside the current pass unless scoped.
