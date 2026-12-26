# Changelog

All notable changes to this project are documented in this file.

The format follows Keep a Changelog and this project uses Semantic Versioning.

## [1.2.12] - 2026-12-26

### Fixed
- Profile About category tabs: the selected General/Communication tab now forces its white label on the filled accent background instead of matching the background (green-on-green on the production palette), in both light and dark themes. Regression `UI-0182`.
- Space settings: the active Settings/Members/Modules/Security pill now uses the darker accent token with white text for AA contrast in both themes. Regression `UI-0151`.

## [1.2.11] - 2026-12-26

### Fixed
- Profile (phone): the cover and profile-photo upload controls no longer overlap the Actions button or sit offscreen; they now live as labelled items in the profile Actions menu, and the profile tab strip has a 12px gap and aligns with the card edges. Regressions `UI-0180`, `UI-0181`; `UI-0116` updated for the menu-based phone uploads.
- Messages: direct conversation loads and reloads keep the fullscreen layout so the composer fits above the viewport edge and the bottom nav stays hidden; opening Message settings focuses its close button and closing/Escape returns focus to the conversation actions trigger instead of dropping to the page body. Regressions `UI-0155`, `UI-0162`.

## [1.2.10] - 2026-12-26

### Fixed
- Comment and reply avatars now keep a clear gutter before the author name: 12px on desktop and 10px on phones. On phones the avatar column owns the 44px touch target and centers the photo inside it instead of letting the link overlap the name. Post header avatar gap increased from 12px to 16px. Regression `UI-0147`.

### Documentation
- Added the 2026-12-26 fresh v1.2.9 audit report (`docs/ui-review-2026-12-26.md`) with 32 open findings (UI-0148–UI-0179) to the ledger.

## [1.2.9] - 2026-12-25

### Fixed
- All remaining Medium and Low findings from the 2026-12-25 deep-dive UI review (65 items) are fixed with regression coverage; the ledger has no open rows.
- Theme settings: the Appearance settings page is organized into Palettes / Navigation / Messages / Composer tabs, palette apply is confirmed and undoable, apply buttons name their palette, the duplicate People-label field is gone, saves return to the same tab and scroll position, section titles are headings, the active-colour summary names the palette and labels its swatches, and the Active badge is readable.
- Cross-cutting: spacing and radius tokens emit exact 4px-grid pixel values, typography is back on the 12–48px scale, dark Marketplace cards use the theme surfaces, Marketplace paginates its module grid with a Show more control, repeated action labels include the item name, and directory filter autofocus no longer steals the first Tab.
- Navigation and spaces: people search works from the context menu with a real People results section, the phone People page restores title/search/filters, the More sheet's View All Spaces spans the footer and spaces use initials instead of the blank default cover, the account menu orders Messages and an Appearance radio group before Logout, space settings pages have a visible subnav with active state and section titles, the space gear is labelled Space actions, member chips are status badges with an explicit Leave menu, and the default space cover gets a branded gradient.
- Stream and comments: comment Submit labels apply on load and empty Submit stays disabled, comment edit has a visible Cancel, reaction pills are deduplicated with consistent icons and a keyboard-accessible picker, reply hierarchy and dark comment surfaces are fixed, the phone filter panel is a bounded sheet with 44px rows, post headers wrap at 320px, post meta icons are labelled with no duplicated Last updated, composer controls are labelled, and "Comments (n)" has its spacing back.
- Messages: missing conversations show a recoverable not-found state with a Back to messages link, the empty search state sits under the search field, reply and modal composers share one Formatting toolbar preference, the mail compose modal is centred on desktop and its attachment controls are named, empty compose Send stays disabled, the conversation subject is at least as large as the sidebar heading, modals and the attachment menu use 44px targets, and inbox previews are no longer document headings.
- Calendar: the time picker opens from the field itself, never covers it, and fits its meridian column; view switches sit above the grid on phones; form and calendar-edit labels show with accessible names and disabled titles explained; view mode is not counted as a filter; selects use clear names and the Event types picker opens with options; event detail dialogs are named; dark grid borders use the border token; legend swatches match actual event colours; and Escape in the time picker no longer closes the event modal.
- Profile and account: profile initials stay on one line inside the phone avatar; account module status buttons fit the viewport; other profiles have a visible Message action; account tabs wrap instead of hiding Security/Danger; long account forms get a sticky Save bar that yields to the original button; E-Mail Summary controls disable while interval is Never; profile About rows lose their double indent; account labels, headings and active states align with the current subpage; checkbox touch targets reach 44px; and the admin menu marks the current item with aria-current.

