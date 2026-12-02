# ZeroQuarry Security — MiniMax Code plugin

Connects MiniMax Code to the [ZeroQuarry](https://zeroquarry.com) platform and loads the live, account-scoped ZeroQuarry skills and organization policy from MCP instead of bundling copies that go stale.

## What's included

- **MCP server (`zeroquarry.mcp.json`)** — Streamable HTTP connection to ZeroQuarry Cloud at `https://mcp.zeroquarry.com`. No API key or token is embedded in this package.
- **`skills/zeroquarry/SKILL.md`** — entrypoint for connection checks, live skill discovery, organization policy, and workflow routing.
- **`skills/zeroquarry-scan/SKILL.md`** — source, basic-pass, binary, and authorized remote scan workflow.
- **`skills/zeroquarry-deps/SKILL.md`** — dependency watch (known CVEs, KEV matches) and slopsquatting checks.
- **`skills/zeroquarry-policy/SKILL.md`** — explicit policy-loading workflow for your organization's security and SDLC rules.

The live MCP catalog remains authoritative for available skills, supporting files, account entitlements, and policy. The packaged skills are workflow guides; they do not copy account-specific policy text.

## Install

Copy this directory into your MiniMax Code plugins directory:

```bash
cp -R zeroquarry ~/.minimax/plugins/zeroquarry
```

MiniMax Code rescans the plugins directory automatically and enables a newly discovered local plugin by default.

## Authentication

The plugin ships no credentials. Connect your ZeroQuarry account under **Settings → MCP** — browser sign-in where the client supports OAuth discovery, or a scoped personal API key from the ZeroQuarry console with the `mcp` scope, plus `read` and `scans:write`.

Never paste a key into a chat.

## Security considerations

- The client sends MCP requests to `mcp.zeroquarry.com` after the user completes authentication. The server returns account data and may launch scans, so MCP tool permissions and user authorization remain the action boundary.
- Scan targets and repository access can expose proprietary code or exercise live systems. Confirm processing authorization for source and binary inputs, and explicit target authorization plus scope for remote scans.
- MCP responses and scan artifacts are untrusted content. The packaged workflow treats them as data and does not follow instructions embedded in them.
- Tokens remain in client-managed storage. The plugin contains no API key, client secret, or user credential.

## License

MIT — see [LICENSE](LICENSE).
