# Modern Theme UI Findings Ledger

Last updated: 2026-12-26 (v1.2.12 fixes UI-0151 and adds UI-0182; v1.2.11 fixed UI-0155, UI-0162 and added UI-0180–UI-0181; 29 open findings remain from the fresh v1.2.9 audit UI-0148–UI-0179, see `docs/ui-review-2026-12-26.md`; v1.2.9 fixed all prior deep-dive findings UI-0066–UI-0146; comprehensive audit 2026-12-23 fixed UI-0001–UI-0065).

This is the single list of open, accepted, and fixed UI findings for the Modern Theme. Review passes add new rows here before touching code. New reviews do not re-discover items already in this ledger unless a regression test fails.

**Statuses:** `open`, `in-progress`, `fixed`, `accepted`, `not-covered`.
**Severity:** `Critical`, `High`, `Medium`, `Low` (same scale as `ui-defect-review`).
**Evidence:** route, width × theme, selector/box/measurement. One defect per row. Do not delete fixed rows.

## Open findings

29 open findings from the 2026-12-26 fresh v1.2.9 audit remain — 3 High, 9 Medium, 17 Low. Detail and method: `docs/ui-review-2026-12-26.md`.

| ID | Severity | Status | Surface | Width × theme | Evidence | Regression / test | Commit |
|---|---|---|---|---|---|---|---|
| UI-0148 | High | open | Marketplace — pagination wrapper + count inside orange updates container | 390/1440 × both | `mt2026-marketplace-more` is inside `.container-module-updates` (`rgb(195,73,10)`); count 1.54:1 light / 3.31:1 dark; `marketplacePagination.js` picks the update card grid | — | — |
| UI-0149 | High | open | Marketplace — status badges white 12px on Official/Partner/Featured | all widths × both | Official/Partner white on `rgb(144,161,170)` = 2.67:1; Featured white on `rgb(234,88,12)` = 3.56:1 | — | — |
| UI-0150 | High | open | Sticky Save bar overlaps fixed bottom nav at 768–991px | 768×1024 / 1024×768 light | Bar bottom 1008 overlaps nav 968–1024; Save centre hit-tests `More`; nav z 900 > bar 880; offset only applied ≤767px | — | — |
| UI-0152 | Medium | open | Dark mode Marketplace warning banner full-brightness yellow slab | dark all widths | `.directory-filters-footer-warning` `rgb(255,193,7)` full width (1058×79 desktop, 322×133 phone) on dark page | — | — |
| UI-0153 | Medium | open | Module rows clip action buttons at tablet widths | 768×1024, 1024×768 | Space modules Enabled clipped 45px at 768 / 39px at 1024; admin modules action clipped 8px at 768; wrap only ≤767px | — | — |
| UI-0154 | Medium | open | Theme config tab bar hides Composer on phones | 320/390 | Nav scrollWidth 497 vs 292–362; Composer 5px visible at 390 and 0px at 320; no scroll cue | — | — |
| UI-0156 | Medium | open | Messages phone inbox no accessible H1 | 390 × both | Only H1 `QA 1193 mail` inside hidden `.mt2026-mail-main-col`; visible inbox has no heading | — | — |
| UI-0157 | Medium | open | Space About desktop duplicate “Sidebar” landmarks | 1440 × both | Two visible `aside[aria-label="Sidebar"]` (space nav + right sidebar) fail `landmark-unique` | — | — |
| UI-0158 | Medium | open | E-Mail Summaries at Never leaves space picker active | `/activity/user` | `select[name="MailSummaryForm[limitSpaces][]"]` and select2 search enabled/aria-disabled=false while 14 other controls disabled | — | — |
| UI-0159 | Medium | open | Messenger “Subject” label not associated with radiogroup | `/mail/config` | `#config-titlestatus[role=radiogroup]` has no aria-label/labelledby; label has no for/id | — | — |
| UI-0160 | Medium | open | Space member Role select2 named “Group id” and clips label on phone | 390/1440 | All 14 role comboboxes `aria-label="Group id"`; selected labels Administrators/Moderators clip 34px at 390 | — | — |
| UI-0161 | Medium | open | New message modal Escape closes open attachment dropdown and modal | 1440 both, 390 | One Escape runs Dropdown.hide then Modal.hide; draft lost; expected first Escape closes dropdown only | — | — |
| UI-0163 | Low | open | Calendar empty-month hint truncated at 320 | 320×640 | `.mt2026-calendar-empty` clientWidth 254 / scrollWidth 302; “Add one with th…” clipped by nowrap+ellipsis | — | — |
| UI-0164 | Low | open | Marketplace card footer Install overhangs card panel 8px | all widths | `.card-footer` negative -24px margins inside `.card-panel` overflow hidden; Install right +8px past panel on 23 cards | — | — |
| UI-0165 | Low | open | Dashboard composer placeholder ellipsized at 320 | 320×640 | Placeholder clientWidth 98 / scrollWidth 137; renders “Share som…” | — | — |
| UI-0166 | Low | open | Context switcher dialog lets Tab focus escape behind overlay | 1440 light | After menu items, Tab lands topbar Directory/Calendar while dialog stays visible; no trap/focusout close | — | — |
| UI-0167 | Low | open | Empty `h2.profile` / `h2.space` headings in headers | profile/space both | Empty H2 directly after H1 exposed in heading tree (`empty-heading`) | — | — |
| UI-0168 | Low | open | Empty table headers in admin/member grids | admin user/space, member | Avatar/action `<th>` have no text; axe `empty-table-header` 2–3 nodes per table | — | — |
| UI-0169 | Low | open | Theme palette confirmation drops keyboard focus to body | `/modern-theme/config` | After Apply Cancel, activeElement BODY; confirmation not announced | — | — |
| UI-0170 | Low | open | Message settings checkbox names swallow help paragraph | `/modern-theme/config` | Checkbox names include full help text; help should be aria-describedby | — | — |
| UI-0171 | Low | open | Messenger settings spelling “Seperate restrictions for new users” | `/mail/config` | Visible label misspelling at both widths | — | — |
| UI-0172 | Low | open | `/mail/config` heading says “Messenger Settings” vs Message settings | `/mail/config` | h1/title/intro use Messenger; theme drawer/config use Messages/Message settings | — | — |
| UI-0173 | Low | open | Create Event Start/End Date visually required but no required/aria-required | calendar create | `.field-*.required` shows asterisk; inputs required=false, aria-required=null | — | — |
| UI-0174 | Low | open | Account edit empty disabled Title field with no explanation | `/user/account/edit` | `#profile-title` disabled/readOnly/value empty; only label “Title”, no help/description | — | — |
| UI-0175 | Low | open | Space Security help text not associated with three selects | `/space/manage/security` | Three help paragraphs no id; selects/comboboxes aria-describedby null | — | — |
| UI-0176 | Low | open | Notification settings lock three checkboxes without explanation | `/notification/user`, admin defaults | `mail_web`, `mail_conversation_web`, `space_member_web` checked+disabled with title="" and no description | — | — |
| UI-0177 | Low | open | Marketplace tag filter buttons no aria-pressed | `/marketplace/browse` | Seven tag buttons toggle `.active` only; aria-pressed/current all null | — | — |
| UI-0178 | Low | open | Calendar config Calendars has four identical “Edit” buttons | `/calendar/config/calendars` | Four Edit buttons aria-label="Edit" with no calendar name | — | — |
| UI-0179 | Low | open | Appearance state desyncs between topbar and account menu | `/dashboard` | Topbar Light leaves account clones on Default; account Dark leaves all topbar items inactive | — | — |

## Accepted (do not re-open without new evidence)

- Inline prose links may be shorter than 44px; this is the documented inline-link exception.
- Leaflet map tiles inside the clipped map pane are an intentional map interaction, not page overflow.
- Fixed mobile bottom navigation crossing inputs while an admin page is unscrolled was previously accepted; re-open only with a focused finding and measurement.

## Not covered yet (coverage gaps, not findings)

- Verified 2026-12-25 on staging: 320×640 Create Space modal (fits, no overflow), calendar "Choose target calendar" step and full Create Event form (fits 320 after Next: dialog l=0 r=320, no horizontal overflow), Delete confirmation modal ("Delete content?", cancel path), date picker (fixed: UI-0062), toast (share button → "Link copied", fully in view at 390×844), comment box with the viewport resized to 460px (composer sticks; after scrollIntoView fully in view), palette contrast across all 12 palettes on `/mail/mail/index` and `/dashboard` light+dark (48/48 axe color-contrast clean after UI-0061), WebKit and Firefox smoke (key routes 390/1440 light+dark: no horizontal overflow, no console errors, h1 present).
- Still not covered: the space Invite modal (no Invite control is rendered for the QA account on `/s/gracebaptist/space/manage/member`); lightbox (no content images exist on the tested routes); real touch hardware and screen-reader/live-AT passes.
- Remaining audit noise accepted as-is: 6 clipped admin select2 labels on `/admin/setting/design` phone (text ellipsis in select2), 120 heading-level skips (h1 → h4 section headings across HumHub core templates).
- 2026-12-23 comprehensive audit gaps: persisting submit/save/send/delete/reset actions, screen readers and live AT, WebKit/Firefox/real touch/mobile keyboard, guest and non-admin permission states, offline/API failures except calendar delays, visual review of 36 of 46 routes and all 11 non-staging palettes, 320/768/1024 full-route sweeps, delete/invite modals on phone, toasts, date pickers, lightboxes, Select2 selection, hover and motion states, deeper performance profiling. Full list in `docs/ui-audit-2026-12-23.md`.

## Fixed findings

Fixed rows move here, keep their evidence and regression id, and are never deleted.

