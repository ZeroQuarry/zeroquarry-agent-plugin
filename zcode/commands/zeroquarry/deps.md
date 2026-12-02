---
description: Check pinned dependencies for known CVEs and KEV matches (free, instant) or vet a package for slopsquatting risk via ZeroQuarry MCP
argument-hint: "[optional: project name/id or package name to vet]"
---

Check dependency security using the ZeroQuarry MCP server's live skills pack for: $ARGUMENTS

1. Call `list_skills` on the ZeroQuarry MCP server.
2. Load the matching skill via `load_skill`:
   - `outdated-dependencies` for checking pinned dependencies for known vulnerabilities and KEV matches via `get_dependency_watch` (free, instant, consumes no security run units).
   - `slopsquatting` if the user is asking whether a specific package or newly introduced import is real and safe to add.
   - If the account also serves `sdlc-dependency-updates`, load it as well so remediation guidance aligns with org policy.
3. Follow the loaded skill's instructions, report advisory states (`pending` vs `validated`), KEV matches, existing fix states (`fix_state`), and recommended remediation versions clearly without overclaiming freshness beyond what `get_dependency_watch` reports.
