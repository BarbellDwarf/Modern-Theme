---
name: modern-theme-ui
description: Bounded UI review and fix workflow for the Modern Theme module.
---

# Modern Theme UI workflow

Use this skill for every UI review, design pass, or UI bug fix in this repo. It is the project front door; detailed measurement rules stay in `ui-defect-review`.

## Read first

- `DESIGN.md` — the UI contract and definition of done.
- `docs/ui-findings.md` — the single ledger of open, accepted, and fixed findings. Read it before every pass.
- `.github/AGENTS.md` and the relevant `.github/instructions/*.md` — module boundaries and build rules.
- `tests/playwright/README.md` — test commands, auth state, and how to add a regression.

## Required skills

- `ui-defect-review` for probes, evidence, severity, and report shape.
- `modern-web-guidance` before changing browser APIs, CSS layout patterns, dialogs, or forms.
- `systematic-debugging` and `test-driven-development` for each non-trivial fix.
- `verification-before-completion` before reporting success.
- Optional visual-direction only: `impeccable` critique/polish or `ui-ux-pro-max` lookups. They may suggest; `DESIGN.md` and the existing tokens decide. Never let a generic design system replace the theme.

## Scope contract

Do not start work without an explicit scope: routes or surface, viewports, light/dark themes, page states, and account role. If the request says "full UI review", turn it into one bounded surface group and say so.

- One surface group per pass (for example: Mail list + New message modal). Do not sweep the whole site.
- Default quick gate: `npm run test:ui` (390/768/1440, light/dark, quick routes). Staging only unless the brief explicitly says production. Never deploy from a review pass.
- Maximum 10 new findings per pass. Record evidence before editing.
- Only P0/P1 confirmed in scope are fixed in the same pass; P2 stays in the ledger unless the brief asks for it.
- If the scope has no finding, update the ledger/note and stop. Do not invent work.
- One long session is not a review queue: prefer a fresh session per pass. If reusing a session, start from the ledger and the current HEAD, not from chat memory.

## Workflow

1. **Orient.** Read the files above. Check `git status` and `git log -1`. The tree must be clean before you start; if not, report and stop.
2. **Probe.** Use Playwright (via `tests/playwright/lib.js` or an ad-hoc script under `tests/playwright/artifacts/`) to measure the agreed scope at every declared width/theme/state. No product edits yet. Follow `ui-defect-review` for false positives.
3. **Record.** Add each confirmed finding to `docs/ui-findings.md` with a new ID, severity, route, viewport/theme, measured evidence, and status `open`. Existing accepted items are not re-reported without a regression. Cap at 10.
4. **Triage.** Fix only P0/P1 confirmed in scope. Find the root cause in a shared token/component; do not patch one page with an `!important` or a new override when a shared rule exists. For a pure design decision, stop and ask; do not guess a redesign.
5. **Prove.** Add a deterministic regression to `tests/playwright/regressions.js` for each fixed defect (or another assertion loaded by `smoke.js`). It must exercise the real rendered behavior and fail on the old code / pass on the new. Never use a mutating action on live content; no real posts, comments, or messages.
6. **Gate.** Run `npm run test:ui`. If routes or shared styles changed, also run `npm run test:ui:all` and `npm run test:screenshots` for the affected routes. Fix failures before proceeding. A claim of "fixed" without a passing gate and a ledger test link is incomplete.
7. **Close.** Update the ledger rows to `fixed` with the commit and test id, or leave `open` with the exact blocker. Commit logical steps and print each SHA. Report findings, fixes, tests, remaining open/accepted, and anything not covered.

## Definition of done

- Every declared width in scope has no horizontal page overflow; no interactive control is clipped, off-screen, or covered because of the change.
- Touched surfaces keep WCAG 2.1 AA contrast in light and dark on the active palette; phone touch targets remain at least 44×44 unless the finding is an explicitly accepted inline-link exception.
- Modals and forms still fit 320×640 and 390×844, or scroll internally; keyboard/Escape/focus behavior survives.
- No HumHub core edits and no new framework/design system.
- A regression exists for every fixed defect; `npm run test:ui` is green; ledger and commit messages agree.
- No production deploy or push from a review pass.

## Known traps in this repo

- **Rebuild required after SCSS:** `php compile-css.php` then `php update.php` (or the documented deploy steps); check `.github/HUMHUB-POST-CHANGE-CHECKLIST.md`.
- **`!important` is already widespread** in overrides; scope any new one to a component and breakpoint with a comment. Do not add page-specific overrides for a shared problem.
- **Playwright auth is a storage state, not a login flow:** see `tests/playwright/README.md`; never print or commit it.
- **Screenshots can contain real member content:** artifacts are gitignored; never commit captures from the live site or paste them into public docs.
- **A measured change that alters layout at another width is a regression:** re-check the other widths in scope and the desktop layout after a phone fix.
- **Do not start a new full review from this skill unless the brief says so.** The ledger records the last state so the next pass only looks at the delta.