## [1.2.8] - 2026-12-25

### Fixed
- Global navigation: the context switcher now labels Administration, Search, Notifications, Marketplace and Spaces correctly, no longer repeats the current space under Recent, lists My Spaces before Recent, fits the menu to the viewport, and uses dialog semantics with decorative images (UI-0067, UI-0068, UI-0069).
- Phones can search all content from the context menu: typing updates a "Search all content for …" row and Enter opens the search results (UI-0066).
- Stream and Messages: the mobile comment composer clears the bottom nav so Submit is tappable, the dashboard composer trigger expands the editor before focusing, and conversations open scrolled to the newest message on every width and after switching threads (UI-0074, UI-0075, UI-0095).
- Spaces: About is reachable from every space page, officer roles list member names, and the mobile Manage Members grid becomes stacked cards with the role selector in view (UI-0087, UI-0088).
- Calendar: the create button is hidden without permission instead of hitting a 403 and a stuck Loading dialog; past-event RSVP buttons show the real selection state with readable contrast and aria-pressed; Escape in the time picker closes only the picker (UI-0104, UI-0105, UI-0106).
- Profile and admin: profile photo and cover uploads are always visible and labelled; admin row action menus are labelled User/Group actions instead of Export options; Appearance presets only fill the colour fields until Save and the injected palette switcher no longer shifts the admin layout (UI-0116, UI-0125, UI-0126, UI-0132).

## [1.2.7] - 2026-12-25

### Fixed
- Opening Messages or Calendar through HumHub's PJAX navigation (mobile More sheet, topbar links, in-app redirects) no longer leaves those screens without their per-screen stylesheets: navigation into or out of those screens now performs a full page load so mail.css, mail-redesign.css and calendar.css are always present.
- Mobile keyboard: the keyboard is now detected on both Android Chrome and iOS Safari; the bottom nav hides while typing, modals size to the visible area, and extra scroll room keeps focused fields (profile settings, space/comment composers, calendar event form) above the keyboard.

## [1.2.6] - 2026-12-25

### Changed
- Per-screen theme CSS: Messages styles (mail.css, mail-redesign.css) load only on Messages screens and calendar styles (calendar.css) only on Calendar screens; the shared theme.css no longer carries them (smaller payload on every other page).

## [1.2.5] - 2026-12-25

### Changed
- Code cleanup with no visual change: removed the leftover styles, selector entries and handlers for the retired Messages settings button and conversation hamburger, plus two orphaned theme selectors (`mt2026-calendar-toolbar`, `mt2026-profile-edit-btn`).

## [1.2.4] - 2026-12-25

### Fixed
- Author names with profile colours stay readable when theme opacity dims them: the contrast clamp now accounts for element opacity (UI-0061).
- The calendar date picker no longer overflows the viewport on 320px-wide phones (UI-0062).

## [1.2.3] - 2026-12-24

### Changed
- Messages header: conversation actions and message settings now live in one menu; the separate sliders button is gone (UI-0052).
- The global topbar search is hidden on Messages screens, where the page has its own conversation search (UI-0053).
- The mobile More sheet now calls the messenger Messages, matching the rest of the UI (UI-0054).
- Conversation list: the duplicate "Search conversations" label is visually hidden (kept for assistive tech) and returning from a conversation no longer leaves its row highlighted on the phone inbox (UI-0055).
- The composer attachment dropdown is announced as Attachment options instead of Toggle Dropdown (UI-0056).

