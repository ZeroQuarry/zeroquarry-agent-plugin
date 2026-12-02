---
description: Launch or review a ZeroQuarry security scan (source, basic pass, binary, or authorized remote target) using the live MCP skills pack
argument-hint: "[repo URL, local path, binary path, or authorized target URL] [optional: basic|full|remote|binary]"
---

Use the ZeroQuarry MCP server's live skills pack to handle this security scan request: $ARGUMENTS

1. Call `list_skills` and `get_account` on the ZeroQuarry MCP server. If the tool list includes `get_started` (advertised only until the account's first scan), call it too.
2. Load the matching specialist skill via `load_skill`:
   - `sast-basic` for a quick, capped-cost basic pass (`deterministic` or `verified`)
   - `security-review` for a full source-mode security review (load its `references/severity-rubric.md` supporting file when triaging findings)
   - `remote-scan` for an authorized live URL or host scan (load `references/auth-options.md` if authenticated testing is requested)
   - `binary-scan` for an APK, JAR, firmware image, or other compiled artifact
   - Fallback to `zeroquarry` if the specialized skill is not served by this account's policy.
3. Follow the loaded skill faithfully: confirm scope, cost, and tier eligibility before calling `create_scan`; verify private repository cloneability with `check_repo_access`; never request credentials or secrets in chat; and never record a finding verdict without the user's explicit confirmation.
