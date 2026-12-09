# GlassChat Product Requirements Document

**Status:** Product direction confirmed; most capabilities below are proposals until their phase is approved.  
**Last reviewed:** 2026-12-09

## Product vision

GlassChat is a personal AI workspace: one calm, cohesive environment for using assistants, organizing conversations, reusing knowledge, and completing everyday work. The present application is a chatbot playground and foundation, not yet the workspace described here.

## Problem

People use separate chat tools, prompts, files, and notes for different tasks. Context is difficult to reuse, assistants are hard to tailor, and users have limited control over where data is stored or which model handles a task. GlassChat aims to bring these activities together while making privacy, provider choice, and user control understandable.

## Target users and use cases

- Individuals who want one place for general questions, writing, planning, learning, and lightweight research.
- People who repeat specialized workflows and want assistants and prompt templates for them.
- Users who need to organize discussions and reuse their own notes or documents.
- Privacy-conscious users who need clear local, provider, export, and deletion controls.

Initial product validation should focus on an individual working alone. Team collaboration, shared administration, and enterprise policy are not assumed.

## Product principles

1. Keep a cohesive workspace while preserving clear assistant identity and behavior.
2. Make user data ownership, persistence location, and provider transmission explicit.
3. Preserve the useful local FAQ and DIY behavior during migration.
4. Prefer incremental releases with demonstrable value and approval gates.
5. Keep provider-specific code behind replaceable interfaces.
6. Make core interactions accessible, responsive, and recoverable from errors.
7. Do not claim privacy, security, or reliability properties that have not been implemented and verified.

## Confirmed decisions and proposals

Confirmed: GlassChat's product direction is a personal AI workspace; Gemini is the initial cloud provider; provider architecture remains replaceable; deployment/hosting is the final roadmap phase; implementation is incremental with approval gates; existing FAQ and DIY local behavior must be preserved during migration.

Proposed: local-first persistence, custom assistants, collections, prompt library, attachments/RAG, accounts, cloud sync, and usage reporting. Each requires feature-level design and approval before implementation. Phase ordering below is planning guidance, not authorization to implement every idea.

## Core modules

1. Workspace shell, dashboard, and navigation.
2. Built-in and user-created assistants.
3. Unified conversation experience and lifecycle.
4. Search, folders/collections, and prompt library.
5. Preferences and provider/model configuration.
6. Attachments, knowledge sources, and retrieval.
7. Usage transparency, export, deletion, backup, and optional synchronization.

## User journeys

### Start a conversation

Open the workspace, choose a built-in or custom assistant, start or continue a conversation, review the assistant's provider/model where relevant, and receive a response. Later versions may stream responses and attach context. Errors and cancellation must leave the conversation understandable and usable.

### Organize and resume work

Find a prior conversation, rename it, optionally place it in a collection, and continue it with its prior context. Until persistence is implemented, this is a proposal and current conversations are in-memory only.

### Create a specialized assistant

Start from a built-in assistant or a blank template, set its name, instructions, and optional defaults, preview it, and save it. Credentials must remain in protected configuration and never in assistant-authored prompts.

### Reuse knowledge

Add a document or source, understand how it will be stored and processed, ask questions against it, inspect cited source passages where available, and delete the source and derived data. This journey is proposed for the later knowledge phase.

## Functional requirements

- **FR-1 Workspace navigation:** present stable navigation for assistants, conversations, prompts, knowledge, and settings as those modules become available.
- **FR-2 Assistants:** distinguish built-in from custom assistants and expose each assistant's purpose and supported capabilities.
- **FR-3 Chat:** provide accessible message history, composer, loading/error state, cancellation where supported, and clear response completion.
- **FR-4 Conversation lifecycle:** create, rename, archive/delete, and resume conversations with explicit persistence semantics.
- **FR-5 Organization:** support collection assignment and search without losing unfiled conversations.
- **FR-6 Preferences/prompts:** manage personal defaults and reusable prompt templates with safe editing and preview.
- **FR-7 Provider/model:** allow only configured, compatible providers/models; report unavailability without exposing credentials.
- **FR-8 Knowledge:** ingest only explicitly selected sources and make retrieval provenance visible.
- **FR-9 Data control:** provide user-initiated export, deletion, and backup/restore behaviors appropriate to the selected storage mode.
- **FR-10 Transparency:** show useful usage/cost data only when provider data supports accurate calculation.

## Non-functional requirements

- Type-safe contracts at frontend/API boundaries and server-side validation for untrusted input.
- Responsive performance for the expected personal workspace scale; measurable budgets are to be set before launch.
- Recoverable errors, bounded requests, timeouts, cancellation, and no accidental duplicate submissions.
- Keyboard and screen-reader operability; responsive layouts for narrow and wide screens.
- Maintainable provider boundary and storage abstraction without prematurely choosing a database or ORM.
- Production readiness, monitoring, backup and deployment controls are release gates in the final phase.

## Security and privacy requirements

- Keep provider credentials server-side or in a platform-approved secret store; never in frontend-exposed variables, source, logs, or exported prompt content.
- Treat conversation text, prompts, attachments, retrieved chunks, and provider output as sensitive user data.
- Validate and bound inputs, restrict file types and size when uploads exist, and defend against prompt injection in retrieved content.
- Establish workspace ownership checks before multi-user persistence or cloud sync; every query and object operation must be tenant-scoped.
- Define retention, deletion propagation, encryption, and backup behavior before enabling persistence or synchronization.
- Explain what leaves the device and which provider receives it; do not imply local-only operation when a cloud provider is used.
- Avoid logging message bodies and credentials. Apply least privilege and audit access to sensitive operations.

## Accessibility and responsive requirements

- Use semantic landmarks, labeled controls, visible focus, logical keyboard order, and announcements for asynchronous results and errors.
- Preserve readable contrast, zoom, text reflow, and reduced-motion preferences.
- Make navigation, assistant selection, message actions, dialogs, and composer usable without pointer input.
- Define and test small-screen behavior before each workspace surface ships.

## Feature priorities

Priority is relative to a first useful personal workspace, not a commitment that every feature ships in the first complete release.

- **Must:** workspace shell; built-in assistants; dependable chat; conversation lifecycle; local persistence decision and implementation; accessible controls; privacy and data controls appropriate to the chosen storage.
- **Should:** custom assistants; collections and search; preferences; prompt templates; provider/model selection among configured options.
- **Could:** attachments, document conversations, knowledge retrieval, usage estimates, streaming controls, advanced productivity actions.
- **Later:** cloud accounts/sync, sharing, collaboration, multi-user administration, provider marketplace, deployment/hosting operations.

Priority and phase assignment for each feature is detailed in [FEATURE_SPECIFICATION.md](FEATURE_SPECIFICATION.md).

## Explicit non-goals

- Replacing every general-purpose AI product or supporting every provider at launch.
- Team collaboration, public assistant marketplace, or social feed in the initial personal workspace.
- Training foundation models or silently using private workspace content for training.
- Uploading or indexing files without explicit user action and an explained retention policy.
- Selecting a database, ORM, vector database, or cloud vendor before requirements and tradeoffs are reviewed.
- Treating deployment as an early phase; hosting is intentionally last.

## Success criteria

Before each phase, establish measurable baselines. Candidate outcomes include: users can start and resume a conversation without losing context; users can locate a saved conversation; assistant/provider settings are understandable; local FAQ/DIY behavior remains available; accessibility checks pass for primary journeys; no credential appears in frontend bundles/logs; deletion/export behavior is verifiable; and task completion/user feedback improves against the current playground. Numerical targets remain pending product approval.