### Fixed
- Calendar view buttons: the selected view's label meets contrast in the light palette (UI-0057).
- Top navigation: the active menu item meets contrast in light and dark themes (UI-0058).
- Author names keep their profile colour but are adjusted when needed to stay readable against their background (UI-0059).
- The calendar Filters button is named by its own text, so its accessible name matches what it shows (UI-0060).

## [1.2.2] - 2026-12-24

### Fixed
- Message edit buttons are hidden until needed: on phones, tap a message bubble to reveal its edit button (tap elsewhere or scroll to hide); on desktop it shows on hover or keyboard focus (UI-0051).

## [1.2.1] - 2026-12-24

### Fixed
- Phone mail screens now have a Back to Spaces arrow in the Conversations header, and the Conversations heading no longer collapses the inbox (UI-0043).
- The desktop mail conversation shows its reply composer on first load instead of only after clicking a conversation row (UI-0044).
- An empty My Tags strip is hidden again in the conversation header because the widget's inline hidden state now wins over the theme display rule (UI-0045).
- Required labels that already carry HumHub's own asterisk no longer get a second asterisk from theme CSS (UI-0046).
- Messages settings drawer and theme config now say "Message settings" instead of "Mail settings", matching the rest of the Messages UI (UI-0047).
- The Font size setting in the Messages drawer now scales message bubbles on phones (UI-0048).
- The Enter to send row is hidden in the phone drawer, where it had no effect (UI-0049).
- Unchecked checkboxes in the Messages settings drawer keep a visible border in dark mode (UI-0050).
- Mobile app top inset no longer double-counts the Flutter safe area below the native status bar, removing the large gap above the header.
- Calendar event creation modal fits the viewport on phones, pins its header and footer, scrolls the form body internally, aligns all checkbox fields, and keeps neutral/active toolbar buttons readable in light and dark themes.
- Select2 dropdowns open above modals and select values reliably; multiple-select chips keep compact, reachable controls on mobile.
- Notification overview header actions and filter toggle no longer overlap or add a large empty top gap, and unread dots stay aligned in the right column.
- First-login driver.js tour popover renders on an opaque themed surface without fade transparency.
- Light-mode module update notices meet contrast requirements.
- Space module management rows keep Configure and Enabled actions inside the card at narrow widths instead of clipping past the right edge.
- Long checkbox labels stay beside their control, required asterisks stay with label text, and unchecked checkbox/radio borders remain visible in both themes.
- Marketplace update and filter controls meet contrast requirements, and the People-page FAB clearance no longer leaves 168px of dead space under Spaces or Marketplace card grids.
- Theme-design upload actions are visible without hover on touch devices, calendar other-month dates are readable, and rich-text toolbars use neutral themed surfaces.
- Escape closes the calendar event modal even when a hidden datepicker node is present.
- Dropdown menus at 380px-and-narrower phone widths no longer land below the viewport because a legacy CSS flip rule overrode the dropdown manager's fixed position (UI-0041). Select2 clear controls are valid list siblings, and Spaces/People filter selects and icon-only search buttons have accessible names.- Dark mode no longer shows a white band for the default profile and space banner, the Conversations header in the messages dropdown is readable, and the active appearance row in the account menu keeps white text on the primary background.
- Account menu appearance rows are proper list items without a stray divider on phones, and the Show all messages link no longer carries a mismatched label.
- Post and comment menus use the themed dropdown surface in light mode instead of the orange primary background with white text.
- Bare links use the strong primary colour in light mode so they meet contrast requirements, and visited links keep the same colour.
- Space card Member buttons show their colour and outline in both themes, and the focus halo follows the active palette.
- Calendar event modal: Tab now leaves the Krajee timepicker instead of trapping focus, and the datepicker observer no longer freezes the page when a date field opens (UI-0014). Active tabs and the timezone link meet AA contrast in light and dark, and the color input has an accessible name (UI-0016, UI-0017).
- Mail composer ignores ProseMirror placeholder widgets, disables and blocks empty sends, and never posts `Write a message...`; the new-message toolbar no longer overflows the modal body at 320px because hidden rich-text items stay hidden (UI-0021, UI-0008).
- Design settings palette trigger sits in the page flow at the top of the content instead of floating over form controls and Select2 fields (UI-0009).
- Shared Select2 controls derive accessible names from labels, titles, or humanized field names, expose `aria-controls` to their listbox, keep alert messages as valid listbox options, and close on the first Escape without the keyup reopening the dropdown (UI-0002, UI-0006, UI-0007).
- Batch B layout and touch fixes: top-bar context label fits at 1024px (UI-0010); Space settings Name label aligns with the input (UI-0011); phone comment and stream action controls meet 44×44 with the 28px reply avatar keeping its visual size behind a 44×44 hit area (UI-0012, UI-0005); People invite action is restored on phones at 44px and opens the invite modal (UI-0013); mail selected conversation has a visible state in light and dark themes (UI-0033); desktop profile key/value list aligns to the card content inset (UI-0036); stream footer comment control uses the same pill and speech-bubble icon across phone and desktop while the reaction count stays adjacent (UI-0037).
- Batch C accessibility and markup fixes: a shared 3px brand-derived focus ring with ≥3:1 contrast covers form controls, checkboxes, Select2, calendar modal fields, buttons, links and the stream post menu toggle in both themes, suppresses mouse-only rings and removes double shadows (UI-0018, UI-0003); theme and guest login layouts wrap content in one `<main id="main-content" tabindex="-1">` target and skip-link activation moves focus into it (UI-0015); heading baseline and modal-title levels include `.sr-only` headings, remove the generated duplicate `/mail/index` H1 and keep one level 1 without forward jumps (UI-0019); mobile bottom sheets declare `aria-modal="true"` with an inert background and clear inert while restoring focus on Escape (UI-0020); visible labels, required cues and programmatic help cover mail compose, People invite, admin user/space/topic/tag controls, space member search and mail search (UI-0025).
- Batch D state and title fixes: every rendered time uses the site timezone with a timezone suffix in tooltip and accessible name, and mail and admin last-login times carry truthful `datetime` values (UI-0022); the unsaved-changes guard compares text inputs, selects, checkboxes, radios, editors and files against initial values across admin, space, mail and theme settings while untouched search forms stay disarmed (UI-0023); the People phone search overlay keeps the active query and the phone empty state exposes a reset action (UI-0024); calendar loading suppresses the empty notice, failed loads clear the spinner and show an error with Retry, and the phone create button sits in the header above the fold (UI-0026); filtered zero-result admin user and space grids offer Reset filters (UI-0027); the Modern Theme config page has a page-specific title and visible H1, and module config pages mark the Modules admin section with active and `aria-current="page"` (UI-0028, UI-0030, partial for core/third-party titles and space About).
- Batch E colour and action fixes: added a semantic `--color-text-accent` token and adjusted seven light `--color-primary-strong` palette values so all 12 palettes pass WCAG AA contrast in light and dark on `/dashboard` and `/spaces` (UI-0004); unified `.btn-accent` with the `.btn-primary` fill and made the active calendar view toggle use a tinted selected state that stays distinct from the calendar create action (UI-0031); kept author accent and muted space-link roles consistent between themes and moved space card banners, panels and profile banners onto surface tokens (UI-0032).
- Batch F top-bar and typography fixes: top-bar icons and actions share semantic text tokens with one active primary-strong treatment, the duplicate unlabelled Messages envelope is hidden on desktop while account-menu access stays on phones, active nav classes are deduplicated, and the context pill matches Directory, Messages or Calendar on people, mail and calendar (UI-0034); scoped font sizes use the DESIGN.md token scale, the CSS font-size tokens now render true 12-48px values under HumHub's 14px root so mail timestamps meet the 12px floor and body, metadata and navigation sit on the scale (UI-0035).
- Batch G page identity and navigation fixes: all 19 affected routes derive page-specific titles and H1 identity from rendered headings, tabs or top-nav labels while keeping the site-name suffix and preserving meaningful existing titles and H1s (UI-0028); space About pages expose a visible About item in the Space menu with one active `aria-current="page"` marker while Stream and Calendar links stay intact, and module config routes continue to mark Modules active (UI-0030).
- Asset delivery: staging nginx now compresses proxied CSS/JS (`theme.css` 864,169 identity bytes to 117,768 gzip bytes, `Content-Encoding: gzip`), and a regression checks the encoding and compressed ratio (UI-0029).
- Mobile bottom navigation keeps its 56px content row above the safe area, extends its background through the inset, and no longer shrinks labels below their required line height (UI-0038).
- Mail message modals keep the rich-text toolbar hidden until the message is focused and show it as a single scrollable row on phones (UI-0039); stream comment Reply shows the composer box instead of only opening the keyboard (UI-0040).
- Mail conversations on phones now size the fullscreen layout to the visual viewport (`--vvh`), so raising the keyboard shrinks the chat above the keyboard instead of pushing the top of the conversation under the topbar; window scroll is reset while mail fullscreen is active (UI-0042).

