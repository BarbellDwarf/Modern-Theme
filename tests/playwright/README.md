# Modern Theme UI checks

The repo uses the shared `ui-review` harness at `~/.config/opencode/ui-review/` (read its README for the config schema). Repo-specific settings are in `.ui-review.json`.

```bash
npm run test:ui            # quick routes, 390/768/1440, light + dark
npm run test:ui:all        # all 46 routes in .ui-review.json
npm run test:screenshots   # tests/playwright/artifacts/screenshots
node "$HOME/.config/opencode/ui-review/run.js" audit --all   # report-only audit.json (layout, axe, runtime)
```

- **Staging:** `baseUrl` in `.ui-review.json` is `https://social.gracebaptistvan.net`. Do not point UI review runs at production; override only when the brief explicitly says so (`UI_REVIEW_BASE_URL`).
- **Auth:** the Playwright storage state is `~/.config/modern-theme-qa/auth.json` (override `UI_REVIEW_AUTH_STATE`). It is a session cookie set, not a login flow. Refresh it by signing in as the QA account on staging and exporting the storage state; never print or commit it.
- **Regressions:** `tests/playwright/regressions.js` is an array of `{ id, route, widths?, themes?, check(page, helpers) }`. Add one per fixed finding in `docs/ui-findings.md`. `helpers.gotoRoute(page, route)` uses the configured base URL. Keep checks deterministic and read-only; no real posts, comments, or messages.
- **Artifacts:** `tests/playwright/artifacts/` is gitignored; screenshots can contain real member content, never commit them.
- **Scope:** the smoke gate is structural only (page overflow, controls past the right edge, console/page errors, encoded regressions). `audit --all` adds report-only signals (covered controls, clipped leaf text, axe WCAG violations, duplicate IDs, missing alt, heading gaps, HTTP failures, load times); triage its flags with the `ui-review` area skills. Measured design review stays with the `ui-review` suite and `ui-defect-review` as deep reference.
