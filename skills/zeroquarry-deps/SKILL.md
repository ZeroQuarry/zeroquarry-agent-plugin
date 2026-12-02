---
name: zeroquarry-deps
description: Use when the user asks whether pinned dependencies have known vulnerabilities or KEV matches, wants fix guidance for an advisory, or wants to check whether a package name is real or may be slopsquatting.
---

# Check dependency risk with ZeroQuarry

1. Call `list_skills` and load the relevant live skill using `load_skill`:
   - `outdated-dependencies` for vulnerable pinned versions and KEV matches via `get_dependency_watch`.
   - `slopsquatting` for a new or suspicious package name.
2. If the account serves `sdlc-dependency-updates`, load and follow that policy before suggesting remediation.
3. For dependency watch, report pending versus validated advisories, KEV matches, any existing `fix_state`, and the suggested fixed version when provided. This read is free and does not consume scan units.
4. For package-name checks, follow the live skill's registry checks. Do not claim a package is safe based only on its name or popularity.

Do not describe dependency watch as a general freshness check: it reports known-vulnerable pinned versions, not whether newer versions exist.
