# GlassChat Feature Specification

**Status:** Proposed scope for future phases. Acceptance criteria are planning gates, not evidence that a feature exists or approval to implement it.  
**Last reviewed:** 2026-12-09

Priorities: Must, Should, Could, Later. Phases follow [ROADMAP.md](../roadmap/ROADMAP.md). Cross-cutting requirements: accessible keyboard/screen-reader behavior; narrow-screen support; server-side validation; bounded work; secrets excluded from frontend and logs; ownership isolation before multi-user storage.

## 1. Workspace dashboard and navigation

- **Purpose/user story:** As a personal user, I want one stable home for my assistants and work so I can resume a task quickly.
- **Behavior:** Dashboard offers recent conversations, assistant entry points, search/navigation, empty/loading/error states, and responsive layout. Current UI is a bot launcher and modal, not a dashboard.
- **Edge cases:** empty workspace, deleted assistant referenced by recent item, large recent list, narrow viewport, unavailable persistence.
- **Dependencies/security:** Phase 3 conversation/assistant records and chosen local store; do not expose another workspace's records.
- **Acceptance:** keyboard-operable navigation; empty and populated states; opening an item selects the expected assistant/conversation; layout works at supported breakpoints.
- **Priority/phase:** Must / Phase 3.

## 2. Built-in and custom assistants

- **Purpose/user story:** Choose a ready assistant or tailor one to repeated work.
- **Behavior:** Built-ins have stable identity and capability metadata; custom assistants have editable name, description, instructions, optional model defaults, and duplicate/delete actions. Preserve current FAQ and DIY local answer behavior during migration.
- **Edge cases:** invalid/duplicate names, empty instructions, deleting an assistant with conversations, unsupported provider/model, built-in edits.
- **Dependencies/security:** unified assistant model (Phase 3), authoring (Phase 4), provider configuration (Phase 5); treat instructions as untrusted data and never store credentials in them.
- **Acceptance:** built-ins remain usable; custom assistant can be created, edited, selected, and deleted with a clear conversation policy; built-ins cannot be accidentally destroyed.
- **Priority/phase:** Must for built-in continuity, Should for authoring / Phases 3–4.

## 3. Unified chat interface

- **Purpose/user story:** Use assistants through consistent, predictable conversation controls.
- **Behavior:** shared message display/composer with assistant identity, pending/error states, retry where valid, and later streaming/response actions. Local assistants and remote AI must remain clearly distinguished in capability and data handling.
- **Edge cases:** empty/overlong input, transport failure, provider unavailable, duplicate submit, cancellation, malformed response, very long history.
- **Dependencies/security:** assistant/conversation model; API contracts; provider controls. Validate at both client and server boundaries; never render untrusted output as executable markup.
- **Acceptance:** accessible roles and labels; request history is correct; cancellation/error leaves recoverable state; API limits are communicated without leaking raw server details.
- **Priority/phase:** Must / Phases 2–3; streaming controls later.

## 4. Conversation lifecycle and management

- **Purpose/user story:** Save, find, continue, rename, and remove work.
- **Behavior:** create a conversation under an assistant; resume, rename, archive/delete; define title generation and retention; current AI state is in memory and resets with component lifecycle.
- **Edge cases:** first message failure, concurrent edits, deleted assistant, migration from old format, storage quota, interrupted write.
- **Dependencies/security:** Phase 3 storage decision and ownership model. Apply ownership on every read/write/delete.
- **Acceptance:** lifecycle survives supported app restarts; deletion is confirmed and effective; recovery/empty states are understandable; history sent to provider matches selected conversation.
- **Priority/phase:** Must / Phase 3.

## 5. Folders, collections, and search

- **Purpose/user story:** Group and locate conversations as work grows.
- **Behavior:** optional collections, move/unfile, text search over allowed metadata/content, sorting and filtering.
- **Edge cases:** duplicate names, nested collection policy, deleted collection, no matches, indexing lag, sensitive search terms.
- **Dependencies/security:** persisted conversation lifecycle (Phase 3); content indexing and privacy review. Search results must be workspace-scoped.
- **Acceptance:** create/rename/delete collection; moving never deletes a conversation; search returns only authorized items and communicates no-result state.
- **Priority/phase:** Should / Phase 3.

## 6. Workspace preferences

- **Purpose/user story:** Set defaults that make the workspace comfortable and predictable.
- **Behavior:** define theme, layout, default assistant/provider/model, response preferences, and privacy controls as approved. Settings have explicit scope and persistence.
- **Edge cases:** invalid/stale model default, storage unavailable, preference migration, system theme changes.
- **Dependencies/security:** Phase 3 shell and persistence; provider catalog in Phase 5.
- **Acceptance:** each preference has a clear effect and reset path; unsupported defaults fall back safely; settings persist according to documented storage mode.
- **Priority/phase:** Should / Phase 3, provider settings in Phase 5.

## 7. Prompt library

- **Purpose/user story:** Reuse prompts without rewriting them.
- **Behavior:** create, edit, categorize, search, insert, and optionally associate templates with assistants; variable fields may be added after safe interpolation design.
- **Edge cases:** missing variables, long prompt, deleted category, conflicting edits.
- **Dependencies/security:** preferences and local persistence; custom assistants helpful but not required.
- **Acceptance:** templates can be added, edited, inserted without sending automatically, and deleted; substituted text is previewable.
- **Priority/phase:** Should / Phase 7.

## 8. Attachments and document conversations

