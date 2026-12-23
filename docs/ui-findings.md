# Modern Theme UI Findings Ledger

Last updated: 2026-12-23 (workflow validation; fix `7001e47`, regression `d4dd074`).

This is the single list of open, accepted, and fixed UI findings for the Modern Theme. Review passes add new rows here before touching code. New reviews do not re-discover items already in this ledger unless a regression test fails.

**Statuses:** `open`, `in-progress`, `fixed`, `accepted`, `not-covered`.
**Severity:** `Critical`, `High`, `Medium`, `Low` (same scale as `ui-defect-review`).
**Evidence:** route, width × theme, selector/box/measurement. One defect per row. Do not delete fixed rows.

## Open findings

| ID | Severity | Status | Surface | Width × theme | Evidence | Regression / test | Commit |
|---|---|---|---|---|---|---|---|
| UI-0002 | Medium | open | Calendar event modal — Select2 combobox | 390×844 and 1280×900, both | Select2 combobox accessible name falls back to the field name; rendered combobox name is unresolved. Source: 2026-12-23 Round 3 review. | — | — |
| UI-0003 | Low | open | Stream post menu toggle | 390×844, dark | Menu toggle shows the grey Bootstrap focus outline instead of the theme focus ring. Source: 2026-12-23 Round 3 review. | — | — |
| UI-0004 | Medium | open | Palettes — dark-mode contrast | 390/1280, dark | Reported dark-mode contrast failures: `rose-pink`, `royal-purple`, `ruby-red`, `slate-gray` on `/dashboard`; `ocean-blue` plus those four on `/spaces`. `sunset-orange` was clean. Re-run axe per palette before changing tokens. Source: 2026-12-23 review log. | — | — |
| UI-0005 | Low | open | Stream reply avatar link | 390×844 | The phone reply avatar link is 28×28 after the square/alignment fix; below the 44×44 touch guideline. Keep the visual or enlarge the hit area via a pseudo-element. Source: commit `e260344` report. | — | — |
| UI-0006 | Medium | open | Mail — New message modal — recipients Select2 Escape | 320×640 (light checked), all widths | While the recipients Select2 dropdown is open, Escape closes neither the dropdown nor the modal (two presses 500 ms apart, `openModals` stays 1, dropdown stays open, focus on the Select2 search field). Plain Escape without the dropdown closes the modal and returns focus to the opener. Source: 2026-12-23 workflow validation. | — | — |
| UI-0007 | Low | open | Mail — New message modal — recipients Select2 ARIA | 320×640, 390×844, 1440×900, both | With the recipients dropdown open, axe reports `aria-required-attr` (combobox `span[aria-label="CreateMessage[recipient][]"]` missing `aria-controls`) and `aria-required-children` (listbox `#select2-createmessage-recipient-results` contains a `[role=alert]` child); the combobox name is the field name `CreateMessage[recipient][]` rather than `Add recipients`. Source: 2026-12-23 workflow validation. | — | — |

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
| UI-0001 | 2026-12-23 | `UI-0001` in `tests/playwright/regressions.js` | `7001e47` (test `d4dd074`) |

- UI-0001 (High, Mail — New message modal, 320×640, both themes): root cause was HumHub's `<form>` wrapper between `.modal-content` and the modal body, which stopped the column flex layout so the footer was clipped below the dialog. After the fix at 320×640 the body scrolls internally (461px visible, 573px content), the footer ends at 616px inside the 616px dialog, Cancel and Send are in the viewport and hit-testable, Attach Files is reachable by scrolling the body, and Escape closes the modal and returns focus to the opener. 390×844 and 1440×900 unchanged.
