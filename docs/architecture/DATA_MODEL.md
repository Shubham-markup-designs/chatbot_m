# GlassChat Proposed Data Model

**Status:** Conceptual entities only; not implemented. No database, ORM, or physical schema is selected.  
**Last reviewed:** 2026-12-09

## Ownership boundary

Every persisted record belongs to exactly one workspace. Workspace-scoped records must carry or derive an immutable `workspaceId`; every query, search, file operation, relationship lookup, export, and deletion must enforce that scope server-side. A client-supplied identifier is never proof of ownership. Provider credentials should belong to protected provider configuration, never to prompts, messages, or export bundles. Local-only mode still needs isolation between workspace profiles if multiple profiles are supported.

## Proposed entities

| Entity | Main fields (conceptual) | Relationships |
|---|---|---|
| **Workspace** | `id`, `ownerId?`, `name`, `createdAt`, `updatedAt`, `storageMode`, `schemaVersion` | Has assistants, conversations, collections, prompts, provider configs, sources, usage records. `ownerId` applies if accounts arrive. |
| **Assistant** | `id`, `workspaceId`, `kind` (built-in/custom), `name`, `description`, `instructions`, `defaults`, `capabilities`, timestamps, `deletedAt?` | Belongs to workspace; referenced by conversations; may reference provider configuration and prompt templates. Built-in definitions may be versioned system records. |
| **ProviderConfiguration** | `id`, `workspaceId`, `providerKey`, `label`, protected `credentialRef`, allowed models, settings, status, timestamps | Belongs to workspace or protected service scope. Referenced by assistant defaults/conversation selection. Raw secrets must not be returned to clients or included in logs/exports. |
| **Conversation** | `id`, `workspaceId`, `assistantId`, `title`, `status`, `createdAt`, `updatedAt`, `lastMessageAt`, optional provider/model selection | Belongs to one workspace and one assistant; has ordered messages; optionally belongs to a collection. |
| **Message** | `id`, `workspaceId`, `conversationId`, `sequence`, `role`, `content`, timestamps, `state`, optional response metadata | Belongs to one conversation/workspace. Avoid duplicating private content into logs or analytics. |
| **Folder or Collection** | `id`, `workspaceId`, `name`, `parentId?`, timestamps | Contains conversations through a collection link or nullable collection reference. Decide whether nesting is supported before physical schema. |
| **Attachment** | `id`, `workspaceId`, `conversationId?`, `sourceName`, `mediaType`, `size`, `storageRef`, checksum, scan/processing state, timestamps, `deletedAt?` | Belongs to workspace; may be attached to messages or knowledge sources. Storage reference is private and access-checked. |
| **KnowledgeSource** | `id`, `workspaceId`, `name`, `sourceType`, `attachmentId?`, version, ingest state, timestamps, `deletedAt?` | Has chunks; may originate from an attachment or explicit connector. |
| **KnowledgeChunk** | `id`, `workspaceId`, `sourceId`, `sourceVersion`, sequence, text/ref, metadata, optional embedding ref | Belongs to one source/workspace. Retrieval must filter workspace and active source version before ranking. |
| **PromptTemplate** | `id`, `workspaceId`, `name`, `body`, variables, category, timestamps | Belongs to workspace; optionally associated to an assistant. Insertions should be explicit and previewable. |
| **UsageRecord** | `id`, `workspaceId`, `conversationId?`, `messageId?`, provider/model, input/output usage, estimate flag, timestamp | Belongs to workspace and optional generation. Keep reported metrics distinct from estimates. |

## Relationships and lifecycle

- Workspace 1:N Assistant, Conversation, Collection, PromptTemplate, ProviderConfiguration, KnowledgeSource, UsageRecord.
- Assistant 1:N Conversation. Conversation 1:N ordered Message. Collection N:M Conversation if users may place an item in multiple collections; otherwise a nullable collection relationship is simpler. Decide before implementation.
- Conversation/Message may reference Attachment; Attachment may be promoted to a KnowledgeSource. KnowledgeSource 1:N versioned KnowledgeChunk.
- UsageRecord may refer to a generation/message but must not require retaining message content.
- Deleting a workspace must cascade or schedule deletion of all associated data, derived chunks/index entries, files, and credentials according to an explicit retention policy. Soft-delete versus immediate physical deletion is pending.
- Assistant deletion must define whether conversations remain with a preserved assistant snapshot or are deleted; recommended proposal is preserve conversation content plus a minimal immutable assistant snapshot, subject to privacy review.

## Integrity and isolation requirements

1. Enforce unique IDs within a global namespace or include workspace scope in compound keys.
2. Enforce relationship consistency: a conversation cannot point to an assistant, folder, or file owned by another workspace.
3. Apply workspace filtering before retrieval/search ranking, not only after results are returned.
4. Make import/export validate schema version and remap identifiers to avoid collisions or cross-workspace references.
5. Keep derived data traceable to source version so source deletion/replacement invalidates chunks and embeddings.
6. Define encryption at rest/in transit, credential storage, backup, and deletion behavior before selecting infrastructure.

## Pending design choices

Local browser storage technology; whether backend stores conversation data in Phase 3; account/owner semantics; collection cardinality/nesting; message edit/version behavior; retention and tombstone semantics; attachment object storage; embedding representation; and migration/versioning mechanism all require design review. Do not infer a database or ORM from these conceptual entities.
