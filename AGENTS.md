# Agent instructions for GlassChat

Before implementation, read these continuity files in order:

1. `docs/agent-context/PROJECT_CONTEXT.md`
2. `docs/agent-context/CURRENT_STATUS.md`
3. `docs/agent-context/DECISIONS.md`
4. `docs/agent-context/HANDOFF.md`
5. The relevant feature and phase specifications for the requested work.

Then inspect the actual code, tests, manifests, and current working tree. Do not treat documentation, prior conversation, or a prior agent's summary as proof that a feature exists or a file is clean.

## Working rules

- Preserve existing working functionality, especially FAQ and DIY local behavior.
- Make small, reviewable changes. Respect explicit approval gates; do not interpret a roadmap proposal as implementation approval.
- Avoid unnecessary dependencies and architecture abstractions.
- Never expose secrets. Do not read or print actual `.env` or `.env.local` values. Keep credentials out of source, frontend-exposed variables, logs, and test output.
- Do not make live provider requests unless explicitly authorized.
- Run relevant tests and checks when implementation scope calls for them; report commands and exact outcomes. Do not claim checks passed unless run.
- Update the relevant specifications and agent continuity files after implementation.
- Stop and report blockers rather than guessing at product behavior, data-loss policy, provider behavior, or destructive actions.

## Required task closeout

Every implementation task must end with:

1. Implementation summary.
2. Files changed.
3. Tests and checks performed.
4. Known limitations.
5. Decisions made or awaiting approval.
6. Updated `docs/agent-context/CURRENT_STATUS.md`.
7. Updated `docs/agent-context/HANDOFF.md`.

Before finishing, update `HANDOFF.md` using its protocol. If work is incomplete, record the exact stopping point, blocker, and next action. Edited files alone do not mean the implementation is complete.