### Changed
- Mobile header uses the uploaded site logo or site icon as a centered 44px brand mark, with the site name as a centered two-line fallback.
- Mobile content panels use tighter outer padding while admin sidebar and space/profile navigation panels keep their existing layout.
- The People search FAB hides while the search bar is open.
- On phones, comment rows are more compact: one action line with plain text Reply and React links, the comment menu on that line for replies and on the heading line for comments that hold replies, replies indented 16px with a reply mark, name and date on one line in the post header, a smaller comment box, and only one comment box open at a time.
- Reply avatars on phones use the same 28px square as top level comment avatars and stay inside their column instead of spilling into the reply text.

## [1.2.0] - 2026-12-21

### Added
- `Mobile header title` theme setting. When set, the phone header shows it instead of the full site name, at 15px on one line with an ellipsis. Empty falls back to the site name.

### Changed
- Phone space and profile headers collapse into one grid card: 56px avatar, title and subtitle beside it, join/follow and gear on the title row, stats 4px below on the title's left edge. Card padding is 12px and the card measures about 100px at 390px; the banner wrapper, scrim and reserved cover height are gone.
- Bottom navigation: every inactive item is `--color-text-muted`, and only the active item takes the brand colour on its icon, label and top indicator. Dark mode drops the filled pill behind the active item.
- Dashboard composer: the Write pill is now a filled primary button (white on `--color-primary-strong`) instead of orange on peach, and its prompt shortens to "Share something…" below 768px.
- Phone stream timestamps and meta are 13px, including inside the stream header where core's 11px used to win. Calendar view buttons are 12px with their 44px targets intact.
- A subtitle that only repeats the title is hidden. A stream post authored by its own space no longer prints the space name twice in the byline.
- Comment pills read "Comments (4)" and "Comment" below two. The mobile pill is inline-block with `nowrap`, so the count cannot drop to a second line, and the count keeps a plain space. Post timestamps keep relative text but use one fixed `Jul 5, 2026, 4:32 PM` format in the tooltip and accessible label, and dates never wrap mid-phrase.
- Non-members see Join only. Follow stays for members, where it belongs; the explanatory hint under the controls is gone.
- Calendar months with no events show a quiet muted line above the grid, with no tinted alert box and no dismiss button.
- Notification overview with nothing in it shows the centred "You're all caught up." state and hides the panel heading and filter sidebar.
- Embedded media inherits the card radius and clips provider corners.
- Dashboard composer is now a link, not a form. It points at the chosen space's stream with `?compose=1`, and `composerFocus.js` scrolls to HumHub's own composer and focuses ProseMirror (the flag is dropped from the URL afterwards). The embedded copy of the wall form lost 3 of 5 submits and once reposted a restored draft; the space stream composer does not.
- Admin on phones: panel headings and their action buttons stack (actions get their own 44px row), sub-menu tabs scroll in a single row with snap points, and panel tables scroll sideways instead of wrapping cell text.
- Admin on phones, round 3: the chip row and tab strip fade only on the right (30px) and drop the fade at the end; the active chip and tab recenter on load and on width change. Page headings are 18px/1.3 with balanced wrapping. The module overview intro clamps to three lines behind a More/Less button while the data-loss warning stays visible. Module rows stack description then actions, with hyphenation off and 40px targets. The Users search placeholder shortens to "Search users…" below 768px.
- Admin on phones, round 4: the module overview intro is a native `About modules` disclosure, closed to a single 44px row while the data-loss warning stays visible; the text no longer hyphenates or cuts a word. Module update notices put the copy above a full-width 44px button. `Module administration` and `User administration` stay on one line at 18px with -0.01em tracking. The chip row and tab strip fade 40px and snap. The Users table pins the avatar and name columns, keeps long email addresses readable at 12.5px, and scrolls all the way to the actions column.
- Post meta (dashboard and spaces) is one nowrap row at every width: author, time and the privacy icon share a line, long names ellipsize, and the overflow menu keeps its own pinned space.
- Top navigation keeps a visible focus ring on every link. `Directory` and `Usermap` were losing it to core `:focus { outline: none }` specificity.
- Post author avatars, the profile photo and the composer avatar have explicit boxes (`aspect-ratio`, fixed dimensions) to cut layout shift.
- Phone stream posts show their full text by default. Content only clamps past 600px, with a 44px `Read more` / `Show less` button and a fade that ends above it. Tapping the post body no longer expands anything.
- Phone top bar is now brand, search and avatar. The notification bell is hidden below 992px and the bottom nav badge carries the unread count. Mail and appearance stay reachable from the avatar menu, and search plus avatar are 44x44.

