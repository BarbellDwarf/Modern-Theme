# Modern Theme — UI Design Contract

Status: living document, opened 2026-12-23. Update only with evidence; the SCSS tokens remain the value source of truth.

## 1. Product and mode

Modern Theme is a self-contained HumHub theme module for community sites. **Mode: Operate** — people come to read, post, comment, message, find people, and manage their community.

The primary audience includes members aged 50+ on phones. The theme should feel calm, contemporary, legible, and confident. Glass depth is texture, not a feature to add everywhere. A page succeeds when the core task is obvious and the next action is reachable.

Non-goals: no new CSS framework, no new design system, no HumHub core edits, no restyling untouched screens, and no redesign disguised as a defect fix.

## 2. Source of truth

- Tokens: `themes/ModernTheme/scss/variables.scss`, `_root.scss`, `_mixins.scss`.
- Build/checklist: `compile-css.php` and `.github/HUMHUB-POST-CHANGE-CHECKLIST.md`.
- Module boundaries: `.github/AGENTS.md` and `.github/instructions/*.md`.
- This file defines the quality bar. If it and the tokens disagree on a value, the tokens win for the value; report the drift and fix this file.

## 3. Tokens at a glance

| Category | Rule |
|---|---|
| Spacing | 4px base grid: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96 px. No new arbitrary gaps when a token fits. Phone content inset is 16px. |
| Type | 12, 14, 16, 18, 20, 24, 30, 36, 48 px. Body copy 16px, line-height 1.5. Metadata 14px where it carries meaning. 12px only for auxiliary text; never below 12px. Do not add page-local font sizes. |
| Radius | 4, 8, 10, 12, 16, 24 px or pill. Use the token nearest the component's intent; no new one-off radii. |
| Elevation | 5 subtle shadow levels plus the inner shadow. Glass blur 12px at 0.8 opacity is the ceiling, not a default for every container. |
| Motion | 150ms fast, 250ms base, 350ms slow with the existing easing. Respect `prefers-reduced-motion`; nothing essential may rely on animation. |
| Breakpoints | 576, 768, 992, 1200, 1400 px. Phone is below 768px; tablet is 768-991px; desktop starts at 992px. Test at least 320, 390, 768, 1024 and 1440px. |

## 4. Colour and themes

- Use semantic CSS variables from `_root.scss`; never hard-code hex/rgb in components. Palette variants are selected through `[data-theme]`.
- Every one of the 12 palettes must pass WCAG 2.1 AA: 4.5:1 for body text, 3:1 for large text and UI parts. This applies in light and dark mode and on the surfaces a token lands on. Check the primary-heavy screens (`/dashboard`, `/spaces`) per palette before changing a token.
- Filled primary controls use white text only on `--color-primary-strong` or darker. Do not use `--color-primary` as a white-text fill.
- Never convey state by colour alone. Every state has text, an icon, or an accessible name.
- Placeholder text is not a label. Disabled, hint, and secondary text are checked explicitly in both themes.

## 5. Layout and responsive rules

- No horizontal page overflow from 320px to 1440px. Tables scroll inside their card, not the document. Labels and controls do not clip.
- The fixed mobile bottom navigation and safe-area handling must not cover a focused input or a required action. Page content keeps bottom clearance for the bar.
- Modals and drawers fit 320×640 and 390×844, or scroll internally with pinned actions. Do not require horizontal scrolling to reach a primary action.
- Phone touch targets are at least 44×44px, except inline prose links. Icon-only actions always have a visible or accessible label.
- Every row of controls shares a baseline; labels stay beside their checkboxes/radios; one-word orphan lines and mid-word breaks are defects when they are caused by the theme.
- A phone fix must not regress desktop (992px and up) or tablet. Re-measure both after any responsive rule change.

## 6. Components, interaction, and states

- Use existing HumHub components and theme tokens before adding a new component or selector. Prefer a shared token/component fix to a page-specific override.
- Focus is always visible and uses the active palette's focus treatment. Tab order follows reading order. Escape closes modals, menus, and drawers; focus returns to the opener.
- Loading, empty, error, disabled, and success states are designed. No raw stack traces, internal IDs, or dead-end empty states.
- Lists, cards, and forms work with real long values (FQDNs, long names, six-figure amounts), not just short fixtures.
- No hover-only actions. Anything available on hover/focus is available on touch.
- Do not introduce new animation or glass effects that ignore reduced motion or contrast.
- `ui-defect-review` holds the detailed checklist (spacing, overflow, stacking, alignment, keyboard, semantics, forms, data, navigation, session, console, performance).

## 7. Definition of done

A UI change is done only when:

1. Its defect or design decision is in `docs/ui-findings.md` with route, width/theme, evidence, severity and status.
2. The fix is at the root cause and keeps the token system intact.
3. A deterministic regression in `tests/playwright/regressions.js` or `smoke.js` fails on the old code and passes on the new code.
4. `npm run test:ui` is green; shared-style changes also pass `npm run test:ui:all` and relevant screenshots.
5. The ledger is updated with the commit and test id; nothing is called fixed without both.
6. No unrelated route or palette was silently changed.

## 8. Evidence and exceptions

- Follow `ui-defect-review` for measurement and the finding report format. "Feels off" is not a finding; a measured gap, box, contrast ratio, hit test, or missing accessible name is.
- If a fix is a visible trade-off (for example a smaller hit target to stop a clipped layout), record the trade-off in the ledger and ask whether to accept it. "Accepted" items are not re-opened without new evidence.
- Screenshots belong under `tests/playwright/artifacts/` (gitignored) when they may contain real member content. Never commit them.
- A fresh review pass starts from the ledger and this contract, not from the previous chat transcript.
