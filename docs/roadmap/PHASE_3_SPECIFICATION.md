# Phase 3 Specification — Workspace Foundation and Conversation Management

**Status:** Proposed plan, pending approval before implementation. Each stage should be independently reviewable. Deployment remains out of scope.

## Phase 3 goal

Move from a bot-launcher demo toward a personal workspace foundation with an explicit assistant/conversation model and a usable conversation lifecycle. Preserve the FAQ and DIY local behavior and the existing AI API boundary. Make persistence local-first as a direction, but approve the storage choice, data-loss behavior, and migration plan before coding it.

## Stage 3.1 — Domain and migration design

- **Objectives:** define assistant, conversation, message, and collection concepts; map FAQ/AI/DIY to built-ins; record current state-loss behavior and proposed migration.
- **Scope:** design docs and acceptance cases only; choose no database/ORM without explicit review.
- **Dependencies:** current bot metadata, ChatMessage/API contracts, product approval of local-first semantics.
- **Acceptance:** entity/relationship draft; decisions on built-in identity, conversation ownership, assistant deletion, migration, IDs, and storage scope; approval recorded in `DECISIONS.md` before implementation.
- **Testing:** none for a design-only stage; trace requirements to current tests and identify missing cases.
- **Completion gate:** approved model and storage options with security/privacy tradeoffs.

## Stage 3.2 — Workspace shell and assistant entry points

- **Objectives:** introduce stable workspace navigation and a dashboard-like entry point.
- **Scope:** navigation and responsive layout; retain all three built-in experiences and their local/remote distinction. Do not add custom assistant authoring yet.
- **Dependencies:** approved Stage 3.1 concepts; current modal behavior inventory.
- **Acceptance:** keyboard accessible navigation; each built-in opens correct experience; local FAQ/DIY answers remain local; AI path remains the API; responsive states are defined.
- **Testing:** rendered tests for navigation, bot selection, narrow/empty states, keyboard operation; existing bot behavior tests remain green.
- **Completion gate:** design review confirms no loss of current functionality.

## Stage 3.3 — Conversation state boundary

- **Objectives:** separate conversation lifecycle operations from individual chat view state.
- **Scope:** create/start/select conversation and associate it with assistant identity; choose an interface boundary suitable for a later persistence adapter. Avoid premature abstraction beyond agreed use cases.
- **Dependencies:** Stage 3.1 approved model and Stage 3.2 shell.
- **Acceptance:** switching between conversations selects the right message history; assistant association is stable; failed requests do not corrupt history; greeting/system instruction separation remains correct.
- **Testing:** unit tests for domain transformations and rendered lifecycle tests; API boundary tests ensure only intended turns are sent.
- **Completion gate:** behavior works in memory and data-flow boundaries are reviewable before persistence.

## Stage 3.4 — Local-first persistence decision and vertical slice

- **Objectives:** persist and restore a conversation with explicit local storage semantics.
- **Scope:** implement only the storage mechanism approved after evaluating browser support, privacy, quota, export, migration, and recovery. No cloud sync.
- **Dependencies:** approved storage design, versioned data format, Stage 3.3 lifecycle boundary.
- **Acceptance:** create/write/read/update/delete one conversation; restart restoration works; storage failure/quota has a recoverable UI state; user can clear or export data if those are part of the approved contract; schema migration and ownership/profile scope are tested.
- **Testing:** adapter tests, migration tests, storage error/quota tests, rendered restart/restore path, and privacy checks for logs/exports.
- **Completion gate:** data loss and deletion behavior documented; review confirms no credentials or unintended remote transmission.

## Stage 3.5 — Conversation management and collections

- **Objectives:** resume, rename, delete/archive, and find conversations; add simple collections only if approved as a small cohesive slice.
- **Scope:** lifecycle controls and search over approved fields; avoid advanced indexing and cross-device sync.
- **Dependencies:** Stage 3.4 persisted records; approved deletion and collection semantics.
- **Acceptance:** list/search/resume correct records; delete/archive has clear confirmation and outcome; no-result/empty/error states accessible; collection removal does not orphan/delete conversations unexpectedly.
- **Testing:** user journeys for sorting/search, rename, delete, collection operations, persistence and keyboard use.
- **Completion gate:** lifecycle verified against real persisted data and privacy scope.

## Stage 3.6 — Phase review and handoff

- **Objectives:** validate Phase 3 outcomes, document limitations, and prepare Phase 4 decision.
- **Scope:** acceptance review, documentation/status/handoff updates, deferred work register.
- **Dependencies:** prior approved stages.
- **Acceptance:** all stage gates linked to evidence; local bot behavior preserved; data model and migration notes current; open decisions clearly assigned.
- **Testing:** agreed regression suite and full relevant checks; report exact commands/results.
- **Completion gate:** product owner accepts Phase 3 and authorizes Phase 4 separately.

## Global controls

- Split any stage further if implementation exceeds a reviewable change.
- No stage implies deployment, accounts, cloud sync, RAG, or assistant marketplace.
- Never inspect actual environment secrets; never put credentials in frontend settings.
- Update `CURRENT_STATUS.md` and `HANDOFF.md` at every implementation-task close.