### Fixed
- Phone space and profile headers: the 40px dead band under the identity row came from Bootstrap 3 clearfix pseudo-elements, which `display: contents` promoted to grid rows. The header now also zeroes its own `min-height`, padding and border so no cover-image rule can reserve space again.
- The unsaved-changes prompt no longer fires after touching a search or filter field. `unsavedGuard.js` disarms core's acknowledged forms unless they hold an editor with text or a file, so only a real draft prompts on leave.
- HumHub 1.19: `humhub\libs\Html` was replaced with `humhub\helpers\Html` (still valid on 1.18) so the theme layout no longer fatals with `Class "humhub\libs\Html" not found`.
- HumHub 1.19: published theme paths are now relative to the assets filesystem mount, so the theme CSS health check and rebuild use the asset filesystem instead of native file calls. This stops the `Detected invalid theme.css, rebuilding` loop.
- HumHub 1.19: `compile-css.php` detects core SCSS in `protected/humhub/resources/scss` (1.19) or `static/scss` (1.18), and the parent theme in `protected/humhub/themes/HumHub` (1.19) or `themes/HumHub` (1.18).
- HumHub 1.19: emoji reactions work again. The controller resolves `recordId` targets through `RecordMap`, uses the `content_id`/`content_addon_record_id` like-table layout, and the picker reads `recordId` links.
- Upgrade safety: a migration restores the core `unique-object-user`/`idx_unique_user` index names that an earlier reaction migration had renamed. HumHub 1.19's like migration drops `unique-object-user` unconditionally, so the old name would have aborted the 1.19 upgrade.
- HumHub 1.19: the context switcher no longer calls the removed `SiteIcon` widget or logs a warning; it uses its existing glyph fallback.
- Login: long site titles wrap on a balanced scale instead of four ragged lines, short desktop viewports fit without scrolling, and the login card now uses the glass treatment the theme describes.
- Mobile: body text stays at 16px, and comment/addon pills plus bottom-nav labels meet the 44px touch target guidance.
- Readability: muted text now clears AA contrast on every light and dark surface it uses.
- Navigation: removed the duplicate Dashboard entry from the top menu; the context switcher and logo still link there.
- Performance: the compiled theme stylesheet is no longer loaded twice, dead CSS rules were removed, and static panels no longer lift on hover.

