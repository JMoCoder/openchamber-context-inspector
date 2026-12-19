# Changelog

All notable changes to `openchamber-context-inspector` will be documented in this file.

## [Unreleased]

## [1.5.3] - 2026-12-19

### Fixed
- Include replaced summaries in each DCP block's input and savings. Compression Details now labels actual growth as **Added** and omits the difference when counts are incomplete ([#22](https://github.com/JMoCoder/openchamber-context-inspector/pull/22)).

## [1.5.2] - 2026-12-15

### Changed
- Expand the invisible hover area of the OpenCode and DCP threshold markers without changing their appearance or threshold calculations ([#21](https://github.com/JMoCoder/openchamber-context-inspector/pull/21)).

## [1.5.1] - 2026-12-14

### Changed
- Show the tokens remaining to OpenCode’s native compaction threshold when hovering its existing line or percentage label. Distinguish estimates and reached thresholds without adding a card, moving any marker, or changing the window-capacity reading ([#17](https://github.com/JMoCoder/openchamber-context-inspector/issues/17)).

## [1.5.0] - 2026-12-14

### Changed
- Keep context breakdown labels readable in the inspector and Work Status: full labels on hover, wrapping at narrow widths, and room for the token count and percentage. The compact Chinese sidebar does not widen its label column.
- Label unused context capacity **To window limit** (**据窗口** in Chinese) so it is not confused with the distance to native compaction.
- Separate each DCP block’s original size, summary size, and savings from the cumulative DCP counter.

The existing native and DCP threshold lines and their calculations are unchanged. This release covers the readability changes from [#17](https://github.com/JMoCoder/openchamber-context-inspector/issues/17).

## [1.4.2] - 2026-12-14

### Fixed
- Keep exact model IDs ahead of shared aliases so fast variants cannot replace a model’s native compaction threshold ([#15](https://github.com/JMoCoder/openchamber-context-inspector/issues/15)).
- Display Royalcat DCP-RC’s configured global base thresholds and omit markers when both DCP config families are present ([#16](https://github.com/JMoCoder/openchamber-context-inspector/issues/16)).

### Contributors
- Thanks to [@ovizii](https://github.com/ovizii) for the detailed reports and reproductions in #15 and #16.

## [1.4.1] - 2026-12-07

### Fixed
- On Windows, read the session database and DCP state from `~/.local/share/opencode`, or `$XDG_DATA_HOME/opencode` when it is set, where OpenCode and DCP keep them on every platform. The inspector looked in `%LOCALAPPDATA%`, so Conversation, Tool Payloads, and DCP figures stayed at zero ([#3](https://github.com/JMoCoder/openchamber-context-inspector/issues/3)). Other directories are never searched, so a missing or empty data directory shows no session data instead of stale data from elsewhere.
- Tests no longer assume en-US digit grouping and pass in locales such as en-SI.

### Changed
- Remove the unused `shared/window-card.mjs`. The panel's rendered window card is tested instead.
- Add `npm test`, LF line endings for Windows checkouts, and a manually started test workflow for Linux, Windows, and macOS.

### Contributors
- Thanks to [@Freelancer14](https://github.com/Freelancer14) for the original fix in [#4](https://github.com/JMoCoder/openchamber-context-inspector/pull/4), [@XiaTian-AC](https://github.com/XiaTian-AC) for the diagnosis in [#3](https://github.com/JMoCoder/openchamber-context-inspector/issues/3), and [@army113](https://github.com/army113) for testing on Windows 11.

## [1.4.0] - 2026-12-02

### Changed
- Measure the **baseline** from the session's first assistant record with input usage: its prompt tokens minus an estimate of the messages sent before it. **Dynamic** is the current window minus that baseline. Before any usage is recorded, both remain local estimates, and the tooltip says which applies.
- Fit the MCP, native tool, skills, and system rule estimates to the measured baseline. Show the part they do not explain as **Other Baseline** (其他基线) in the breakdown, Work Status section, and `MODULES` tree, instead of counting it as conversation.

### Fixed
- A short first exchange no longer reports thousands of dynamic tokens. Fixed context the estimates missed, such as host or plugin prompts and a larger skills list, was previously counted as conversation and tool payloads.
- Breakdown categories now always add up to the total and can no longer round to a negative value.

## [1.3.0] - 2026-11-25

### Changed
- Show an em dash and no marker for a DCP threshold that cannot be read from `dcp.jsonc` or `dcp.json`, instead of assuming 55% / 75%. Token limits are converted to a percentage of the displayed window.
- Shorten the Chinese system rules label to **系统规约**.

### Fixed
- On OpenChamber Desktop, read OpenCode's auto-compaction settings and model limits from the server the host is using, so the threshold is no longer unknown when CLI discovery reaches a different server or none.

## [1.2.3] - 2026-11-25

### Added
- Show an **Enabled MCPs** card above **Disabled MCPs**, with server names and counts. Enabled servers may be disconnected or awaiting authentication.

### Fixed
- Restore tool call counts and assistant and tool payload estimates when OpenCode V2 stores message parts separately. Keep support for older inline messages.

## [1.2.2] - 2026-11-23

### Changed
- Shorten the threshold caption to `OpenCode <percentage>` while keeping the DCP thresholds and the full OpenCode marker tooltip.

## [1.2.1] - 2026-11-23

### Fixed
- Replace the fixed 85% marker with the local OpenCode auto-compaction threshold, including project overrides and model input limits. Leave DCP thresholds unchanged and omit the native tick when disabled or unavailable.

## [1.2.0] - 2026-11-22

### Changed
- Use OpenChamber 2.8.0's native session context measurement for the Context Window card and Total Context bar. Keep the local fallback for older hosts and preserve detailed breakdown, DCP, and latest-cache figures.

### Fixed
- Clear the previous reading while a new session loads and prevent delayed inspector responses from restoring it. Keep a host-reported unmeasured window blank after compaction instead of substituting old estimates.

## [1.1.4] - 2026-11-08

### Changed
- Align the context window card with the cache card: show limit and remaining on one line, baseline and dynamic tokens on the next. An unknown window shows an em dash for remaining instead of zero.
- Point panel and status scripts at `main.js` without a query string, so the official package check can see the file.

## [1.1.3] - 2026-10-29

### Fixed
- Replace the remaining hardcoded Chinese Work Status heading, document titles, and service category labels with English defaults.
- Set panel and status document metadata to English while preserving the existing host/browser locale detection and localized English/Chinese content.

### Contributors
- Thanks to [@herbkk](https://github.com/herbkk) for [#1](https://github.com/JMoCoder/openchamber-context-inspector/pull/1).

## [1.1.2] - 2026-10-26

### Fixed
- Include cache writes in the cache hit rate denominator, matching OpenChamber's formula: `cache.read / (input + cache.read + cache.write)`.
- Show an em dash instead of a misleading 0% when no input usage is available.

### Changed
- Label the cache card as **Latest Cache Hit Rate**, explain its latest-record scope in Chinese and English, and display cache writes alongside reads. OpenChamber's official Usage Statistics remains a date-range/project aggregate and may show a different value.

### Added
- Dependency-free regression tests for cache writes, missing/zero usage, rounding, and exclusion of output/reasoning tokens.

## [1.1.1] - 2026-10-23

### Fixed
- Context window is resolved by the extension service via the local `opencode api`, the same catalog the official sidebar reads. `host.request` only proxies an extension integration and cannot see OpenCode models, which made every window show as unknown.

## [1.1.0] - 2026-10-23

### Changed
- Context window now comes from the live OpenCode model catalog (`GET /api/model` → `limit.context`), keyed by `providerID/modelID`.
- Catalog is cached for 10 seconds and refreshed immediately when the current model is missing, so provider limit edits and newly added models show up without a plugin change.
- Removed the model-name heuristic (`200000` / `gemini` / `grok`). An unresolved window is shown as unknown instead of a fabricated limit.

## [1.0.2] - 2026-10-21

### Changed
- Settings extension list name is now `Context Inspector` (English), matching official OpenChamber extensions.

## [1.0.1] - 2026-10-21

### Added
- Automatic UI locale detection (`payload.locale` from OpenChamber host handshake) supporting seamless switching between English and Chinese (`zh-CN` / `zh-TW`).
- Pure English `README.md` and `CHANGELOG.md` aligned with OpenChamber official extension repositories.

## [1.0.0] - 2026-10-21

### Added
- **Work Status Section (`statusSection`)**: Compact 6-category context breakdown with individual 4px horizontal meter bars, dynamically sorted from highest to lowest token footprint.
- **Full Inspector Panel (`panel`)**:
  - Top KPI cards for **Context Window Usage (`%`)** and **Prompt Cache Hit Rate (`%`)**.
  - **Total Context Bar** with three visual watermarks (`55%` soft nudge, `75%` DCP compression threshold, `85%` hard limit).
  - **DCP Compression Details** card displaying total compressed tokens, range blocks (`@b1@`), and auto-pruned tool outputs from `@tarquinen/opencode-dcp`.
  - **Disabled MCPs** card listing on-demand MCP servers with zero runtime token overhead.
  - **Foldable `MODULES` Tree** with group rails for conversation payloads, active MCP servers, and system/tool baseline.
- **High-Performance Local Service (`service`)**:
  - Built-in `node:sqlite` (`DatabaseSync`) read-only connection to `opencode.db` (~2ms query latency, zero external subprocesses).
  - Dual-channel MCP discovery combining live `/api/mcp` runtime states with hierarchical `opencode.json` configs.
  - 1-second live polling with DOM signature diffing to prevent flicker during user interaction.
