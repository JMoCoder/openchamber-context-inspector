# Context Inspector for OpenChamber

Cursor-style fine-grained context window inspector for **OpenChamber** and **OpenCode**.

See exactly where your context budget goes in real time: **MCP server schemas & instructions**, **native tools**, **registered skills (`<available_skills>`)**, **system harness & `AGENTS.md` rules**, **DCP dynamic context pruning records**, and **session conversation/tool payloads**.

---

## Features

- **Work Status Section**:
  - Embedded directly into OpenChamber's right-hand Work Status sidebar beneath `Resources`.
  - Individual meter bars (`Tool Payloads`, `MCP Tools`, `Native Tools`, `Skills`, `System & Rules`, `Conversation`, plus `Other Baseline` when the measured baseline exceeds the estimates), dynamically sorted from highest to lowest token footprint every second.
  - Click any row to open the full Context Inspector drawer panel.
- **Full Inspector Panel**:
  - **Top KPI Cards**: Context window usage percentage (`%` + limit / remaining + baseline / dynamic tokens) and Latest Cache Hit Rate (`%` + cache read / cache write / incremental input / output tokens).
  - **Total Context & Threshold Bar**: Visualizes current usage alongside the two DCP nudge thresholds and the model's OpenCode auto-compaction threshold when available.
  - **DCP Compression Details**: Reads the selected session's `@tarquinen/opencode-dcp` state (`~/.local/share/opencode/storage/plugin/dcp/<sessionId>.json`), showing cumulative tokens saved, stored compression blocks (`before → after`), and pruned tool outputs. It does not list OpenCode's native compactions.
  - **Context Breakdown Card**: Individual horizontal meter bars matching the Work Status style.
  - **Enabled and Disabled MCPs**: Separate cards show each group's server names and count. On Desktop they prefer the host's MCP list for the session directory and fall back to the existing config-based inventory when unavailable. An enabled server may still be disconnected; these lists do not change token accounting.
  - **Foldable Module Tree (`MODULES`)**: Collapsible rail groups for `Conversation Payloads`, `MCP Servers`, and `System & Baseline`.
- **Automatic UI Language Switching**:
  - Automatically adapts between **English** and **Chinese (`zh-CN` / `zh-TW`)** based on OpenChamber's active UI locale (`payload.locale`).
- **Live Refresh**:
  - Reads token usage through Node's built-in `node:sqlite` (`DatabaseSync`) read-only connection.
  - Requires **zero external dependencies** (`node_modules` free). The service uses OpenChamber's local API on Desktop, or the installed OpenCode CLI on a standalone Web host.

---

## Install

In OpenChamber:

1. Open **Settings → Extensions** (or **Integrations**).
2. Paste this repository's Git URL:
   ```text
   https://github.com/JMoCoder/openchamber-context-inspector
   ```
3. Approve the local `service` capability when prompted.

Works on **Linux, macOS, and Windows** (OpenChamber Desktop & Web `>= 2.0.0`).

Like OpenCode and DCP, the inspector reads session data from `~/.local/share/opencode` on every platform, Windows included, or from `$XDG_DATA_HOME/opencode` when `XDG_DATA_HOME` is set.

---

## How It Works

### Context window

On OpenChamber 2.8.0 and newer, the panel's Context Window card and Total Context bar use the host's latest measured window, including the limit of the model that produced that step. An unmeasured window (such as after compaction) stays unmeasured until the next recorded step. A measurement with an unknown limit still shows the token count, without a percentage or remaining capacity. “To window limit” measures unused window capacity, not tokens until the OpenCode auto-compaction marker.

Older hosts that omit the measurement use the existing local OpenCode database and model-catalog fallback. The category breakdown, baseline and dynamic figures, DCP details, and latest-step cache card keep their existing local sources, so the breakdown and host window need not total the same value.

The **Conversation** estimate combines user text with saved assistant text and reasoning. It is not a separate measurement of model output. The cache card's **Output** is the recorded `tokens.output` for the latest assistant record with input usage.

### Baseline and dynamic

The breakdown total is the latest assistant record with input usage: `input + cache.read + cache.write + output` (reasoning excluded).

