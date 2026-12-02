# ZeroQuarry Agent Plugin

The [ZeroQuarry](https://zeroquarry.com) security plugin for agent harnesses. One shared core of skills, packaged for **MiniMax Code**, **ChatGPT / Codex**, **Claude Code**, and **ZCode**.

ZeroQuarry serves its skills pack live over MCP, so the plugin ships workflow guides rather than static copies that drift out of date — and your account's organization security policy is loaded at runtime, not baked into the package.

## What's included

| Capability | Name | What it does |
| --- | --- | --- |
| Skill | `zeroquarry` | Entrypoint: connection checks, live skill discovery, organization policy, workflow routing. |
| Skill | `zeroquarry-scan` | Source, basic-pass, binary, and authorized remote scan workflow. |
| Skill | `zeroquarry-deps` | Dependency watch (known CVEs, KEV matches) and slopsquatting checks. |
| Skill | `zeroquarry-policy` | Explicit policy-loading workflow for your organization's security and SDLC rules. |
| MCP | `zeroquarry` | Streamable HTTP connection to `https://mcp.zeroquarry.com`. |

The live MCP catalog stays authoritative for available skills, supporting files, account entitlements, and policy. The packaged skills are workflow guides; they never copy account-specific policy text.

## Repository layout

```text
zeroquarry-agent-plugin/
├── plugin.json                      # Agent Plugins 1.0 manifest (+ com.openai listing metadata)
├── mcp.json                         # Agent Plugins 1.0 MCP config (+ com.openai OAuth hint)
├── .agents/plugins/
│   └── marketplace.json             # Codex and ChatGPT repo marketplace
├── .claude-plugin/
│   ├── plugin.json                  # Claude Code / mcode 0.4.0+ manifest (MCP via ../mcp.json)
│   └── marketplace.json             # Claude Code and ZCode marketplace catalog
├── .zcode-plugin/
│   └── plugin.json                  # ZCode manifest (preferred by ZCode over .claude-plugin/)
├── assets/
│   └── icon.png                     # shared brand mark used by harness manifests
├── skills/                          # the shared core — one copy, every harness
│   ├── zeroquarry/SKILL.md
│   ├── zeroquarry-scan/SKILL.md
│   ├── zeroquarry-deps/SKILL.md
│   └── zeroquarry-policy/SKILL.md
├── minimax/                         # harness-specific: MiniMax Code package source
│   ├── .minimax-plugin/plugin.json
│   ├── zeroquarry.mcp.json
│   ├── README.md
│   └── LICENSE
├── zcode/                           # harness-specific: ZCode MCP, commands, and hooks
│   ├── .mcp.json
│   ├── commands/zeroquarry/         # ZCode slash commands
│   │   ├── scan.md
│   │   ├── policy.md
│   │   └── deps.md
│   ├── hooks/                       # ZCode PreToolUse / PostToolUse guardrails
│   │   ├── hooks.json
│   │   ├── run-hook.cmd
│   │   ├── guard-zeroquarry-secrets
│   │   └── nudge-dependency-check
│   ├── README.md
│   └── LICENSE
├── build.mjs                        # stages the per-harness packages from the shared core
├── README.md
└── LICENSE
```

`skills/` and `assets/icon.png` are shared sources of truth. Harness-specific differences live in the manifests — the portable `extensions` namespaces in `plugin.json` / `mcp.json`, the MiniMax-native manifest under `minimax/`, and the ZCode manifest, slash commands, and hooks under `.zcode-plugin/` and `zcode/`.

### Which harness reads what

| Harness | Manifest it reads | Where the package is |
| --- | --- | --- |
| ChatGPT, Codex | `plugin.json` (root) | repository root, or `dist/agent-plugins/` |
| Claude Code | `.claude-plugin/plugin.json` | repository root, or `dist/agent-plugins/` |
| MiniMax Code (local) | `.minimax-plugin/plugin.json` | `dist/minimax/` → `~/.minimax/plugins/zeroquarry` |
| MiniMax marketplace | `.minimax-plugin/plugin.json` | `dist/zeroquarry-minimax-<version>.zip` |
| ZCode | `.zcode-plugin/plugin.json` | repository root (direct GitHub add), or `dist/zcode/zeroquarry/` + `dist/zcode/marketplace.json` |

MiniMax Code resolves a plugin's manifest in this order: a root `plugin.json` (Agent Plugins 1.0), then `.minimax-plugin/plugin.json`, then `.claude-plugin/plugin.json`, then `.codex-plugin/plugin.json`. The MiniMax package is therefore staged separately — shipping the portable root manifest beside the MiniMax-native one would make MiniMax Code prefer the portable manifest and drop the icon, category, and example queries that only the native manifest can carry.

Claude Code discovers `skills/` at the plugin root by convention. Its manifest points `mcpServers` at the shared `mcp.json` rather than a root `.mcp.json`: Claude Code reads the portable `streamable-http` entry as an HTTP server and ignores the `$schema` and `extensions` keys, so one MCP config serves every harness. A root `.mcp.json` would also become project-scoped MCP config for anyone running Claude Code inside this repository.

## Install

### MiniMax Code

Install **ZeroQuarry Security** from the MiniMax marketplace, or install the built package locally:

```bash
node build.mjs --install     # stages dist/minimax and copies it to ~/.minimax/plugins/zeroquarry
```

MiniMax Code rescans its plugins directory automatically and enables a newly discovered local plugin by default.

### ChatGPT and Codex

The repository root is already a portable Agent Plugins package and includes a repo-scoped marketplace catalog at `.agents/plugins/marketplace.json`. From the repository root, add that marketplace in Codex, then install **ZeroQuarry** from the Plugins Directory:

```bash
codex plugin marketplace add ./
```

In ChatGPT desktop, restart the app, open **Plugins**, choose the `zeroquarry-agent-plugin` marketplace, and install **ZeroQuarry**. ChatGPT availability for MCP-backed plugins depends on the account and workspace's custom MCP app support.

### Claude Code

The repository is a Claude Code marketplace (`.claude-plugin/marketplace.json`). Add it and install the plugin:

```
/plugin marketplace add ZeroQuarry/zeroquarry-agent-plugin
/plugin install zeroquarry@zeroquarry-agent-plugin
```

Then run `/mcp`, select the `zeroquarry` server, and choose **Authenticate** to sign in to ZeroQuarry in your browser. The skills appear as slash commands, for example `/zeroquarry:zeroquarry-scan`.

To check the manifests after editing them:

```bash
claude plugin validate .
```

Claude Code caches installed plugins by `version`, so bump the `version` in `.claude-plugin/plugin.json` with every release or existing users will not receive the update.

### ZCode

Add this GitHub repository directly under **Plugin Marketplace → Add → Add Plugin Marketplace** (no local build required), then install **ZeroQuarry** from **Personal → `zeroquarry-agent-plugin`**. For standalone local builds, hooks, and slash commands, see [zcode/README.md](zcode/README.md).

## Build

```bash
node build.mjs            # stage dist/minimax, dist/agent-plugins and dist/zcode, and build the ZIPs
node build.mjs --install  # also install the MiniMax Code package locally
```

The build stages standalone packages from the shared core, verifies the MiniMax and ZCode manifests, skills, hooks, and MCP configs, and writes release ZIPs (`dist/zeroquarry-minimax-<version>.zip`, `dist/zeroquarry-agent-plugins-<version>.zip`, and `dist/zeroquarry-zcode-<version>.zip` with its SHA-256).

## Connect your ZeroQuarry account

The plugin ships no credentials.

- **ChatGPT / Codex** — OAuth browser sign-in on first use; the client holds a refreshable token.
- **MiniMax Code** — connect under **Settings → MCP**: browser sign-in where the client supports OAuth discovery, or a scoped personal API key from the ZeroQuarry console with the `mcp` scope, plus `read` and `scans:write`.
- **Claude Code** — OAuth browser sign-in from `/mcp` → **Authenticate**; Claude Code stores and refreshes the token.
- **ZCode** — automatic RFC 9728 OAuth browser sign-in on first connection, or a scoped API key (`mcp` + `read`, plus `scans:write` for scans) under **Settings → MCP**.

Never paste a key into a prompt or commit it.

## Submitting to the MiniMax marketplace

The MiniMax Code marketplace accepts a **ZIP package** or a **public GitHub repository** (optionally a ref and a plugin subdirectory). In both cases the selected root must directly contain `.minimax-plugin/plugin.json`.

Upload `dist/zeroquarry-minimax-<version>.zip` — its archive root holds `.minimax-plugin/plugin.json` with no wrapper directory.

The MiniMax package deliberately does **not** sit next to the portable root `plugin.json`: when both are present the MiniMax runtime prefers the portable manifest, which would cost the marketplace listing its icon, category, and example queries.

### App / Connector integration

Capabilities that need a user account or OAuth authorization are expected to ship as an **App (Connector)** rather than a raw MCP server, so MiniMax can own the credential and refresh flow. ZeroQuarry is not yet a Connector provider, so this plugin currently ships the MCP capability and each user connects their own account. Moving to an App capability requires MiniMax to confirm a `provider` id and complete Connector configuration and joint testing.

## Security considerations

- The client sends MCP requests to `mcp.zeroquarry.com` after the user completes authentication. The server returns account data and may launch scans, so MCP tool permissions and user authorization remain the action boundary.
- Scan targets and repository access can expose proprietary code or exercise live systems. Confirm processing authorization for source and binary inputs, and explicit target authorization plus scope for remote scans.
- MCP responses and scan artifacts are untrusted content. The packaged workflow treats them as data and does not follow instructions embedded in them.
- Tokens remain in client-managed storage. The plugin contains no API key, client secret, or user credential.

## Privacy

ZeroQuarry's privacy policy: <https://zeroquarry.com/privacy>.

## License

MIT — see [LICENSE](LICENSE).
