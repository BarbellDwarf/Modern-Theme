# Modern Theme UI Findings Ledger

Last updated: 2026-12-23 (workflow setup at commit `e260344`).

This is the single list of open, accepted, and fixed UI findings for the Modern Theme. Review passes add new rows here before touching code. New reviews do not re-discover items already in this ledger unless a regression test fails.

**Statuses:** `open`, `in-progress`, `fixed`, `accepted`, `not-covered`.
**Severity:** `Critical`, `High`, `Medium`, `Low` (same scale as `ui-defect-review`).
**Evidence:** route, width × theme, selector/box/measurement. One defect per row. Do not delete fixed rows.

## Open findings

| ID | Severity | Status | Surface | Width × theme | Evidence | Regression / test | Commit |
|---|---|---|---|---|---|---|---|
| UI-0001 | High | open | Mail — New message modal (`/mail/mail/index`) | 320×640, both | Action buttons rendered below the fold (y 598–715); a scroll is needed to reach them. Source: 2026-12-23 review log; re-measure before fixing. | — | — |
| UI-0002 | Medium | open | Calendar event modal — Select2 combobox | 390×844 and 1280×900, both | Select2 combobox accessible name falls back to the field name; rendered combobox name is unresolved. Source: 2026-12-23 Round 3 review. | — | — |
| UI-0003 | Low | open | Stream post menu toggle | 390×844, dark | Menu toggle shows the grey Bootstrap focus outline instead of the theme focus ring. Source: 2026-12-23 Round 3 review. | — | — |
| UI-0004 | Medium | open | Palettes — dark-mode contrast | 390/1280, dark | Reported dark-mode contrast failures: `rose-pink`, `royal-purple`, `ruby-red`, `slate-gray` on `/dashboard`; `ocean-blue` plus those four on `/spaces`. `sunset-orange` was clean. Re-run axe per palette before changing tokens. Source: 2026-12-23 review log. | — | — |
| UI-0005 | Low | open | Stream reply avatar link | 390×844 | The phone reply avatar link is 28×28 after the square/alignment fix; below the 44×44 touch guideline. Keep the visual or enlarge the hit area via a pseudo-element. Source: commit `e260344` report. | — | — |

## Accepted (do not re-open without new evidence)

- Inline prose links may be shorter than 44px; this is the documented inline-link exception.
- Leaflet map tiles inside the clipped map pane are an intentional map interaction, not page overflow.
- Fixed mobile bottom navigation crossing inputs while an admin page is unscrolled was previously accepted; re-open only with a focused finding and measurement.

## Not covered yet (coverage gaps, not findings)

- 320×640: Create Space, Invite, Calendar Event, and Delete Confirmation modals were not reached in the last pass.
- Mail composer and comment box with the mobile keyboard open (390×420 simulated viewport).
- Toasts, date picker, and lightbox.
- WebKit/Safari, Firefox, real touch hardware, screen readers.
- Palette contrast beyond `sunset-orange` on the pages named in UI-0004; see UI-0004 for the reported palettes.

## Fixed findings

Fixed rows move here, keep their evidence and regression id, and are never deleted.

| ID | Fixed on | Test | Commit |
|---|---|---|---|
| — | — | — | — |