**Baseline** is measured, not configured. The prompt of the session's first assistant record with input usage (`input + cache.read + cache.write`) holds the fixed context plus the messages sent before it. The extension subtracts a character-based estimate of those messages. The result covers the system prompt, tool schemas, the skills list, rules, and anything the host or a plugin injects, such as text added to the first message. **Dynamic** is the total minus the baseline. The baseline is capped at the total, so dynamic is never negative.

For example, a first step that records `input 2`, `cache.read 19,242`, `cache.write 39,319`, and `output 4` after a 10-character first message has a baseline of `58,563 − 2 = 58,561` and a dynamic part of `6`.

The **MCP Tools**, **Native Tools**, **Skills**, and **System & Rules** rows are still local estimates. They are scaled down proportionally when they exceed the measured baseline. When they fall short, the remainder is shown as **Other Baseline** instead of being added to the conversation. Before any usage is recorded, the baseline is the sum of those estimates and the tooltip says so.

The first step is measured once per session. If later steps run with a different system prompt or tool set (for example, after switching to an agent with other tools), the baseline can drift from the current fixed context. Attachments in the first message are not estimated and count toward the baseline.

### Reading the threshold bar

The bar uses one scale for both sets of markers: **threshold tokens divided by the total context window**. DCP and OpenCode calculate those token thresholds from different bases:

- **DCP** shows the configured global base values of `compress.minContextLimit` and `compress.maxContextLimit`. It reads `dcp.jsonc` (or `dcp.json` if absent), or Royalcat DCP-RC’s `dcp-rc.jsonc` (or `dcp-rc.json` if absent). The caption tooltip identifies the source file. If both plugin families have a global config, the markers are hidden rather than assuming which plugin is active. A token limit is converted to a percentage of the window shown on the bar; an unreadable or unplottable value stays at `—`. These are not effective runtime thresholds: the panel does not inspect plugin load state, project or custom config directories, model overrides, defaults, or the active-summary buffer.
- **OpenCode** subtracts the reserved space (`compaction.buffer` or the native default) from the effective input window: the smaller of `limit.input` and `limit.context` when both are set, or the available limit otherwise. The panel divides the resulting token threshold by the total context limit, not the input limit.

For example, with a **628,000-token** context window and a **500,000-token** input limit, a DCP baseline of `65%` marks **408,200 tokens**. A `15%` OpenCode buffer leaves **425,000 tokens** before auto-compaction: **85% of the input limit**, but **67.7% on the shared bar**.

### OpenCode auto-compaction

On OpenCode 2.3 and newer V2 releases, the extension reads config layers and model limits for the session's directory. On Desktop it uses the host-selected OpenCode server through OpenChamber's loopback API at the port recorded in the host's `settings.json` (`desktopLocalPort`). It does not start or fall back to a separate CLI service. On a standalone Web host it uses the local OpenCode CLI; this does not necessarily reflect settings on a different server. `compaction.buffer` can be a percentage or a token count. A percentage represents space kept free, not the used percentage at which compaction starts.

The line is separate from DCP and is not a provider hard limit. It is hidden when `compaction.auto` is off, the API data is unavailable, or the chart and catalog disagree on the window. `compaction.keep.tokens` does not move the line. Hover the line or its OpenCode label to see the distance from the plotted usage to the threshold. A compatibility estimate is labeled as such; reaching the line does not mean compaction has already run.

### Reading compression details

When DCP detects a new completed OpenCode compaction, it clears the previous DCP compression blocks and tool-pruning entries for that session but keeps the cumulative DCP token savings.

Each row shows **input → new summary** and the estimated tokens **Saved** or **Added** by that compression. The input includes newly compressed messages and each summary the block directly replaced. Earlier summaries nested inside those inputs already count once. For example, replacing a 5k summary and 2k of new messages with a 6k summary saves 1k. If a required count or referenced summary is missing, the panel shows a dash for the unknown size and omits the difference.

The **Cumulative savings** total comes from DCP's session counter. It can remain nonzero alongside **No current compression details**. These figures describe DCP operations, separate from changes in the active window or OpenCode's native compaction.

