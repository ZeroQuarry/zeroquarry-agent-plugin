---
description: Load and apply this organization's live ZeroQuarry security and SDLC policy skills served over MCP
argument-hint: "[optional: task or topic to filter relevant policy skills]"
---

Apply this organization's ZeroQuarry security policy skills before continuing with: $ARGUMENTS

1. Call `list_skills` on the ZeroQuarry MCP server to see the live catalog served for this account.
2. Identify every org policy skill served (such as `sdlc-*`, `compliance-*`, or other org-specific policy skills).
   - If no org policy skills are served for this account, say so plainly, load the `zeroquarry` entrypoint skill via `load_skill`, and proceed with the user's request.
   - If org policy skills are served, load all relevant ones (or all of them when no specific topic is given) using `load_skill`.
3. Summarize the active policy obligations concisely, state clearly if any skill failed to load, and follow those policies for commits, branches, pull requests, dependencies, CI changes, secret handling, and findings for the rest of the session.