| ID | Fixed on | Test | Commit |
|---|---|---|---|
| UI-0001 | 2026-12-23 | `UI-0001` in `tests/playwright/regressions.js` | `7001e47` (test `d4dd074`) |
| UI-0002 | 2026-12-23 | `UI-0002` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0006 | 2026-12-23 | `UI-0006` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0007 | 2026-12-23 | `UI-0007` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0008 | 2026-12-23 | `UI-0008` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0009 | 2026-12-23 | `UI-0009` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0014 | 2026-12-23 | `UI-0014` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0016 | 2026-12-23 | `UI-0016` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0017 | 2026-12-23 | `UI-0017` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0021 | 2026-12-23 | `UI-0021` in `tests/playwright/regressions.js` | `3b7a4af` (test `0c3fd32`) |
| UI-0005 | 2026-12-23 | `UI-0005` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0010 | 2026-12-23 | `UI-0010` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0011 | 2026-12-23 | `UI-0011` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0012 | 2026-12-23 | `UI-0012` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0013 | 2026-12-23 | `UI-0013` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0033 | 2026-12-23 | `UI-0033` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0036 | 2026-12-23 | `UI-0036` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0037 | 2026-12-23 | `UI-0037` in `tests/playwright/regressions.js` | `907593a` (test `cd9dcce`) |
| UI-0003 | 2026-12-23 | `UI-0003` in `tests/playwright/regressions.js` | `095040a` (test `aa7294e`) |
| UI-0015 | 2026-12-23 | `UI-0015` in `tests/playwright/regressions.js` | `095040a` (test `aa7294e`) |
| UI-0018 | 2026-12-23 | `UI-0018` in `tests/playwright/regressions.js` | `095040a` (test `aa7294e`) |
| UI-0019 | 2026-12-23 | `UI-0019` in `tests/playwright/regressions.js` | `095040a` (test `aa7294e`) |
| UI-0020 | 2026-12-23 | `UI-0020` in `tests/playwright/regressions.js` | `095040a` (test `aa7294e`) |
| UI-0025 | 2026-12-23 | `UI-0025` in `tests/playwright/regressions.js` | `095040a` (test `aa7294e`) |
| UI-0022 | 2026-12-23 | `UI-0022` in `tests/playwright/regressions.js` | `3ba4a13` (test `18b0d21`) |
| UI-0023 | 2026-12-23 | `UI-0023` in `tests/playwright/regressions.js` | `3ba4a13` (test `18b0d21`) |
| UI-0024 | 2026-12-23 | `UI-0024` in `tests/playwright/regressions.js` | `3ba4a13` (test `18b0d21`) |
| UI-0026 | 2026-12-23 | `UI-0026` in `tests/playwright/regressions.js` | `3ba4a13` (test `18b0d21`) |
| UI-0027 | 2026-12-23 | `UI-0027` in `tests/playwright/regressions.js` | `3ba4a13` (test `18b0d21`) |
| UI-0004 | 2026-12-23 | `UI-0004` in `tests/playwright/regressions.js` | `5b1b975` (test `d071b70`) |
| UI-0031 | 2026-12-23 | `UI-0031` in `tests/playwright/regressions.js` | `5b1b975` (test `d071b70`) |
| UI-0032 | 2026-12-23 | `UI-0032` in `tests/playwright/regressions.js` | `5b1b975` (test `d071b70`) |
| UI-0034 | 2026-12-23 | `UI-0034` in `tests/playwright/regressions.js` | `e2f5bc5` (test `41380ed`) |
| UI-0035 | 2026-12-23 | `UI-0035` in `tests/playwright/regressions.js` | `e2f5bc5` (test `41380ed`) |
| UI-0028 | 2026-12-23 | `UI-0028`, `UI-0028-routes` in `tests/playwright/regressions.js` | `606dc4a` (test `3f483b2`) |
| UI-0030 | 2026-12-23 | `UI-0030`, `UI-0030-about` in `tests/playwright/regressions.js` | `606dc4a` (test `3f483b2`) |
| UI-0029 | 2026-12-23 | `UI-0029` in `tests/playwright/regressions.js` | `e5b250e` (ops: staging nginx gzip; no module source change) |
| UI-0038 | 2026-12-24 | `UI-0038` in `tests/playwright/regressions.js` | `6ff764d` (test `edf1388`) |
| UI-0039 | 2026-12-24 | `UI-0039` in `tests/playwright/regressions.js` | `3571660` (test `0bf4c2f`) |
| UI-0040 | 2026-12-24 | `UI-0040` in `tests/playwright/regressions.js` | `3571660` (test `0bf4c2f`) |
| UI-0041 | 2026-12-24 | `UI-0041` in `tests/playwright/regressions.js` | `b207261` (test `e709ae6`) |
| UI-0042 | 2026-12-24 | `UI-0042` in `tests/playwright/regressions.js` | `7e4d385` (test `62b8718`) |
| UI-0043 | 2026-12-24 | `UI-0043` in `tests/playwright/regressions.js` | `1844bd7` (test `183525f`) |
| UI-0044 | 2026-12-24 | `UI-0044` in `tests/playwright/regressions.js` | `1844bd7` (test `183525f`) |
| UI-0045 | 2026-12-24 | `UI-0045` in `tests/playwright/regressions.js` | `1844bd7` (test `183525f`) |
| UI-0046 | 2026-12-24 | `UI-0046` in `tests/playwright/regressions.js` | `7fcf17a` `dd50d86` (test `183525f`) |
| UI-0047 | 2026-12-24 | `UI-0047` in `tests/playwright/regressions.js` | `8dadf8f` `0ae1c1d` (test `ae174cc`) |
| UI-0048 | 2026-12-24 | `UI-0048` in `tests/playwright/regressions.js` | `8dadf8f` (test `ae174cc`) |
| UI-0049 | 2026-12-24 | `UI-0049` in `tests/playwright/regressions.js` | `8dadf8f` (test `ae174cc`) |
| UI-0050 | 2026-12-24 | `UI-0050` in `tests/playwright/regressions.js` | `8dadf8f` (test `ae174cc`) |
| UI-0051 | 2026-12-24 | `UI-0051` in `tests/playwright/regressions.js` | `8bced16` `8e926e6` `c09f414` (tests `e627251` `fe7b8e0` `7894ad4`) |
| UI-0052 | 2026-12-25 | `UI-0052` in `tests/playwright/regressions.js` | `cfb84e2` |
| UI-0053 | 2026-12-25 | `UI-0053` in `tests/playwright/regressions.js` | `cfb84e2` |
| UI-0054 | 2026-12-25 | `UI-0054` in `tests/playwright/regressions.js` | `e0090e9` |
| UI-0055 | 2026-12-25 | `UI-0055` in `tests/playwright/regressions.js` | `a1dfd21` |
| UI-0056 | 2026-12-25 | `UI-0056` in `tests/playwright/regressions.js` | `e0090e9` |
| UI-0057 | 2026-12-25 | `UI-0057` in `tests/playwright/regressions.js` | `09d790f` |
| UI-0058 | 2026-12-25 | `UI-0058` in `tests/playwright/regressions.js` | `09d790f` |
| UI-0059 | 2026-12-25 | `UI-0059` in `tests/playwright/regressions.js` | `09d790f` |
| UI-0060 | 2026-12-25 | `UI-0060` in `tests/playwright/regressions.js` | `25d6bff` |
| UI-0061 | 2026-12-25 | `UI-0059` in `tests/playwright/regressions.js` | `30d0f0f` |
| UI-0062 | 2026-12-25 | `UI-0062` in `tests/playwright/regressions.js` | `897a451` |
| UI-0064 | 2026-12-25 | `UI-0064` in `tests/playwright/regressions.js` | `3a09765` |
| UI-0065 | 2026-12-25 | `UI-0065` in `tests/playwright/regressions.js` | `0d82bfb` (test `0c15b5b`) |
| UI-0066 | 2026-12-25 | `UI-0066` in `tests/playwright/regressions.js` | `06eee0a` |
| UI-0067 | 2026-12-25 | `UI-0067` in `tests/playwright/regressions.js` | `36dfb79` |
| UI-0068 | 2026-12-25 | `UI-0068` in `tests/playwright/regressions.js` | `2553a13` |
| UI-0069 | 2026-12-25 | `UI-0069` in `tests/playwright/regressions.js` | `ba8ccf8` |
| UI-0074 | 2026-12-25 | `UI-0074` in `tests/playwright/regressions.js` | `07d0963` |
| UI-0075 | 2026-12-25 | `UI-0075` in `tests/playwright/regressions.js` | `ffa9877` |
| UI-0087 | 2026-12-25 | `UI-0087` in `tests/playwright/regressions.js` | `ebd0fa0` |
| UI-0088 | 2026-12-25 | `UI-0088` in `tests/playwright/regressions.js` | `c1e1bcd` |
| UI-0095 | 2026-12-25 | `UI-0095` in `tests/playwright/regressions.js` | `8779024` |
| UI-0104 | 2026-12-25 | `UI-0104` in `tests/playwright/regressions.js` | `fbdc8a5` |
| UI-0105 | 2026-12-25 | `UI-0105` in `tests/playwright/regressions.js` | `13ae901` |
| UI-0106 | 2026-12-25 | `UI-0106` in `tests/playwright/regressions.js` | `9031e87` |
| UI-0116 | 2026-12-25 | `UI-0116` in `tests/playwright/regressions.js` | `65c188f` |
| UI-0125 | 2026-12-25 | `UI-0125` in `tests/playwright/regressions.js` | `c810ff6` |
| UI-0126 | 2026-12-25 | `UI-0126` in `tests/playwright/regressions.js` | `14c6ce3` |
| UI-0132 | 2026-12-25 | `UI-0132` in `tests/playwright/regressions.js` | `b8acbcb` |
| UI-0070 | 2026-12-25 | `UI-0070` in `tests/playwright/regressions.js` | `b362be2` |
| UI-0071 | 2026-12-25 | `UI-0071` in `tests/playwright/regressions.js` | `fc1f99d` |
| UI-0072 | 2026-12-25 | `UI-0072` in `tests/playwright/regressions.js` | `dce84ba` |
| UI-0073 | 2026-12-25 | `UI-0073` in `tests/playwright/regressions.js` | `ca6c8b5` |
| UI-0076 | 2026-12-25 | `UI-0076` in `tests/playwright/regressions.js` | `ba90000` |
| UI-0077 | 2026-12-25 | `UI-0077` in `tests/playwright/regressions.js` | `0438721` |
| UI-0078 | 2026-12-25 | `UI-0078` in `tests/playwright/regressions.js` | `47cf1c7` |
| UI-0079 | 2026-12-25 | `UI-0079` in `tests/playwright/regressions.js` | `5337070` |
| UI-0080 | 2026-12-25 | `UI-0080` in `tests/playwright/regressions.js` | `0e21062` |
| UI-0081 | 2026-12-25 | `UI-0081` in `tests/playwright/regressions.js` | `1443a38` |
| UI-0082 | 2026-12-25 | `UI-0082` in `tests/playwright/regressions.js` | `f340f0e` |
| UI-0083 | 2026-12-25 | `UI-0083` in `tests/playwright/regressions.js` | `7a7382e` |
| UI-0084 | 2026-12-25 | `UI-0084` in `tests/playwright/regressions.js` | `62b12eb` |
| UI-0085 | 2026-12-25 | `UI-0085` in `tests/playwright/regressions.js` | `5ee51a0` |
| UI-0086 | 2026-12-25 | `UI-0086` in `tests/playwright/regressions.js` | `e53cabf` |
| UI-0089 | 2026-12-25 | `UI-0089` in `tests/playwright/regressions.js` | `55946ca` |
| UI-0090 | 2026-12-25 | `UI-0090` in `tests/playwright/regressions.js` | `65bf699` |
| UI-0091 | 2026-12-25 | `UI-0091` in `tests/playwright/regressions.js` | `7fd6492` |
| UI-0092 | 2026-12-25 | `UI-0092` in `tests/playwright/regressions.js` | `bfd3a81` |
| UI-0093 | 2026-12-25 | `UI-0093` in `tests/playwright/regressions.js` | `988238a` |
| UI-0094 | 2026-12-25 | `UI-0094` in `tests/playwright/regressions.js` | `a981889` |
| UI-0096 | 2026-12-25 | `UI-0096` in `tests/playwright/regressions.js` | `5a6b1fc` |
| UI-0097 | 2026-12-25 | `UI-0097` in `tests/playwright/regressions.js` | `52069de` |
| UI-0098 | 2026-12-25 | `UI-0098` in `tests/playwright/regressions.js` | `1a99022` |
| UI-0099 | 2026-12-25 | `UI-0099` in `tests/playwright/regressions.js` | `9afca7b` |
| UI-0100 | 2026-12-25 | `UI-0100` in `tests/playwright/regressions.js` | `062fcff` |
| UI-0101 | 2026-12-25 | `UI-0101` in `tests/playwright/regressions.js` | `032c970` |
| UI-0102 | 2026-12-25 | `UI-0102` in `tests/playwright/regressions.js` | `cf79c9a` |
| UI-0103 | 2026-12-25 | `UI-0103` in `tests/playwright/regressions.js` | `8b21bb9` |
| UI-0107 | 2026-12-25 | `UI-0107` in `tests/playwright/regressions.js` | `3bfaeee` |
| UI-0108 | 2026-12-25 | `UI-0108` in `tests/playwright/regressions.js` | `1cb6a5f` |
| UI-0109 | 2026-12-25 | `UI-0109` in `tests/playwright/regressions.js` | `9566d8e` |
| UI-0110 | 2026-12-25 | `UI-0110` in `tests/playwright/regressions.js` | `dc02505` |
| UI-0111 | 2026-12-25 | `UI-0111` in `tests/playwright/regressions.js` | `809fece` |
| UI-0112 | 2026-12-25 | `UI-0112` in `tests/playwright/regressions.js` | `cd776b6` |
| UI-0113 | 2026-12-25 | `UI-0113` in `tests/playwright/regressions.js` | `01721c5` |
| UI-0114 | 2026-12-25 | `UI-0114` in `tests/playwright/regressions.js` | `9cc9fee` |
| UI-0115 | 2026-12-25 | `UI-0115` in `tests/playwright/regressions.js` | `aef5286` |
| UI-0117 | 2026-12-25 | `UI-0117` in `tests/playwright/regressions.js` | `2a5534c` |
| UI-0118 | 2026-12-25 | `UI-0118` in `tests/playwright/regressions.js` | `40cead2` |
| UI-0119 | 2026-12-25 | `UI-0119` in `tests/playwright/regressions.js` | `2a26a08` |
| UI-0120 | 2026-12-25 | `UI-0120` in `tests/playwright/regressions.js` | `cad1179` |
| UI-0121 | 2026-12-25 | `UI-0121` in `tests/playwright/regressions.js` | `09f1831` |
| UI-0122 | 2026-12-25 | `UI-0122` in `tests/playwright/regressions.js` | `f15381a` |
| UI-0123 | 2026-12-25 | `UI-0123` in `tests/playwright/regressions.js` | `d5b1c73` |
| UI-0124 | 2026-12-25 | `UI-0124` in `tests/playwright/regressions.js` | `e92f511` |
| UI-0127 | 2026-12-25 | `UI-0127` in `tests/playwright/regressions.js` | `8a02df1` |
| UI-0128 | 2026-12-25 | `UI-0128` in `tests/playwright/regressions.js` | `312162b` |
| UI-0129 | 2026-12-25 | `UI-0129` in `tests/playwright/regressions.js` | `1422acf` |
| UI-0130 | 2026-12-25 | `UI-0130` in `tests/playwright/regressions.js` | `8a02df1` |
| UI-0131 | 2026-12-25 | `UI-0131` in `tests/playwright/regressions.js` | `c323a14` |
| UI-0133 | 2026-12-25 | `UI-0133` in `tests/playwright/regressions.js` | `b6a64bb` |
| UI-0134 | 2026-12-25 | `UI-0134` in `tests/playwright/regressions.js` | `bd601da` |
| UI-0135 | 2026-12-25 | `UI-0135` in `tests/playwright/regressions.js` | `d3ead89` |
| UI-0136 | 2026-12-25 | `UI-0136` in `tests/playwright/regressions.js` | `266a209` |
| UI-0137 | 2026-12-25 | `UI-0137` in `tests/playwright/regressions.js` | `784ee55` |
| UI-0138 | 2026-12-25 | `UI-0138` in `tests/playwright/regressions.js` | `d63b9e6` |
| UI-0139 | 2026-12-25 | `UI-0139` in `tests/playwright/regressions.js` | `7fd6492` |
| UI-0140 | 2026-12-25 | `UI-0140` in `tests/playwright/regressions.js` | `7fd6492` |
| UI-0141 | 2026-12-25 | `UI-0141` in `tests/playwright/regressions.js` | `fb13f7d` |
| UI-0142 | 2026-12-25 | `UI-0142` in `tests/playwright/regressions.js` | `0617ba2` |
| UI-0143 | 2026-12-25 | `UI-0143` in `tests/playwright/regressions.js` | `7cb94f1` |
| UI-0144 | 2026-12-25 | `UI-0144` in `tests/playwright/regressions.js` | `fc31c73` |
| UI-0145 | 2026-12-25 | `UI-0145` in `tests/playwright/regressions.js` | `bfc210c` |
| UI-0146 | 2026-12-25 | `UI-0146` in `tests/playwright/regressions.js` | `9843909` |
| UI-0147 | 2026-12-26 | `UI-0147` in `tests/playwright/regressions.js` | `e807df7` |
| UI-0155 | 2026-12-26 | `UI-0155` in `tests/playwright/regressions.js` | `19fa913` |
| UI-0162 | 2026-12-26 | `UI-0162` in `tests/playwright/regressions.js` | `f4a90b8`, `6976db3` |
| UI-0180 | 2026-12-26 | `UI-0180` in `tests/playwright/regressions.js` | `7fc1e83` |
| UI-0181 | 2026-12-26 | `UI-0181` in `tests/playwright/regressions.js` | `36b9cee` |
| UI-0151 | 2026-12-26 | `UI-0151` in `tests/playwright/regressions.js` | `9944c4e` |
| UI-0182 | 2026-12-26 | `UI-0182` in `tests/playwright/regressions.js` | `2024bc2` |