### Conversation payload estimates

**Tool Payloads** estimates the size of recorded tool inputs, results, and errors (native tools and MCP alike). It is separate from the MCP tool schema estimate. The count is the number of recorded calls. **Assistant Messages** counts assistant records and estimates their saved text and reasoning; a tool-only record can have no assistant text.

On newer OpenCode V2 databases, the extension reads these parts from `session_part`. It uses inline content on older messages without projected parts. The token split uses character-based estimates that are scaled to the conversation budget when usage is available; it is not a per-category tokenizer or billing measurement.

### Cache hit rate

The cache card uses the latest assistant record with input usage in the current session, not a session-wide aggregate. It follows OpenChamber's input-token formula:

```text
cache.read / (input + cache.read + cache.write) × 100%
```

`input` is uncached input. Output and reasoning tokens are excluded. With no input usage the rate is shown as `—`. OpenChamber's official Usage Statistics applies this formula to cumulative tokens within the selected date range and project, so the two cards need not match even after this fix. If cache writes are zero, this correction alone does not lower the previous rate.

| Data Source | Path / Endpoint | Refresh Rate |
| :--- | :--- | :--- |
| MCP list cards | Desktop host `/api/mcp` scoped to the session directory, with the existing inventory as fallback | Cached `10s` while polling |
| MCP token estimates | Existing bridge data when available, otherwise merged `opencode.json` files | Every `1s` |
| Session Token Ledger | `~/.local/share/opencode/opencode.db` (`session_v2`, `session_message`) via `node:sqlite` | Every `1s` |
| Host context window | OpenChamber extension bridge `ready.session.context` / `session.context` | When the host publishes a reading |
| Conversation payloads | OpenCode `session_part` with `session_message` inline content fallback, via `node:sqlite` | Every `1s` |
| Legacy context window | OpenCode `/api/model` via the Desktop host or local CLI, using the session's directory and `providerID/modelID` | Cached `10s` |
| OpenCode auto-compaction | OpenCode `/api/config` and `/api/model` via the Desktop host or local CLI, scoped to the session's directory, plus the server version from `/api/info` | Cached `10s` while polling |
| DCP Compression State | Global `dcp.json(c)` or `dcp-rc.json(c)` under `$XDG_CONFIG_HOME/opencode` (default `~/.config/opencode`) + `~/.local/share/opencode/storage/plugin/dcp/<sid>.json` | Every `1s` |
| Skills & Rules | `~/.agents/skills/*/SKILL.md` + `~/.config/opencode/AGENTS.md` + project `AGENTS.md` | Cached `5s` |

---

## Project Structure

```text
openchamber-context-inspector/
├── package.json         # OpenChamber Guest SDK manifest (apiVersion: 1)
├── panel/
│   ├── index.html       # Drawer panel styles & container
│   └── main.js          # Drawer panel renderer & 1s live polling
├── status/
│   ├── index.html       # Work Status section container
│   └── main.js          # Compact sorted status bar renderer
├── shared/
│   ├── model-limits.mjs # Catalog index and context-limit lookup
│   ├── cache-usage.mjs  # Official input-token cache ratio (latest record)
│   └── compaction.mjs   # OpenCode auto-compaction settings and threshold
├── service/
│   ├── data-paths.mjs   # OpenCode data directory (XDG_DATA_HOME or ~/.local/share)
│   ├── session-payloads.mjs # V2 and legacy conversation payload estimates
│   ├── composition.mjs  # Measured baseline, dynamic part, and category fitting
│   ├── dcp-blocks.mjs   # Compression inputs, summary sizes, and per-block savings
│   ├── dcp-thresholds.mjs # Global base thresholds for DCP and DCP-RC
│   ├── opencode.mjs     # OpenCode server access via the Desktop host or CLI
│   └── main.js          # Host service (node:sqlite + MCP/Skill/DCP inspector)
├── CHANGELOG.md
├── LICENSE              # MIT
└── README.md
```

Tests sit next to the code they cover as `*.test.mjs`. Run them with `npm test` (Node 22.13 or newer, for `node:sqlite`).

---

## License

[MIT](./LICENSE)