### Removed
- `resources/js/dashboardComposer.js` and the SCSS for the embedded composer body: the form they expanded no longer exists.
- Deleted the stale pre-1.19 compiled stylesheet `themes/ModernTheme/dist/theme.css`. Nothing loads it (the theme layout serves the published `resources/css/theme.css`), and it still referenced a `select_arrow.png` that the shipped theme does not contain. `compile-css.php` keeps writing a fresh `dist/theme.css` for standalone builds.

## [1.1.1] - 2026-07-30

### Added
- One-command update: `php update.php` rebuilds CSS, flushes cache, and republishes assets.

### Fixed
- Reaction summary link visibility: removed `!important` on `display` so JS `.show()`/`.hide()` can control visibility.

### Removed
- All references to the removed Clean Theme module from comments and documentation.

## [1.1.0] - 2026-07-29

### Added
- Stronger comment card backgrounds for better visual separation in light and dark modes.
- Reply functionality removed to simplify UI and fix reply/post-as-comment bug.

### Fixed
- Emoji chooser picker position in comment controls (left-aligned).
- Comment reply button hiding now works across all themes via JS + high-specificity CSS.

## [1.0.6] - 2026-05-16

### Fixed
- iOS stream comment composer parsing issue caused by duplicate `&.show-on-mobile` SCSS blocks.

