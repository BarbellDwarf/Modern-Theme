# Modern Theme Playwright checks

Small, read-only structural checks plus rendered regressions for fixed UI findings. Detailed exploratory review stays with the `ui-defect-review` skill; this harness is the repeatable gate.

## Install and run

```bash
cd /mnt/T7/Repositories/modern-theme
npm ci --no-audit --no-fund     # once; installs Playwright
npm run test:ui                 # quick routes, 390/768/1440, light + dark
npm run test:ui:all             # every route in routes.json
npm run test:screenshots        # screenshots to tests/playwright/artifacts/screenshots
```

The scripts use `/usr/bin/google-chrome` when present; override with `MT_CHROME=/path/to/chrome`. No browser download is needed.

## Staging and auth

- Base URL defaults to `https://social.gracebaptistvan.net` (staging). Override with `MT_BASE_URL` only when the brief says so.
- The logged-in storage state is not in git. Default path: `~/.config/modern-theme-qa/auth.json`; override with `MT_AUTH_STATE`.
- The state is a session cookie set. Refresh it by signing in as the QA account (`rook-qa` on staging) and exporting the browser storage state to that path. Never print, paste, or commit it.
- Tests are read-only unless a regression explicitly needs an interaction. Do not create real posts, comments, or messages; use existing fixture content or DOM/pure invariants. Do not click destructively on production.

## Layout

- `routes.json` — `quick` (8 representative routes) and `all` (47 authenticated routes).
- `lib.js` — shared base/auth paths, navigation, and the viewport measurement function.
- `smoke.js` — page overflow, controls past the right edge, console/page errors, and any regressions.
- `screenshots.js` — light/dark captures at 390 and 1440 for manual inspection.
- `regressions.js` — permanent rendered regressions. **Add one entry per fixed UI finding.**
- `artifacts/` — generated JSON and screenshots, gitignored. Do not commit real member content.

## Adding a regression

Append an object to `tests/playwright/regressions.js`:

```js
{
  id: 'UI-0001',
  route: '/mail/mail/index',
  widths: [320, 390],          // optional; default [390]
  themes: ['light', 'dark'],  // optional; default both
  check: async (page) => {
    // read DOM / computed style / geometry only
    const ok = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2);
    return { ok, detail: 'page has no horizontal overflow' };
  },
}
```

Requirements: deterministic; uses the real rendered page; fails on the pre-fix code and passes after; no external network except the staging app; no mutations; returns a useful `detail`. `smoke.js` runs base checks first, then regressions, and exits non-zero on any failure.

## What to report

A pass reports: routes × widths × themes checked, pass/fail counts, new findings with measured evidence, fixed findings and their regression ids, remaining open/accepted items, and anything not covered. A green smoke run is not a full UI review; it only guards the checks encoded here.
