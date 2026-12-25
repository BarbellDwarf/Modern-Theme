# Modern Theme

This is a HumHub theme module. All AI agent context is in `.github/AGENTS.md`.

## Quick Links

- **Full context**: [`.github/AGENTS.md`](.github/AGENTS.md) — architecture, components, boundaries, recent work
- **Instructions index**: [`.github/INDEX.md`](.github/INDEX.md) — navigation guide for all instruction files
- **Post-change checklist**: [`.github/HUMHUB-POST-CHANGE-CHECKLIST.md`](.github/HUMHUB-POST-CHANGE-CHECKLIST.md) — cache flush, asset refresh, verification
- **Branch version rules**: [`.github/BRANCH-VERSION-UPDATE-RULES.md`](.github/BRANCH-VERSION-UPDATE-RULES.md) — release branch metadata updates
- **SCSS guide**: [`.github/instructions/theme-scss.instructions.md`](.github/instructions/theme-scss.instructions.md)
- **PHP guide**: [`.github/instructions/php-widgets-module.instructions.md`](.github/instructions/php-widgets-module.instructions.md)
- **JS guide**: [`.github/instructions/javascript-modules.instructions.md`](.github/instructions/javascript-modules.instructions.md)
- **Lifecycle guide**: [`.github/instructions/module-lifecycle-installation.instructions.md`](.github/instructions/module-lifecycle-installation.instructions.md)
- **OpenCode config**: [`.opencode/opencode.json`](.opencode/opencode.json) — tool configuration

## Golden Rules

- **All changes stay inside this module** — never edit HumHub core
- SCSS compiles via `php compile-css.php` — writes to `resources/css/theme.css` and published assets
- After SCSS changes: recompile, delete assets dir, flush cache
- Mail conversation content is loaded via AJAX into `#mail-conversation-root` — `.col-lg-8.messages > .panel` does NOT match
- Overriding base styles uses `!important` extensively when specificity alone isn't enough

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
