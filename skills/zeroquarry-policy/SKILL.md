---
name: zeroquarry-policy
description: Use when the user asks to load, explain, or apply their organization's ZeroQuarry security, SDLC, or compliance policies.
---

# Load ZeroQuarry organization policy

1. Call `list_skills` and identify the account's served organization policy skills, such as `sdlc-*`, `compliance-*`, or other account-specific entries.
2. Load all policy skills relevant to the current task with `load_skill`. If the user asks for the complete policy, load every served policy skill.
3. Summarize the active obligations and state clearly if a skill could not be loaded. Apply those instructions to the rest of the work.
4. If no organization policy skills are served, say so plainly and load the `zeroquarry` entrypoint skill.

Do not infer an organization's policy from generic security guidance, and do not copy account-specific policy into this plugin.