### Changed
- `install.sh` now supports CSS compile modes: auto (default), force (`--compile-css`), and skip (`--skip-compile-css`).
- Installer auto-compiles CSS only when SCSS files are newer than `themes/ModernTheme/dist/theme.css`.
- Updated installation and update documentation to use explicit compile + cache/assets refresh workflow.

## [1.0.5] - 2026-05-15

### Fixed
- Continued investigation and stabilization of mobile keyboard behavior on Android devices.
- Mobile mail fullscreen composer positioning and viewport handling.

## [1.0.4] - 2026-05-12

### Fixed
- Mobile stream comment reliability by scoping hidden mobile composer behavior to top-level stream composer forms only.
- Reaction picker initialization order so native like/unlike links remain available as fallback if custom picker setup is interrupted.

### Changed
- AI lifecycle instructions now require release branch version alignment across `module.json`, `package.json`, and `CHANGELOG.md`.

## [1.0.3] - 2026-05-12

### Fixed
- Mobile comment composer regression where tapping `Send` could fail after composer focus/visibility changes.
- Mobile comment trigger handling to avoid overriding nested reply actions.

### Changed
- Improved mobile comment composer focus behavior when tapping `Comment`.

## [1.0.2] - 2026-05-07

### Added
- Development branch initialized for Stream UI and Messages UI issue fixes.

### Changed
- Space Stream desktop layout fixes: keep Upcoming Events in the right sidebar and correct three-column width allocation so the right rail does not wrap below the stream.
- Calendar event modal fixes: normalize checkbox/toggle field layout to prevent stretched controls and simplify the dark-mode form chrome.
- Context switcher recent list fixes: dedupe repeated entries per context/space and auto-remove stale items not visited for a few days.
- Messages conversation picker dark-mode fix: sidebar styling now follows the in-app light/dark toggle instead of OS color-scheme preference.
- Messages sidebar state fix: unselected conversation cards no longer stay dark when viewing the picker in light mode.
- Messages sidebar active-card fix: Bootstrap list-group active state is now explicitly overridden so selected conversation cards keep light-mode colors.
- Pending targeted layout and interaction improvements for Messages UI.

## [1.0.1] - 2026-05-07

### Added
- Theme customization panel with preset palettes and configurable color tokens.
- Mobile navigation enhancements and context-switcher refinements.
- Mail interaction enhancements in `resources/js/mailLayout.js`, including desktop Enter-to-send and Ctrl/Cmd+Enter newline behavior.

### Changed
- Mail conversation layout improvements across desktop and mobile:
  - own messages align right, other users align left
  - improved bubble spacing and timestamp placement
  - edit button placement refined to remain adjacent to its message
  - fixed z-index clipping issues with compose overlay and message interactions
  - refined spacing between messages and improved layout constraints
  - conversation auto-scroll behavior improved after updates and sends
- Additional mobile UX and dropdown handling refinements.

### Removed
- Entire `tests/` folder containing outdated Playwright debug and MCP server testing scripts (local development only, not part of release).
- Obsolete local infra files no longer required in this branch:
  - `docker-compose.yml`
  - `caddy/Caddyfile`
