# ZeroQuarry ZCode Plugin

Connects ZCode to the [ZeroQuarry](https://zeroquarry.com) MCP server and uses ZeroQuarry's **skills-over-MCP** architecture, so your agent always loads the live, account-scoped skills pack and org security policy skills directly from the server.

This package is built from the shared skill core in the [ZeroQuarry agent plugin repository](https://github.com/ZeroQuarry/zeroquarry-agent-plugin), which carries the MiniMax Code, ChatGPT / Codex, Claude Code, and ZCode packages side by side.

## Install in ZCode

### Direct from GitHub (recommended)

1. Open **Plugin Marketplace → Add → Add Plugin Marketplace**.
2. Paste `https://github.com/ZeroQuarry/zeroquarry-agent-plugin` and click **Add**.
3. Open **Personal → `zeroquarry-agent-plugin`**, select **ZeroQuarry**, and click **Install**.

ZCode automatically reads `.zcode-plugin/plugin.json` at the repository root (preferring it over `.claude-plugin/plugin.json`), so no Node.js installation or local build step is required.

### Standalone local build (development / offline)

From the repository root:

```bash
node build.mjs
```

Paste the staged `dist/zcode/` directory into **Plugin Marketplace → Add → Add Plugin Marketplace**, then install **ZeroQuarry** from **Personal → `zeroquarry-agent-plugin`**. To update after local edits, refresh the market under **Marketplace Sources** and click **Update** on the plugin detail view.

## Standalone package layout

```text
zeroquarry/
├── .zcode-plugin/plugin.json   # ZCode plugin manifest
├── .mcp.json                   # Streamable HTTP MCP connection to mcp.zeroquarry.com (OAuth)
├── skills/                     # shared thin router skills
├── commands/zeroquarry/        # namespaced slash commands (auto-mount router skills)
├── hooks/                      # cross-platform PreToolUse / PostToolUse guardrails
├── README.md
└── LICENSE
```

## What's included

- **MCP server (`.mcp.json`)**: Connects over Streamable HTTP to ZeroQuarry Cloud at `https://mcp.zeroquarry.com` (`timeoutMs: 60000`) with automatic RFC 9728 OAuth browser sign-in — no API key embedded in config.
- **Skills (`skills/`)**: The shared core — the `zeroquarry` entrypoint plus the `zeroquarry-scan`, `zeroquarry-deps`, and `zeroquarry-policy` router skills, which progressively load the live specialist and org-policy skills over MCP.
- **Slash commands (`commands/zeroquarry/`)**: Nested one level so they never collide with generic command names like `/scan`. ZCode joins nested command paths with `:` (`/zeroquarry:scan`, `/zeroquarry:policy`, `/zeroquarry:deps`). Each command declares `skills:` in frontmatter to auto-mount its corresponding router skill:
  - `/zeroquarry:scan` — Guided security scan launcher (`security-review`, `sast-basic`, `remote-scan`, `binary-scan`).
  - `/zeroquarry:policy` — Load and apply this org's live ZeroQuarry security/SDLC policy skills.
  - `/zeroquarry:deps` — Instant, free dependency vulnerability & KEV check (`get_dependency_watch`) or slopsquatting check.
- **Hooks (`hooks/hooks.json`)**: Zero-network, cross-platform POSIX `sh`/`.cmd` guardrails (fail open if no shell is available; disable via `ZEROQUARRY_HOOKS_DISABLE=1`):
  - **`PreToolUse` (`^mcp__(plugin_zeroquarry_)?zeroquarry__`)**: Blocks high-confidence secrets (private keys, GitHub/AWS tokens, Bearer headers, embedded `user:pass@` URLs, `zqwh_` webhook secrets) before they leave the machine in ZeroQuarry MCP tool arguments.
  - **`PostToolUse` (`Write|Edit`)**: Silent on normal source files; when a dependency manifest or lockfile (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, etc.) is modified, injects a one-line reminder to run ZeroQuarry's free `get_dependency_watch` / `slopsquatting` checks and load `sdlc-dependency-updates` if served.

## Why skills over MCP?

ZeroQuarry serves its skills pack dynamically per account over MCP:

- Skills stay up to date with every ZeroQuarry deploy without updating the plugin.
- Account-scoped skill policies and rendered org policy skills (`sdlc-*`, `compliance-*`) are enforced server-side and delivered automatically for the signed-in account.
- Supporting reference files (such as severity rubrics and remote-scan authentication guides) load progressively on demand via `load_skill(..., file=...)`.

## Authentication

When ZCode connects to `https://mcp.zeroquarry.com`, ZeroQuarry responds with an RFC 9728 OAuth challenge (`/.well-known/oauth-protected-resource`) and ZCode opens a browser sign-in flow. Sign in and approve once; first sign-in on ZeroQuarry Cloud creates your account automatically when JIT signup is enabled.

If you prefer a scoped personal API key instead of OAuth, configure it in **Settings → MCP** with scopes `mcp` + `read` (plus `scans:write` to launch and cancel scans). Never paste keys into chat.

## License

MIT — see [LICENSE](LICENSE).