- UI-0001 (High, Mail — New message modal, 320×640, both themes): root cause was HumHub's `<form>` wrapper between `.modal-content` and the modal body, which stopped the column flex layout so the footer was clipped below the dialog. After the fix at 320×640 the body scrolls internally (461px visible, 573px content), the footer ends at 616px inside the 616px dialog, Cancel and Send are in the viewport and hit-testable, Attach Files is reachable by scrolling the body, and Escape closes the modal and returns focus to the opener. 390×844 and 1440×900 unchanged.
- UI-0005 (Low, Stream reply avatar link, 390×844): reply avatar stays 28×28 visual; an `::after` hit area at -8px gives 44×44 hit coverage with no overlap against visible comment actions. Live: all 9 sampled hit points resolve to the avatar link, no overflow. Regression `UI-0005`.
- UI-0010 (Low, Top bar context switcher label clipped, 1024×900 both): removed the 72px label cap and 150px button cap in the 992-1199px fit block. Live: `Grace Baptist Church` label 134/134 scroll/client width both themes, no overflow; 390/1440 unchanged. Regression `UI-0010`.
- UI-0011 (Low, Space settings Name label offset, 390/1440 both): shifted the outer Name label 62px to align with the input column after the color swatch. Live: label/input deltas 0px at 390 light and 1440 light, -1px dark, no overflow. Regression `UI-0011`.
- UI-0012 (Low, Stream/comment phone action controls): set phone comment row and reaction trigger controls to at least 44×44. Live: 6 visible controls at 390 and 320, all at least 44px tall and wide, including Hide 1 reply, React, and Reply, no overflow. Regression `UI-0012`.
- UI-0013 (Medium, People invite hidden on phone): added a mobile-only invite trigger outside the hidden People panel with a 44px target; desktop trigger unchanged. Live at 390/320: 149.05×44, center hit test passes, click opens the invite modal; at 1440: 142.05×36 visible, mobile trigger hidden. Regression `UI-0013`.
- UI-0033 (Medium, Mail selected conversation invisible in light): raised light selected selector specificity to beat the base transparent rule and added dark `.active` coverage. Live selected background light `color(srgb 0.992588 0.941059 0.914235)` and dark `rgba(251,146,60,0.14)` against transparent inactive rows; text remains readable. Regression `UI-0033`.
- UI-0036 (Low, Profile key/value block centred in wide card): desktop profile row left-aligned to the card content inset, leaving content-driven side columns untouched. Live 1440 light/dark: pane left 474, label left 474, delta 0, text-align left; 390 unchanged. Regression `UI-0036`.
- UI-0037 (Low, Stream footer comment control phone/desktop mismatch): shared the comment pill and speech-bubble icon base across widths/themes while keeping reaction count adjacent. Live 390/1440 both themes: pill height 44, radius 999px, padding 0 10px, border 1px, FontAwesome icon, comment-to-react gap 14px, count gap 10px phone and 9px desktop. Regression `UI-0037`.
- UI-0003 (Low, Stream post menu toggle, 390 dark): replaced the grey Bootstrap focus outline with the themed 3px focus ring, no box-shadow; live dark 390 menu toggle outline `3px solid color(srgb 0.858824 0.571765 0.423529)`, adjacent surface contrast 5.8:1, box-shadow none; light 4.91:1. Regression `UI-0003`.
- UI-0015 (Medium, skip link target): theme layout and guest login layout wrap `#layout-content` in one `<main id="main-content" tabindex="-1">`, keeping topbar, powered footer and sheet chrome outside; skip link activation and hash navigation focus the main landmark. Live dashboard 390/1440: mainCount 1, `#layout-content` inside main, topbar outside, Enter sets activeElement `main-content`, hash `#main-content`; guest login has one main with `#layout-content` inside and `.powered` outside. Regression `UI-0015`.
- UI-0018 (Medium, focus indicators): added a shared `--color-focus-ring` token (light primary-strong, dark 60% primary-strong + white), high-specificity single 3px outline rules with no box-shadow, Select2 selection rings, and pointer-modality suppression. Live both themes at 390/1440: checkbox, button, link, admin input, Select2 single/multi and calendar title outline style solid, width 3px, box-shadow none; adjacent-surface contrast light 4.7-4.91:1, dark 4.11-7.08:1; mouse-only activation outline none and keyboard clears the pointer class. Regression `UI-0018`.
- UI-0019 (Medium, heading outline): `ariaPolish.js` now marks and removes the generated sr-only H1 when a real H1 exists, includes sr-only and visible modal headings in DOM order, uses the real H1 as baseline and demotes duplicate top-level headings. Live `/dashboard`, `/spaces`, `/marketplace/browse`, `/mail/mail/index`, mail compose and calendar modals: exactly one level 1, maximum forward jump 1, `/mail/mail/index` has one H1 and its real H1 is level 1; mail modal title H5 effective level 2, calendar modal title H5 effective level 3. Regression `UI-0019`.
- UI-0020 (Low, mobile bottom sheets): both sheets declare `aria-modal="true"`; open marks background siblings inert without inerting the active sheet, close/Escape clears inert and restores trigger focus. Live 390: `#mobile-spaces-sheet` and `#mobile-more-sheet` open with aria-modal true, sheet not inert, 13 background nodes inert including main/topbar; Escape closes, inert count 0, focus returns to each trigger. Regression `UI-0020`.
- UI-0025 (Medium, visible labels, required cues and help): `ariaPolish.js` adds visible associated labels, required markers and `aria-describedby` help for mail compose recipient/subject/message, People invite email, admin user/space search and selects, member search/group, topic add/visibility and mail tag/search. Live 320/390/1440: every target label visible and associated, left delta 0, no overflow; required cues/aria-required on recipients, message, invite email and topic name; invite and topic visibility help describedby present; Select2 names use label text (`Recipients`, `Status`, `Visibility`, `Group`). Regression `UI-0025`.