- **Purpose/user story:** Ask questions about explicitly selected files.
- **Behavior:** attach supported file types, show upload/processing state, associate files with a conversation, allow removal and explain provider transmission.
- **Edge cases:** oversized, malformed, encrypted, duplicate, unsupported, or malicious files; interrupted upload; provider rejection.
- **Dependencies/security:** Phase 6 processing/storage design, Phase 5 provider capabilities. Enforce size/type limits, malware/content handling policy, access checks, retention and deletion of source/derived data.
- **Acceptance:** user sees file identity and processing outcome; rejected files fail safely; only selected content is sent/indexed; deletion is traceable across derived data.
- **Priority/phase:** Could / Phase 6.

## 9. Knowledge management and RAG

- **Purpose/user story:** Reuse personal notes and documents with grounded answers.
- **Behavior:** manage knowledge sources, ingest/version/delete, retrieve relevant chunks, show citations/source passages, and distinguish sourced facts from general model output.
- **Edge cases:** stale/deleted source, duplicate document, poor retrieval, prompt injection in source, no relevant chunk, re-index failure.
- **Dependencies/security:** attachments, storage abstraction, retrieval evaluation, provider interface; no vector store/database choice yet. Isolate indexes and verify source ownership on retrieval.
- **Acceptance:** answer citations resolve to authorized source passages; deleted sources cannot be retrieved; prompt-injected content is treated as data; retrieval quality has an agreed evaluation set.
- **Priority/phase:** Could / Phase 6.

## 10. AI providers and model selection

- **Purpose/user story:** Choose among configured providers/models with understandable capabilities.
- **Behavior:** list supported configured options, capability/availability, select default or per-chat option, route through provider-neutral contracts. Gemini is the current sole cloud adapter.
- **Edge cases:** bad credentials, rate limits, model retirement, unsupported features, provider outage, user selecting a model unavailable to an assistant.
- **Dependencies/security:** Phase 5 provider catalog and configuration UI; secrets stay in backend/platform secret storage.
- **Acceptance:** unsupported options cannot be selected; errors are sanitized; provider/model used is visible when relevant; adding an adapter does not require UI to understand SDK-specific payloads.
- **Priority/phase:** Should / Phase 5.

## 11. Streaming and response controls

- **Purpose/user story:** Observe and control longer responses.
- **Behavior:** optional token streaming, stop generation, regenerate, edit-and-resend, copy, and response formatting as provider capabilities permit.
- **Edge cases:** stream disconnect, partial response, repeated stop, regenerate without prior request, provider without streaming.
- **Dependencies/security:** API streaming contract, provider capabilities, Phase 5. Apply cancellation and output safety across partial events.
- **Acceptance:** partial output is marked; stop releases server resources; reconnect/error behavior is defined; non-stream provider still works.
- **Priority/phase:** Could / Phase 5.

## 12. Usage and cost visibility

- **Purpose/user story:** Understand resource consumption before it surprises me.
- **Behavior:** display provider-reported token/usage details or clearly labeled estimates, filter by period/assistant, explain missing data.
- **Edge cases:** providers omit usage, changed pricing, retries, estimates differ from billing.
- **Dependencies/security:** provider metadata and usage records (Phase 5); pricing source and update process.
- **Acceptance:** estimates are labeled; reported versus estimated values are distinguishable; no unsupported billing claim is shown.
- **Priority/phase:** Could / Phase 7.

## 13. Authentication and cloud synchronization

- **Purpose/user story:** Optionally access a workspace across devices.
- **Behavior:** account lifecycle, authentication, device/session management, sync state/conflict resolution, and account deletion only after threat and data-flow design.
- **Edge cases:** offline edits, token expiry, account recovery, conflict, revoked device, partial deletion.
- **Dependencies/security:** Phase 8; identity provider and hosting selection require approval. Strict tenant isolation, encryption, CSRF/session controls, abuse limits, and audit policy are mandatory.
- **Acceptance:** unauthorized users cannot read or mutate another workspace; sync conflicts are recoverable; account deletion and export are verified end-to-end.
- **Priority/phase:** Later / Phase 8.

## 14. Data export, deletion, and backup

- **Purpose/user story:** Retain control of my data and recover from loss.
- **Behavior:** export documented formats; delete selected/all records; provide backup/restore appropriate to local or cloud mode; explain coverage and retention.
- **Edge cases:** partial export, corrupt archive, deletion during sync, derived knowledge records, unavailable backup.
- **Dependencies/security:** persistence model, attachment/RAG deletion graph, Phase 8 cloud controls as applicable.
- **Acceptance:** export is parseable and contains the promised records; deletion removes primary and derived data according to policy; restore validates archive and prevents cross-workspace import.
- **Priority/phase:** Must for data controls / Phase 8; local export/delete design begins with Phase 3 persistence.

## 15. Advanced productivity capabilities

- **Purpose/user story:** Turn conversations into repeatable work.
- **Behavior:** proposed actions include conversation summaries, task extraction, structured output, workflows, and integrations, each opt-in and reviewable before external side effects.
- **Edge cases:** incorrect extraction, duplicate action, integration outage, unsafe requested action, permission revoked.
- **Dependencies/security:** mature assistant model, usage/error handling, integration permission model; no action executes without explicit confirmation.
- **Acceptance:** user can inspect and edit generated artifacts before saving or sending; actions are auditable and idempotent where possible.
- **Priority/phase:** Later / Phase 7+.
