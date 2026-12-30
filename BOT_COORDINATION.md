# Coordination across sessions

Use the repository for public decisions and the private coordination service for live work. A new session needs access to the relevant system. No conversation history is synchronized by these files.

| Role | Responsibility | Handoff |
| --- | --- | --- |
| Ren | Independent discovery and document connections | Provide a versioned package with ordered coverage, sources, limitations and exclusions. A delivered package is not evidence of current activity. |
| Grok | First-pass review of redacted local fragments | Record replies, checkpoints and holds. Automatic batch transitions apply only to the prepared queue. |
| Codex | Reconcile packages and original pages, maintain software, test releases | Report source coverage, differences, unresolved claims and verified release status. |

## Private workflow

On an authorized workstation use the owner-installed `gah-coord` helper. It reads live checkpoints on demand. Use `gah-coord status` for current work and `gah-coord history` for recent handoffs. Use the same commands on the NAS if installed there. Never copy private output to a public issue.

1. Look for an existing task first. Distinguish discovery from independent review of the same records. Leave the running DS9 queue to its supervisor.
2. For separate work use `gah-coord claim TASK SESSION` with a stable task slug and a unique session slug. A live claim by another session blocks your claim. Renew with the same command before the four-hour lease expires.
3. Use `gah-coord note TASK SESSION "checkpoint and next step"` to record progress. Use `release` in place of `note` to hand back unfinished work, or `done` to record completion with verification. Keep summaries free of personal data and secrets.
4. Incoming research requires a separate review. Compare source page, document ID, scope, existing anchors and known corrections. Retain uncertain material on hold. Verify release against the live reader before marking publication complete.

A first pass, a matching text hash and a verified editorial finding are different outcomes. Do not add their counts together. If only GitHub is connected, use existing issues and pull requests for public coordination and disclose that private queue status is unavailable. Do not infer a handoff from silence.