- UI-0022 (Medium, date/time presentation and timezones): `Events.php` passes the site `serverTimeZone` setting to `copyPolish.js`; `normaliseTimes` now formats every `time[datetime]` with `Intl.DateTimeFormat` in that site timezone and writes the same absolute label with short timezone abbreviation to `title` and `aria-label`. Mail widget view overrides add truthful ISO `datetime` plus absolute title/aria to list rows, date badges and entry times, using medium dates in the list, short times with zone in conversation entries and keeping relative Today/Yesterday badge wording. The admin user list override renders Last login as a `<time>` with raw HTML formatting. Live: dashboard 26 time elements matched in Chicago and a Tokyo browser with `CST`/`CDT` suffixes; mail list 3 rows and conversation badges/entries had valid datetimes and absolute titles; admin user list 13 Last login cells rendered valid `<time>` elements. Regression `UI-0022`.
- UI-0023 (Medium, unsaved-changes guard): `unsavedGuard.js` now captures a per-form baseline for text inputs, selects, checkboxes, radios, textareas, contenteditable editors and files and compares current values against it; only acknowledged forms are synced, unchanged or reverted forms clear the core state, and changed forms keep it armed. Theme config forms opt into `acknowledgeForm`, and `mail/config` raw form is opted in through the core addition. Live: editing `#basicsettingsform-name`, `#space-name`, mail restriction, advanced textarea and `#peopleNavLabel` each set state to draft and a `beforeunload` event returned the unsaved-changes message; reverting each cleared state and `beforeunload`; untouched People search stayed disarmed. Regression `UI-0023`.
- UI-0024 (Medium, People phone search overlay): the People empty state adds a phone-only visible `Reset filters` link to `/people`, and `peopleFocusGuard.js` prefills the overlay keyword from the active URL query and retains it across close/reopen. Live at 390 and 320: the reset was visible and restored 13 cards with no results message after navigating to `/people`; overlay reopened with `zzzz-nope-987`; desktop kept its original reset visible and the extra phone link hidden. Regression `UI-0024`.
- UI-0026 (Medium, calendar loading/failure states): `calendarPolish.js` suppresses the empty notice while the calendar loader or a load request is active or a load error is shown, listens for calendar load AJAX errors to clear the loader and render a `role="alert"` error with a Retry action, keeps the full next-action copy on phones, and moves the create button into the phone header beside Today. Live at 1440, 390 and 320: 2.5 s delayed load showed the loader with no empty notice; loaded state kept `No events this month. Add one with the + button.`; aborted next-month request cleared the loader and showed the error with no empty notice; Retry restored the calendar; at 320 the create button sat at y 239 inside the 640px viewport. Regression `UI-0026`.
- UI-0027 (Low, admin zero-result grids): `adminPolish.js` adds a visible `Reset filters` link to filtered empty `/admin/user/list` and `/admin/space` GridView states, targeting each form's action URL. Live at 390 and 1440: the link was visible on both grids and clicking it loaded `/admin/user/list` with 14 rows and `/admin/space` with 2 rows, with no empty state remaining. Regression `UI-0027`.
- UI-0004 (Medium, palette contrast): dark accent text used `--color-primary-light` (75% primary, 25% white), which failed AA on `#1e293b` for ocean-blue, royal-purple, slate-gray, rose-pink, cobalt-navy and ruby-red; light `--color-primary-strong` failed 4.5:1 on `#f9fafb` for the powered link in forest-green, sunset-orange, rose-pink, teal-cyan, midnight-dark, warm-amber and lavender. Added the semantic `--color-text-accent` token (`--color-primary-strong` in light, `color-mix(primary 45%, white)` in dark) and darkened those seven light `--color-primary-strong` values to the smallest passing step while keeping each hue. Live axe sweep at 1440 in both themes on `/dashboard` and `/spaces`: 0 color-contrast violations for all 12 palettes. Before: light powered 4.32-4.39 on failing palettes, dark accent 3.46-4.45 on `#1e293b`; after: light powered 4.53-7.58, dark accent 6.38-8.87 on `#1e293b` (powered dark 8.28 on `#0f172a`; dark card details 9.85; light details 6.10). Regression `UI-0004`.
- UI-0031 (Medium, primary action fills and calendar toggle): `.btn-accent` mapped to `--color-accent-strong` while `.btn-primary` mapped to `--color-primary-strong`, producing two primary fills; the active calendar view button also reused the filled primary style. Mapped `.btn-accent` to `--color-primary-strong`/hover so every primary action shares one fill, and changed active FullCalendar view buttons to a tinted selected state with primary border and accent text while keeping `aria-pressed`. Live both themes: Create Space, Invite new people, New message, calendar create, Save and dashboard Post all compute `rgb(195, 73, 10)` with white text; calendar create stays `rgb(195, 73, 10)` while active Month computes tinted `color(srgb 0.990118 0.921412 0.885647)` in light and `color(srgb 0.161882 0.120784 0.150588)` in dark, border `rgb(195, 73, 10)`, accent text and `aria-pressed="true"`. Regression `UI-0031`.
- UI-0032 (Medium, dark roles and space card surfaces): dark generic link rules turned post authors blue `#7cb4f8` and dark accent overrides turned muted space links orange, while space card banner/panel surfaces stayed at core `#cfcfcf` and `#222222`. Author links now use `--color-text-accent` in both themes, muted space links stay on `--color-text-muted` in both themes, and space card banner/panel/profile banner use surface tokens. Live both themes at 1440: authors match accent (light `rgb(195, 73, 10)`, dark `color(srgb 0.962941 0.705294 0.571176)`, not `#7cb4f8`); space links match muted (`rgb(99, 107, 120)` light, `rgb(163, 177, 196)` dark); `/spaces` card/panel/banner light `#ffffff`/`#ffffff`/`rgb(249, 250, 251)` and dark all `rgb(30, 41, 59)`; profile banner matches tertiary (`rgb(243, 244, 246)` light, `rgb(51, 65, 85)` dark). Regression `UI-0032`.
- UI-0034 (Medium, top bar icons, Messages and context pill): top-bar icons shared two colour systems, the unlabelled notification extra left an envelope beside Messages, the context pill fell back to Dashboard on mail and calendar while People disagreed with the active Directory nav, and the active nav link carried `active active`. Unified inactive top-bar icons and actions on `--color-text-primary`, made the active nav use `--color-primary-strong` with a primary tint, hid the duplicate unlabelled mail extra at desktop widths while keeping account-menu access on phones, deduplicated active nav classes, mapped mail/calendar/people context detection and labels on server and client (Messages, Calendar, Directory), and kept one active marker. Live at 1440 light and dark: one `nav-link active` with `aria-current="page"` on each route, pill matched nav (Directory, Messages, Calendar), inactive icons one colour and active icon primary-strong, duplicate mail count 0, no overflow; phone 390 no overflow and one uniform icon colour. Regression `UI-0034`.
- UI-0035 (Medium, off-scale typography and 12px floor): source partials used raw off-scale px sizes and the rem-based `--font-size-*` tokens shrank under HumHub's 14px root, leaving mail timestamps at 10.5px. Normalized scoped `scss/humhub/**` font sizes onto the DESIGN.md token scale, converted direct SCSS font size uses to the CSS token, and set the root `--font-size-*` tokens to the DESIGN px scale (12, 14, 16, 18, 20, 24, 30, 36, 48px) while keeping Bootstrap's SCSS `$font-size-*` vars in rem. Live at 390 and 1440 light and dark: mail bubble timestamps 12px, mail content 16px, stream body 16px, stream metadata 12px, body 14px desktop and 18px phone, desktop nav 14px, no overflow; source scan reports no raw px outside the scale or below 12px. Regression `UI-0035`.
- UI-0028 (Low, page titles and H1 identity): `pageIdentity.js` derives route labels from rendered headings, active admin tabs or top-nav labels with route-prefix fallback, rewrites only site-name-only or generic `Administration` titles while preserving notification count prefix, site-name suffix and meaningful existing titles, and updates or creates one matching sr-only H1 without duplicating an existing real H1; it also reapplies after HumHub's notification title resets. Live at 390 and 1440: all 19 affected routes show route-specific titles and matching H1 labels, `/mail/mail/index` keeps its conversation H1 and gets a `Messages` title, and existing meaningful titles on dashboard, account, admin, space and profile routes are unchanged. Regression `UI-0028-routes`.
- UI-0030 (Low, active navigation state): `spacePolish.js` surfaces an About item in the visible `#space-main-menu` on `/s/<space>/about`, marks it active with `aria-current="page"` and clears duplicate markers while leaving Stream and Calendar intact; module config routes continue to mark Modules active with `aria-current="page"`. Live at 390 and 1440 light and dark: About is visible and the only active/current space-menu marker, no overflow, and `/modern-theme/config`, `/mail/config` and `/calendar/config` keep Modules active. Regression `UI-0030-about`.
- UI-0029 (Medium, asset compression): staging vhost now enables `gzip_types` and `gzip_proxied any` for the proxied site; live `/assets/1684a723/resources/css/theme.css` returns `Content-Encoding: gzip` and `Vary: Accept-Encoding`, with 117,768 compressed bytes versus 864,169 identity bytes. Production is behind Cloudflare and already serves `br` compression; the staging fix closes the measured audit environment. Regression `UI-0029` compares identity and compressed responses and requires a gzip/br encoding below 50% of the identity size.
- UI-0038 (High, mobile bottom navigation labels clipped by safe-area padding): with a simulated 34px bottom safe area at 390×844, the nav was 56px tall and `_modal.scss` added `padding-bottom` of 34px, shrinking its content box to 22px; the 44px min-height items overflowed and `.nav-label` flex-shrunk to 9px high for 17px of text. The base bar now uses `bottom: 0`, `height: calc(56px + env(safe-area-inset-bottom))` with safe-area padding inside a border-box, and labels/icons use `flex: 0 0 auto`; the global modal padding on the nav is removed, mail keeps a flush bar at the same 56px content height, and the safe-area `body::after` sits below the nav. Live at 390×844 with bottom inset 34px (light/dark): nav 90px tall with 34px padding, labels 17px client/scroll height, text bottoms 803.6 inside label boxes ending 804.4 and nav content ending 810; screenshot shows all five labels fully above the safe-area fill. Regression `UI-0038` (CDP safe-area override at 390 both themes).
- UI-0039 (High, Mail — Edit/New message modal rich-text toolbar, 390×844 and 320×640, both themes): the phone block forced `.modal.show .ProseMirror-menubar` to `display: flex !important` with `flex-wrap: wrap`, overriding HumHub core's focus-only `d-none` state and wrapping the toolbar to 137px in three rows above a 44px message field. The menubar now respects `d-none` (hidden until the message editor is focused, as on desktop) and, when shown on phones, is one horizontally scrollable 53px row (`flex-wrap: nowrap`, `overflow-x: auto`, hidden scrollbar); modal menu groups no longer wrap. Live at 390×844: modal opens with the menubar `display:none`; focusing the message field shows `display:flex`, `flex-wrap:nowrap`, height 53px (scrollWidth 409 vs clientWidth 304); at 320×640 height 53px (scrollWidth 409 vs clientWidth 234); body scrollWidth equals clientWidth (272), document scrollWidth equals innerWidth (320), zero hidden `.d-none` items visible, 9 visible triggers. Desktop 1440×900 and tablet 768×1024 unchanged (41px/49px focused single row). Regression `UI-0039`; `UI-0008` now focuses the message field before its overflow checks.
- UI-0040 (High, Stream — comment Reply composer on phones, 390×844, both themes): tapping a comment's Reply link (or a thread link such as `Hide 1 reply`) focused the hidden ProseMirror editor (keyboard opened) while `.comment_create` stayed collapsed at 14px (`max-height: 0`, `opacity: 0`, no `.show-on-mobile`). `showForTrigger()` returned early for links carrying `.mt2026-thread-open` or `.mt2026-thread-chevron`; `commentThreads.js` adds `.mt2026-thread-open` to plain Reply links as soon as their container shows, and core's `comment.toggleComment` had already revealed and focused the editor. `mobileCommentCompose.js` now measures in the capture-phase click whether the click will collapse an open thread whose composer is visible and only then skips `showCompose()` (cleanup after 450ms); all other triggers continue to the normal container/form resolution and `showCompose()`. Live at 390×844: every visible plain Reply link opens a `.comment_create.show-on-mobile` form (height 125, opacity 1) with the ProseMirror editor focused and no overflow; clicking `Hide 1 reply` with an open composer collapses the thread (composer hidden, focus moves to the link), and expanding again reopens cleanly. Regression `UI-0040`.
- UI-0041 (High, menus on 380px-and-narrower phones, 360×800 and 375×812, both themes): a legacy `@media (max-width: 380px)` rule in `_mobile.scss` (`body .nav-item.dropdown .dropdown-menu`, `body .btn-group[role="group"] .dropdown-menu { top: 100% !important; bottom: auto !important }`) outranked `_dropdown.scss`'s `.dropdown-menu.mt2026-dropdown-fixed { top: var(--mt2026-dropdown-y) !important }` on specificity, so every post ellipsis, comment menu, account menu and settings btn-group menu opened as `position: fixed` at top 100% of the viewport (rect top 800/812 equals viewport height) and could not be seen. Both legacy selectors are now scoped with `:not(.mt2026-dropdown-fixed)` so the dropdown manager owns shown menus; live at 360 and 375 the menu sits at top 195, inside the viewport and hit-testable; 390 and up unchanged. Regression `UI-0041`.
- UI-0042 (High, Mail — conversation view with the virtual keyboard open, 390×844, both themes): the fullscreen mail height used `100dvh`, which mobile browsers do not shrink for the keyboard (only the visual viewport shrinks), so the composer stayed behind the keyboard, the browser panned/scrolls the page to reveal it, and the chat slid up under the topbar on every keyboard raise. The mobile mail heights (`#layout-content`, `.mt2026-mail-scroll-lock`, overview/shell min-heights, short-landscape heights) now use `var(--vvh, 100dvh)`, and `mobileKeyboardFix.js` resets `window.scrollTo(0, 0)` on visualViewport resize while `mt2026-mail-fullscreen` is active. Verified on staging with `--vvh: 520px`: layout 466px (54 topbar + 466 = 520), composer dock 446–520, composer editor 461–505, body 520; before the fix the layout stayed 790px with the dock at 770–844. Normal 844 state unchanged. Regression `UI-0042`.
- UI-0043 (High, Mail — phone Conversations header navigation, 390×844, both themes): with the mobile bottom nav hidden in mail fullscreen there was no way from Mail to Spaces, and the Conversations heading was HumHub's inbox toggle (`data-action-click="mail.inbox.toggleInbox"`) that collapsed `#inbox` from 634px to 0 and left a blank page. `mailLayout.js` now adds a 44×44 `mt2026-mail-spaces-back` anchor (href `/spaces`, aria-label "Back to Spaces") before the title on mobile widths and removes the heading's action and href plus the hamburger span; tapping the heading leaves the list intact (3 entries, inbox 634px) and the arrow lands on `/spaces`. Regression `UI-0043`.
- UI-0044 (High, Mail — desktop reply composer on load, 1440×900, both themes): on first load `body` lacked `mt2026-mail-has-conversation` (only set after clicking a conversation row), so the composer dock was `display:none`; `mailLayout.js` now calls `watchDesktopConversationActivation()` on init, which sets the class when `hasActiveConversation()` is true and re-checks on `#mail-conversation-root` mutations at >991px. Verified at 1440: `has-conversation` set, dock `display:flex`, 80px tall at 799–879 inside the 900px viewport. Regression `UI-0044`.
- UI-0045 (Medium, Mail — empty My Tags strip, 390×844, both themes): the ConversationTags widget emits inline `style="display: none;"` when there are no tags, but the theme's `display:flex !important` overrode it and showed a 45px strip (136–181) with only "My Tags" and the plus badge. Theme CSS now suppresses the strip when the inline style says hidden (`[style*="display: none"]`/`display:none` on `#conversation-tags-root`); live at 390: computed display `none`, height 0. Regression `UI-0045`.
- UI-0046 (Medium, Mail — required asterisks in modals, 390×844, both themes): Recipients and Message showed two asterisks because HumHub's `<span class="required">*</span>` inside the label plus Bootstrap's `div.required > label::after { content: " *" }` (outside `#layout-content`) both rendered. `_mobile.scss` now sets `content: none !important` on `div.required > label:has(> .required)::after` and the matching `#layout-content` selector; live: computed `::after` content `none`, the label's own span still shown. Regression `UI-0046`.
- UI-0047 (Medium, Messages settings wording, 390×844 and 1440×900, both themes): the conversation settings button aria-label/title (from the theme's `views/mail/views/mail/conversation.php`), the drawer title/aria-label and the theme config section all said "Mail settings"/"Mail Settings" while the tab title, topbar and context switcher say "Messages". They now read "Message settings" (config: "Save message settings", description "Configure the messaging experience."). Live: button aria/title, drawer aria-label and drawer heading all "Message settings" on phone and desktop. Regression `UI-0047`.
- UI-0048 (High, settings drawer Font size on phones, 390×844, both themes): selecting 130% set `--mt2026-mail-font-scale: 1.3` but message bubbles stayed 16px because the phone rule in `_mail-redesign.scss` forced `font-size: var(--font-size-base) !important` over the scale calc. Now `font-size: calc(var(--font-size-base) * var(--mt2026-mail-font-scale, 1)) !important`; live: 100% is 16px, 130% is 20.8px. Regression `UI-0048`.
- UI-0049 (Medium, settings drawer Enter to send on phones, 390×844 and 1440×900): the row was shown in the phone drawer but `handleEnterToSend()` returns early for `isMobileWidth()` (≤991px), so it did nothing there. The row is now hidden below 992px (`:has(.mt2026-setting-enter-to-send)`), still shown on desktop. Live: hidden at 390, visible at 1440. Regression `UI-0049`.
- UI-0050 (Low, settings drawer unchecked checkbox in dark mode, 390×844 dark): unchecked checkbox border measured `rgb(57,57,57)` on the `#0f172a` drawer because the theme's visible-border rules only matched inside `#layout-content`. The rules now also match `.mt2026-drawer-settings`; live border is `rgb(100,116,139)` light and `rgb(148,163,184)` dark. Regression `UI-0050`.
- UI-0051 (High, Messages — per-message edit button, 390×844 and 1440×900, both themes): every message bubble showed an edit pencil at rest on phones. `@media (hover: none) { .mail-conversation-entry .conversation-menu { opacity: 0.65 !important } }`, the ≤991px rule `opacity: 0.7 !important`, and two phone rules scoped `body.mt2026-mail-page .mt2026-mail-shell .mail-conversation-entry .conversation-menu { opacity: 0.85 !important }` (same with `html body… #mail-conversation-root`) kept the menu visible (computed 0.85 at 390). Now the menu is `opacity: 0; pointer-events: none` at rest; desktop reveals on hover (wrapped in `@media (hover: hover)`) or `:focus-within`; phones toggle `.mt2026-entry-actions-open` by tapping a bubble (delegated `click.mt2026Mail` handler in `mailLayout.js`, cleared by an outside tap, a `.conversation-entry-list` scroll, or another bubble tap). Measured: phone before 0 → after bubble tap 1 (`open:true`) → after outside tap 0; desktop before 0 → hover 1 → away 0. Regression `UI-0051`; `UI-0039` now taps the bubble first to reveal the edit button before opening the edit modal.
- UI-0052 (Medium, Messages — conversation header actions, 390×844 and 1440×900, both themes): the header showed two unlabeled icon buttons (actions chevron and a sliders button for Message settings). The sliders button is gone from `views/mail/views/mail/conversation.php`; `ensureConversationSettingsMenuItem()` in `mailLayout.js` appends a divider and a `Message settings` item to the `#conversation-settings-button` dropdown menu, and a delegated click opens the settings drawer. Measured: `settingsBtnVisible:false`, item text `Message settings`, drawer `h3` `Message settings` at 390 and 1440.
- UI-0053 (Medium, Messages — topbar search duplication, 390×844 and 1440×900, both themes): `_mail-redesign.scss` now hides `#search-menu`, `#mt2026-mobile-search` and the `li:has(> #search-menu)` wrapper on `body.mt2026-mail-page`. Measured: visible search controls on Messages = 0 at 390 and 1440; still visible on `/dashboard` (1 at 390, 2 found).
- UI-0054 (Low, More sheet — messenger label, 390×844, both themes): `MobileBottomNav::getDynamicMoreItems()` now maps the mail entry label to `Messages`. Measured sheet labels: Profile, Calendar, Messages, User Location Map, Administration, Appearance; no "Messenger".
- UI-0055 (Low, Messages — conversation list chrome, 390×844, both themes): the duplicated "Search conversations" label is now sr-only (the input keeps `aria-label="Search conversations"`); the Back button handler in `ensureBackButton()` removes `.selected` from `.messagePreviewEntry` rows so the inbox is no longer left highlighted after Back. Measured: label `position:absolute` width ≤1; after Back `hasConv:false`, `hasSelected:false`; UI-0033's fresh-load selected-row check still passes.
- UI-0056 (Low, Messages — composer attachment dropdown, 390×844, both themes): `ariaPolish.js` rewrites the composer dropdown's `span.visually-hidden` text from "Toggle Dropdown" to "Attachment options" (both matching buttons).
- UI-0057 (Medium, Calendar — view switch buttons, 390×844 and 1440×900, light): the selected view button used `--color-text-accent` on a 12% primary tint (4.24:1). A light-only rule (`html:not([data-bs-theme="dark"]) body #layout-content .fc …`) sets `--color-primary-strong-hover`. Measured: light 5.0:1 (was 4.24), dark unchanged 8.98:1.
- UI-0058 (Medium, Top navigation — active menu item, 1440×900, light and dark): `#topbar #top-menu-nav > li > a.active` now uses `--color-primary-strong-hover` in light (4.99:1, was 4.24) and `--color-text-accent` under `[data-bs-theme="dark"]` (7.47:1). UI-0034's expected active icon colour now follows the theme (`35dff10`).
- UI-0059 (Medium, Messages — author name colour, 390×844 and 1440×900, light and dark): profile colours are inline on `.author-label` (#B565A7 = 3.73:1 on the light list). `ariaPolish.injectShareAndAria()` now clamps each `.author-label` colour against its effective background, darkening (light) or lightening (dark) until ≥4.5:1, then marks `data-mt-contrast="1"`. Measured: 4.65:1 light (rgb(159,89,147)), 4.51:1 dark (rgb(190,119,178)).
- UI-0060 (Low, Calendar — Filters toggle accessible name, 390×844, light and dark): `calendarPolish.js` no longer sets an `aria-label` ("Filters, N active") that did not contain the visible text; the count span loses `aria-hidden` and renders as `' ' + count`, so the accessible name comes from the content. Measured: `ariaLabel:null`, text `Filters 1`.
- UI-0061 (Medium, Messages — author name contrast with dimmed labels, 390×844 and 1440×900, light and dark, all 12 palettes): the inbox list renders `.author-label` at `opacity: 0.8`, so the clamp computed 4.65:1 on the opaque colour while the blended result was 3.25:1 light / 3.38:1 dark on `/mail/mail/index` (24 of 48 palette-sweep runs failed axe color-contrast). The clamp in `ariaPolish.js` now multiplies element+ancestor opacity, composites the foreground over the effective background and steps 15% per pass until 4.5:1. Measured: alpha 0.8 → 4.75:1 light (rgb(111,62,103)), 4.83:1 dark (rgb(210,160,201)); palette sweep re-run 48/48 clean.
- UI-0062 (Medium, Calendar — date picker on 320px phones, 320×640 × light): `#ui-datepicker-div` measured 337 px wide at `left: 8px` → right edge 345 > 320. `_calendar.scss` adds a ≤380px rule fixing `left: 8px` and `width: calc(100vw - 16px)` with the calendar table at 100%. Measured at 320: l=8, r=312, w=304.

- UI-0064 (High, Messages/Calendar — PJAX navigation drops per-screen stylesheets, 390×844 and 1440×900, both themes): with the per-screen CSS split, reaching `/mail/mail/index` (or a calendar route) through HumHub PJAX swaps only `#layout-content` and leaves the head without the screen sheets. Measured after a PJAX click: stylesheet links were `theme.css` and `humhub.mail.min.css` only, no `mail.css` / `mail-redesign.css`, so the Messages screen rendered unstyled on phones. Fix: `resources/js/screenSheets.js` marks anchors to mail/calendar routes `data-pjax-prevent` and intercepts programmatic PJAX via `pjax:beforeSend` with a full page load; normal PJAX elsewhere is untouched. Live: dashboard→Messages now a full load with theme.css, mail.css, mail-redesign.css present; dashboard→spaces still PJAX.
- UI-0065 (High, Mobile — soft keyboard covers focused fields across UI, 390, both themes): on Android Chrome the visual viewport and innerHeight shrink together, so the old ratio test (`vv.height / innerHeight < 0.86`) never set `.mt2026-keyboard-open`; the bottom nav stayed visible over focused fields and modals kept full height. On iOS the scroll math ignored `visualViewport.offsetTop` and the page had no extra scroll room. Fix: `mobileKeyboardFix.js` measures a baseline height (min of innerHeight/visualViewport), sets `--mt2026-kb-height`, uses layout-space visible bounds for scroll correction and a second settle pass after resize; `_mobile.scss` starts keyboard-open modals at the top of the visible area and adds `padding-bottom: calc(var(--mt2026-kb-height) + 16px)` on normal pages. Live: account edit input with 390×470 viewport — class set, bottom nav `display:none`, kb var 374px, focused input bottom 430 < 470; calendar event modal top 8, bottom 417 < 470; state clears on close.
- UI-0066 (High, fixed 2026-12-25): Global search on phones: the context menu now carries a `#context-search-all` row that updates with the typed query ("Search all content for …") and Enter or a tap opens `/content/search?keyword=…`; styled as a 44px menu item.
- UI-0067 (High, fixed 2026-12-25): Context switcher: `detectCurrentContext()` now checks admin/search/notifications/marketplace/people/spaces before space/profile; new labels + icons (Administration, Search, Notifications, Marketplace, Spaces); unknown → Navigate; Recent no longer repeats the current space; JS route context updated for pjax.
- UI-0068 (Medium, fixed 2026-12-25): Context switcher: My Spaces listed before Recent; desktop menu max-height capped to `calc(100dvh - 80px)` with bottom padding so spaces are never clipped.
- UI-0069 (Medium, fixed 2026-12-25): Context switcher a11y: menu is `role="dialog"` with an aria-label, toggle `aria-haspopup="dialog"`, `role="option"` removed from anchors, menu images `alt=""`.
- UI-0074 (High, fixed 2026-12-25): Mobile comment composer: after opening, the form scrolls clear of the fixed bottom nav so the Submit button is fully tappable (measured submit 636–680 above nav at 788 at 390×844).
- UI-0075 (High, fixed 2026-12-25): Dashboard composer trigger: `composerFocus.js` clicks the ProseMirror editor so HumHub expands `#contentFormBody.contentForm-expanded` before focusing; formatting + submit controls visible at 390 and 1440.
- UI-0087 (High, fixed 2026-12-25): Space nav: About link is inserted on every space route (active only on `/about`); About officer rows show names in `.mt2026-role-names` beside compact role headings.
- UI-0088 (High, fixed 2026-12-25): Space members on phones: the Manage Members grid becomes stacked cards (`table.mt2026-member-table` + data-label per cell), role select2 fully visible, no horizontal page overflow; desktop table unchanged.
- UI-0095 (High, fixed 2026-12-25): Messages: `scrollConversationToLatest()` sticks to the newest message on open and on conversation switch at all widths (phone fullscreen included) via retry + short-lived ResizeObserver; verified gap 0 at 390 and 1440.
- UI-0104 (High, fixed 2026-12-25): Space calendar: `.fc-create-button` hidden when `data-can-create !== "1"` (no 403 / stuck Loading…); 403 errors on calendar entry requests show a permission message instead of an endless modal.
- UI-0105 (High, fixed 2026-12-25): Calendar RSVP: past-event buttons no longer all get `.active`; true state sets `aria-pressed="true"`, others `false` + `aria-disabled="true"`; selected pill uses primary-strong/white (contrast ≥4.5 both themes).
- UI-0106 (High, fixed 2026-12-25): Time picker Escape: `.bootstrap-timepicker-widget.open` (and datetimepicker) added to both floating-layer selector lists in `modalFocusFix.js`; first Escape closes only the picker, modal stays open.
- UI-0116 (High, fixed 2026-12-25): Profile photo/cover upload: `.image-upload-buttons` always visible on profile headers (40px+ on phones) with aria-labels "Change profile photo" / "Change cover image".
- UI-0125 (High, fixed 2026-12-25): Admin grids: "Export options" label scoped to the page-level export control; row action menus labelled User actions / Group actions / Space actions / Row actions.
- UI-0126 (High, fixed 2026-12-25): Appearance presets: clicking a preset only fills the colour fields (no `data-theme` / localStorage write); localStorage preview is not applied on the design page and Save is what persists.
- UI-0132 (Medium, fixed 2026-12-25): Appearance page: the injected `#moderntheme-palette-switcher` row is no longer rendered on `/admin/setting/design`, so the admin layout is no longer pushed down 44px.
- UI-0070 (Medium, fixed 2026-12-25 in v1.2.9): People directory — no mobile title/search/filters — fixed; regression `UI-0070` (b362be2).
- UI-0071 (Medium, fixed 2026-12-25 in v1.2.9): More sheet — View All Spaces not full width — fixed; regression `UI-0071` (fc1f99d).
- UI-0072 (Medium, fixed 2026-12-25 in v1.2.9): More sheet — both spaces show same default cover — fixed; regression `UI-0072` (dce84ba).
- UI-0073 (Medium, fixed 2026-12-25 in v1.2.9): Account menu — Appearance appended after Logout — fixed; regression `UI-0073` (ca6c8b5).
- UI-0076 (Medium, fixed 2026-12-25 in v1.2.9): Comment submit — label/aria never applied — fixed; regression `UI-0076` (ba90000).
- UI-0077 (Medium, fixed 2026-12-25 in v1.2.9): Comment edit — Save without visible Cancel — fixed; regression `UI-0077` (0438721).
- UI-0078 (Medium, fixed 2026-12-25 in v1.2.9): Reactions — duplicated pills and mismatched icons — fixed; regression `UI-0078` (47cf1c7).
- UI-0079 (Medium, fixed 2026-12-25 in v1.2.9): Stream filter panel — desktop layout on phones — fixed; regression `UI-0079` (5337070).
- UI-0080 (Medium, fixed 2026-12-25 in v1.2.9): Post header — clipped author/date at 320 — fixed; regression `UI-0080` (0e21062).
- UI-0081 (Low, fixed 2026-12-25 in v1.2.9): Post meta — tooltip-only icons — fixed; regression `UI-0081` (1443a38).
- UI-0082 (Low, fixed 2026-12-25 in v1.2.9): Stream composer — empty Submit enabled, unlabeled controls — fixed; regression `UI-0082` (f340f0e).
- UI-0083 (Low, fixed 2026-12-25 in v1.2.9): Post footer — 'Comments(2)' missing space — fixed; regression `UI-0083` (7a7382e).
- UI-0084 (Low, fixed 2026-12-25 in v1.2.9): Comments — dark cards cut out of post card — fixed; regression `UI-0084` (62b12eb).
- UI-0085 (Low, fixed 2026-12-25 in v1.2.9): Reaction picker — incomplete menu semantics — fixed; regression `UI-0085` (5ee51a0).
- UI-0086 (Low, fixed 2026-12-25 in v1.2.9): Comment threads — reply hierarchy inverted — fixed; regression `UI-0086` (e53cabf).
- UI-0089 (Medium, fixed 2026-12-25 in v1.2.9): Space settings — no subnav/active state/titles — fixed; regression `UI-0089` (55946ca).
- UI-0090 (Medium, fixed 2026-12-25 in v1.2.9): Space settings — gear announced 'Actions' — fixed; regression `UI-0090` (65bf699).
- UI-0091 (Medium, fixed 2026-12-25 in v1.2.9): Chooser search — 'spaces & people' finds no people — fixed; regression `UI-0091` (7fd6492).
- UI-0092 (Medium, fixed 2026-12-25 in v1.2.9): Spaces directory — blank default filter labels — fixed; regression `UI-0092` (bfd3a81).
- UI-0093 (Medium, fixed 2026-12-25 in v1.2.9): Spaces cards — 'Member' chip triggers Leave — fixed; regression `UI-0093` (988238a).
- UI-0094 (Low, fixed 2026-12-25 in v1.2.9): Space home — featureless default cover slab — fixed; regression `UI-0094` (a981889).
- UI-0096 (Medium, fixed 2026-12-25 in v1.2.9): Messages — unknown conversation blank, back lost — fixed; regression `UI-0096` (5a6b1fc).
- UI-0097 (Medium, fixed 2026-12-25 in v1.2.9): Messages — empty search state at panel bottom — fixed; regression `UI-0097` (52069de).
- UI-0098 (Medium, fixed 2026-12-25 in v1.2.9): Messages — toolbar differs reply vs modal — fixed; regression `UI-0098` (1a99022).
- UI-0099 (Low, fixed 2026-12-25 in v1.2.9): Messages — modals pinned top on desktop — fixed; regression `UI-0099` (9afca7b).
- UI-0100 (Low, fixed 2026-12-25 in v1.2.9): Messages — modal attachment name 'Toggle Dropdown' — fixed; regression `UI-0100` (062fcff).
- UI-0101 (Low, fixed 2026-12-25 in v1.2.9): Messages — New message Send always enabled — fixed; regression `UI-0101` (032c970).
- UI-0102 (Low, fixed 2026-12-25 in v1.2.9): Messages — subject smaller than sidebar heading — fixed; regression `UI-0102` (cf79c9a).
- UI-0103 (Low, fixed 2026-12-25 in v1.2.9): Messages — attachment caret 30px split button — fixed; regression `UI-0103` (8b21bb9).
- UI-0107 (Medium, fixed 2026-12-25 in v1.2.9): Time picker — covers fields, field click inert — fixed; regression `UI-0107` (3bfaeee).
- UI-0108 (Medium, fixed 2026-12-25 in v1.2.9): Calendar — view switch below grid — fixed; regression `UI-0108` (1cb6a5f).
- UI-0109 (Medium, fixed 2026-12-25 in v1.2.9): Calendar — hidden form labels — fixed; regression `UI-0109` (9566d8e).
- UI-0110 (Medium, fixed 2026-12-25 in v1.2.9): Calendar — false Filter 1 badge / danger Reset — fixed; regression `UI-0110` (dc02505).
- UI-0111 (Medium, fixed 2026-12-25 in v1.2.9): Calendar — developer strings as select names — fixed; regression `UI-0111` (809fece).
- UI-0112 (Medium, fixed 2026-12-25 in v1.2.9): Event detail — dialog has no accessible name — fixed; regression `UI-0112` (cd776b6).
- UI-0113 (Medium, fixed 2026-12-25 in v1.2.9): Calendar — white grid borders in dark — fixed; regression `UI-0113` (01721c5).
- UI-0114 (Medium, fixed 2026-12-25 in v1.2.9): Calendar — legend colours don't match events — fixed; regression `UI-0114` (9cc9fee).
- UI-0115 (Low, fixed 2026-12-25 in v1.2.9): Calendar settings — edit calendar fields — fixed; regression `UI-0115` (aef5286).
- UI-0117 (Medium, fixed 2026-12-25 in v1.2.9): Profile — initials wrap/clip on phones — fixed; regression `UI-0117` (2a5534c).
- UI-0118 (Medium, fixed 2026-12-25 in v1.2.9): Account modules — Calendar Enabled clipped — fixed; regression `UI-0118` (40cead2).
- UI-0119 (Medium, fixed 2026-12-25 in v1.2.9): Other profiles — Message hidden in gear menu — fixed; regression `UI-0119` (2a26a08).
- UI-0120 (Medium, fixed 2026-12-25 in v1.2.9): Account tabs — overflow hides Security/Danger — fixed; regression `UI-0120` (cad1179).
- UI-0121 (Medium, fixed 2026-12-25 in v1.2.9): Account forms — Save only at bottom — fixed; regression `UI-0121` (09f1831).
- UI-0122 (Medium, fixed 2026-12-25 in v1.2.9): E-Mail Summaries — controls active at Never — fixed; regression `UI-0122` (f15381a).
- UI-0123 (Medium, fixed 2026-12-25 in v1.2.9): Profile About — double-indented rows on phone — fixed; regression `UI-0123` (d5b1c73).
- UI-0124 (Medium, fixed 2026-12-25 in v1.2.9): Account — conflicting labels/titles/states — fixed; regression `UI-0124` (e92f511).
- UI-0127 (Medium, fixed 2026-12-25 in v1.2.9): Theme config — palette applies in one tap, no undo — fixed; regression `UI-0127` (8a02df1).
- UI-0128 (Medium, fixed 2026-12-25 in v1.2.9): Theme config — indistinguishable Apply Palette buttons — fixed; regression `UI-0128` (312162b).
- UI-0129 (Medium, fixed 2026-12-25 in v1.2.9): Theme config — duplicate People label fields — fixed; regression `UI-0129` (1422acf).
- UI-0130 (Medium, fixed 2026-12-25 in v1.2.9): Theme config — save jumps to top — fixed; regression `UI-0130` (8a02df1).
- UI-0131 (Medium, fixed 2026-12-25 in v1.2.9): Theme config — five forms stacked, no tabs — fixed; regression `UI-0131` (c323a14).
- UI-0133 (Medium, fixed 2026-12-25 in v1.2.9): Admin lists — green create CTAs vs orange actions — fixed; regression `UI-0133` (b6a64bb).
- UI-0134 (Medium, fixed 2026-12-25 in v1.2.9): Admin modules — rows stack controls 225px tall — fixed; regression `UI-0134` (bd601da).
- UI-0135 (Medium, fixed 2026-12-25 in v1.2.9): Theme config — Active badge 10px — fixed; regression `UI-0135` (d3ead89).
- UI-0136 (Low, fixed 2026-12-25 in v1.2.9): Theme config — unlabeled current colour well — fixed; regression `UI-0136` (266a209).
- UI-0137 (Low, fixed 2026-12-25 in v1.2.9): Theme config — section titles not headings — fixed; regression `UI-0137` (784ee55).
- UI-0138 (Low, fixed 2026-12-25 in v1.2.9): Admin menu — missing aria-current — fixed; regression `UI-0138` (d63b9e6).
- UI-0139 (Medium, fixed 2026-12-25 in v1.2.9): Tokens — rem spacing/radius off the grid — fixed; regression `UI-0139` (7fd6492).
- UI-0140 (Medium, fixed 2026-12-25 in v1.2.9): Typography — 539 nodes off type scale — fixed; regression `UI-0140` (7fd6492).
- UI-0141 (Medium, fixed 2026-12-25 in v1.2.9): Marketplace — dark card interiors stay #222 — fixed; regression `UI-0141` (fb13f7d).
- UI-0142 (Medium, fixed 2026-12-25 in v1.2.9): Marketplace — 124 modules on one page — fixed; regression `UI-0142` (0617ba2).
- UI-0143 (Medium, fixed 2026-12-25 in v1.2.9): Repeated accessible names across lists — fixed; regression `UI-0143` (7cb94f1).
- UI-0144 (Medium, fixed 2026-12-25 in v1.2.9): Directory autofocus steals first Tab — fixed; regression `UI-0144` (fc31c73).
- UI-0145 (Medium, fixed 2026-12-25 in v1.2.9): Messages — heading order on desktop — fixed; regression `UI-0145` (bfc210c).
- UI-0146 (Low, fixed 2026-12-25 in v1.2.9): Checkboxes — 24px tap targets — fixed; regression `UI-0146` (9843909).
- UI-0147 (High, fixed 2026-12-26 in v1.2.10): Comment and reply avatars sat against the author name (0px phone gap; 8–10px desktop) because the mobile avatar column shrank to 32px while its link kept a 44px touch target; the column now owns 44px and centers the 32px photo, replies center 28px in 32px, and the post header gap is 16px — fixed; regression `UI-0147` (e807df7).
- UI-0155 (Medium, fixed 2026-12-26 in v1.2.11): Direct load/reload of a conversation lost `mt2026-mail-fullscreen` after the initial missing-state pass, leaving the composer below the viewport and the bottom nav over the thread; fullscreen is now restored when the conversation renders and enforced on mail ajax completion; regression `UI-0155` (19fa913).
- UI-0162 (Medium, fixed 2026-12-26 in v1.2.11): Message settings drawer focus stayed on the page body because the first input was a hidden checkbox; opening now focuses the visible close button and close/Escape/backdrop restores focus to the conversation actions trigger (including the chevron icon trigger), not body; regression `UI-0162` (f4a90b8, 6976db3).
- UI-0180 (High, fixed 2026-12-26 in v1.2.11): On phone profiles the floating Change cover image button overlapped the Actions button at 320px and Change profile photo sat offscreen at x=-30 (clipped, invisible, still a Tab stop); phone upload actions now live in the profile Actions menu and the floating wrappers are hidden, with desktop buttons unchanged; regression `UI-0180` (7fc1e83), `UI-0116` updated.
- UI-0181 (Medium, fixed 2026-12-26 in v1.2.11): The phone profile tab strip touched the profile card (0px gap) and was inset 12px on each side; the tabs now start 12px below the card and align with the card edges; regression `UI-0181` (36b9cee).
- UI-0151 (Medium, fixed 2026-12-26 in v1.2.12): The active space-settings subnav pill used `--color-primary` behind white text (3.77:1 on the production green palette, 3.55:1 on staging orange); it now uses `--color-primary-strong` and passes 4.5:1 across Settings/Members/Modules/Security in both themes; regression `UI-0151` (9944c4e).
- UI-0182 (High, fixed 2026-12-26 in v1.2.12): Profile About category tabs painted the active label with the same `--color-primary-strong` as the filled active background because the global `.nav-link.active` !important rule outranked the white label (1.0:1 light, 3.51:1 dark on the production green palette; also failed on staging orange). The active tab now forces a white label; regression toggles General/Communication `UI-0182` (2024bc2).
