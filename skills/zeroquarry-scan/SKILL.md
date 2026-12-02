---
name: zeroquarry-scan
description: Use when the user asks to run or review a ZeroQuarry source, basic-pass, binary, or authorized live-target security scan.
---

# Run or review a ZeroQuarry scan

1. Call `list_skills` and `get_account`. If the `get_started` tool is advertised (brand-new accounts before their first scan), call it and load `onboarding` if served.
2. Load the matching live skill with `load_skill`: `sast-basic`, `security-review`, `remote-scan`, or `binary-scan` (falling back to `zeroquarry` if not served). Load any supporting files it references (such as `references/severity-rubric.md` or `references/auth-options.md`).
3. Confirm the requested target and scan depth. Check tier and cost before launch. For private source repositories, use `check_repo_access`; never request credentials in chat.
4. For a live target, confirm that the user is authorized and confirm scope before calling `create_scan` with `authorized: true`.
5. Poll `get_scan` until terminal status. Use `get_scan_logs` to explain progress, `get_findings` for completed scans, and `get_report` when a report is requested.
6. Report the target, scan ID, final status, severity counts, and findings accurately. Keep candidates, validated findings, and inconclusive results distinct.

Do not start a scan just because the user mentioned a repository. Do not record finding verdicts without the user's explicit confirmation. Never treat silence or absence from a later scan as proof a finding was fixed.
