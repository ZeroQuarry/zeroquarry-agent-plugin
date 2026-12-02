# ZeroQuarry ZCode Plugin

Connects ZCode to the [ZeroQuarry](https://zeroquarry.com) MCP server and uses ZeroQuarry's **skills-over-MCP** architecture, so your agent always loads the live, account-scoped skills pack and org security policy skills directly from the server.

This package is built from the shared skill core in the [ZeroQuarry agent plugin repository](https://github.com/ZeroQuarry/zeroquarry-agent-plugin), which carries the MiniMax Code, ChatGPT / Codex, Claude Code and ZCode packages side by side.

## Layout

```text
zeroquarry/
├── .zcode-plugin/plugin.json   # ZCode plugin manifest
├── .mcp.json                   # Streamable HTTP MCP connection to mcp.zeroquarry.com (OAuth)
├── skills/                     # shared skill core
├── commands/zeroquarry/        # namespaced slash commands
├── assets/icon.png                 # shared brand mark
├── README.md
└── LICENSE
```

## What's included

- **MCP server (`.mcp.json`)**: Connects over Streamable HTTP to ZeroQuarry Cloud at `https://mcp.zeroquarry.com` with automatic RFC 9728 OAuth browser sign-in — no API key embedded in config.
- **Skills**: the shared core — the `zeroquarry` entrypoint plus the `zeroquarry-scan`, `zeroquarry-deps` and `zeroquarry-policy` workflows.
- **Slash commands (`commands/zeroquarry/`)** — nested one level, so they don't collide with generic command names such as `/scan`. ZCode derives the command name from the path, and its two surfaces spell it differently: the Desktop app registers `/zeroquarry/scan`, while the `zcode` CLI registers `/zeroquarry:scan` (likewise for `policy` and `deps`). Confirm the exact form in your client after install:
  - `scan` — Guided security scan launcher (`security-review`, `sast-basic`, `remote-scan`, `binary-scan`).
  - `policy` — Load and apply this org's live ZeroQuarry security/SDLC policy skills.
  - `deps` — Instant, free dependency vulnerability & KEV check (`get_dependency_watch`) or slopsquatting check.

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
