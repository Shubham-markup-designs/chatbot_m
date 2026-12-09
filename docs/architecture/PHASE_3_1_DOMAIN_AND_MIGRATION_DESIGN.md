# Phase 3.1 — Domain and Migration Design

**Status:** Design proposal; user approval is required before storage decisions or Phase 3.2 implementation. No schema, migration, persistence, or application feature was implemented.
**Reviewed:** 2026-12-09

## 1. Executive summary

GlassChat currently has three assistant experiences but no durable workspace domain. FAQ and DIY/support keep messages in React component state and answer locally. AiBot keeps its conversation in component memory and sends bounded history to the existing Fastify API. Reloading or unmounting loses those conversations. No IndexedDB, SQLite, localStorage, database, or sync layer is currently used for chat data.

**Recommendation for approval:** start with one local workspace and a small repository boundary backed by browser IndexedDB. Keep the record format versioned and storage API replaceable. IndexedDB is built into target browsers, stores structured data and Blobs, supports indexes and transactions, and avoids shipping/running a SQLite WebAssembly engine before query needs justify it. Do not store provider secrets in it. SQLite/WASM remains a reasonable later option if relational query needs, larger local datasets, or a shared SQL model justify its added runtime and browser integration complexity.

This is a technical recommendation, not a confirmed product decision. Browser storage is best-effort unless the browser grants persistent storage and users can still clear it. A local-first implementation therefore needs an honest data-loss message, export/restore plan, quota/error handling, and an approved retention policy before it is called durable.

## 2. Existing architecture findings

Repository observation (not future design):

- `apps/web` is a React/TypeScript/Vite SPA. `App.tsx` selects among `faq`, `ai`, and `diy` in a modal. Bot metadata is a small static `bots` array; there is no route-based workspace shell.
- `FaqBot` and `SupportBot` own message/draft arrays in component state and invoke local knowledge/keyword helpers. `diy` is the metadata key; the component is named SupportBot.
- `AiBot` owns prompt, visible message list, loading, error, retry, and truncation state. `conversation.ts` defines message/history helpers and request lifecycle. The initial greeting is display-only and excluded from API history. There is no persisted conversation ID.
- `chatApi.ts` sends the conversation to `POST /api/chat` with an `AbortSignal`; API request/response types are currently frontend-local.
- `apps/api` validates requests and delegates to provider-neutral `AIService`/`AIProvider`; Gemini is selected by the factory. `GEMINI_API_KEY` is backend configuration only. Preserve this boundary.
- `packages/shared` currently exports health response schema/type only. It is not yet the home of chat workspace entities.
- Existing tests include Node tests for API/chat helpers, route/provider tests, a Vitest/jsdom smoke test, and rendered AiBot tests. Test scripts are workspace-local.
- Chat state is lost on page reload, modal/bot unmount, or process exit; there is nothing to migrate from prior versions on disk.

Actual local `.env` and `.env.local` files were not inspected. No database or ORM exists in the current package manifests.

## 3. Proposed domain model

The initial local-first slice should support one default local Workspace, built-in assistants, custom assistant records only if separately approved, conversations/messages, one workspace preference record, and collections if they remain in Phase 3 scope. User authentication and cloud ownership are deferred. IDs should be opaque stable IDs (for example UUIDs), timestamps UTC, and persisted records schema-versioned at the store/export level.

| Entity | Responsibility and important fields | Relationships and ownership | Local-first requirement |
|---|---|---|---|
| **Workspace** | Boundary for user-owned data: `id`, `name`, `createdAt`, `updatedAt`, `dataVersion`, `kind` (local/cloud only if needed) | Root owner of every assistant, conversation, collection, preference, and provider reference. In the first local-only release, a single default workspace is sufficient. All queries still include workspace scope to avoid a future unsafe global-store assumption. | Required as the logical root; one local workspace initially. |
| **User** | Future authenticated principal: `id`, identity-provider subject, lifecycle metadata; no password or provider secret in workspace records | Future user may own one or more workspaces. Identity tokens/credential material belong to the auth boundary, not browser workspace rows. | Not required before accounts. A local profile label is not an authenticated User. |
| **Assistant** | Stable assistant identity/metadata: `id`, `workspaceId?`, `kind` (`builtin`/`custom`), `builtinKey?`, `name`, `description`, `capabilities`, timestamps, `archivedAt?` | Built-ins have stable keys and may be defined in code; custom assistants are workspace-owned. Referenced by conversations. Never use display name as a foreign key. | Built-in identity is required to associate a new conversation; persisted custom assistants are a later stage. |
| **AssistantConfiguration** | Behavior/config revision: `id`, `assistantId`, `revision`, `instructions`, safe UI defaults, capability settings, optional provider/model preference IDs, `createdAt` | Belongs to an assistant/workspace. Secrets are not configuration fields. A conversation should retain the selected revision or a minimized configuration snapshot so later edits do not silently rewrite context. | Basic built-in configuration can remain code-defined initially. Persist custom revisions in Phase 4. Decide snapshot semantics before custom editing. |
| **Conversation** | Unit of resumable work: `id`, `workspaceId`, `assistantId`, title, lifecycle state, created/updated/last-message times, optional selected config revision and safe provider/model IDs | Belongs to exactly one workspace and one assistant. Recommended immutable assistant association; reassignment should be an explicit “continue with another assistant” operation that creates a new conversation or explicit fork. | Required for persistence and resume. |
| **Message** | Ordered user/assistant/local transcript entry: `id`, `workspaceId`, `conversationId`, `sequence`, `role`, content, created time, delivery/generation state, optional safe response metadata | Belongs to exactly one conversation and same workspace. The visible greeting should be assistant presentation/configuration, not a fabricated user-history message. Do not store API keys or trusted server system instructions here. | Required for conversation persistence. |
| **Collection** | User-created organizational grouping: `id`, `workspaceId`, `name`, optional color/order, timestamps | Workspace-owned. Initially avoid nested folders unless approved. | Optional for the first persistence slice; needed before collection UI. |
| **ConversationCollection** | Join record for collection membership: `workspaceId`, `conversationId`, `collectionId`, `addedAt` | Many-to-many permits a conversation in multiple collections. A nullable `collectionId` on Conversation is simpler if exactly one collection is desired. Recommendation: start with one collection per conversation unless multi-membership is a confirmed use case. | Defer until collection semantics approved; use explicit relationship if implemented. |
| **WorkspacePreferences** | Versioned user defaults: `workspaceId`, theme/layout/default assistant, safe default model/provider reference, timestamps | One-to-one with Workspace. References only safe configured IDs; no credentials. | Optional for first conversation store; include only preferences that have a real UI/use case. |
| **ProviderConfiguration** | Safe provider selection metadata: `id`, `workspaceId?`, provider key, display label, allowed model IDs/capabilities, enabled state, non-secret settings | Browser may store selected IDs and public capability metadata. API/platform secret store owns credentials via opaque `credentialRef`. Do not copy API key, bearer token, or secret config into browser storage, export, logs, or assistant instructions. | Browser-side record not required for current Gemini-only API. Future provider catalog/config UI. |

Potential future entities **not needed for Phase 3**: Attachment, KnowledgeSource, versioned KnowledgeChunk, PromptTemplate, UsageRecord, and a sync/outbox record. Introduce them only with their feature requirements and deletion/security model; they are described conceptually in `DATA_MODEL.md`.

### Relationships

```mermaid
erDiagram
  USER o|--o{ WORKSPACE : owns_future
  WORKSPACE ||--o{ ASSISTANT : contains
  ASSISTANT ||--o{ ASSISTANT_CONFIGURATION : revisions
  WORKSPACE ||--o{ CONVERSATION : contains
  ASSISTANT ||--o{ CONVERSATION : serves
  CONVERSATION ||--o{ MESSAGE : contains
  WORKSPACE ||--o{ COLLECTION : contains
  CONVERSATION ||--o{ CONVERSATION_COLLECTION : assigned
  COLLECTION ||--o{ CONVERSATION_COLLECTION : groups
  WORKSPACE ||--o| WORKSPACE_PREFERENCES : configures
  WORKSPACE o|--o{ PROVIDER_CONFIGURATION : references
```

Every edge that can cross a workspace must be validated in the repository/service layer. IndexedDB does not provide relational foreign keys; application operations must enforce matching workspace IDs and referential integrity.

## 4. Storage technology comparison

The relevant distinction is between a storage engine and its adapter. Each option should remain behind the same repository contract so it can be replaced without changing React components.

| Option | Browser compatibility | Durability / query / transactions | Migrations, export, sync | Complexity and fit |
|---|---|---|---|---|
| **IndexedDB (native browser API)** | Built into current major browsers and available in workers. Browser-specific quotas and private-mode behavior still need graceful handling. | Async structured object storage including Blobs; indexes and scoped transactions. No SQL joins; multi-store transactions work for short operations. | Upgrade versions via database upgrade lifecycle; app must write migration functions and validate invariants. Export requires explicit JSON/Blob serialization. Cloud sync is an application-level change feed/outbox, not built in. | Lowest runtime cost and no database engine package; event/request API is low-level and can be awkward. Best match for current small domain and no query-heavy requirements. A small wrapper library could be considered later, but dependency approval is separate. |
| **SQLite compiled to WebAssembly over OPFS** | OPFS/browser API availability and VFS behavior vary; SQLite's official WASM docs require worker contexts for OPFS VFS and describe VFS-specific concurrency/header tradeoffs. Some configurations need COOP/COEP headers; Safari and multi-tab behavior require selected VFS/browser testing. | Full relational SQL, indexes, constraints, joins, atomic transactions, established migration tooling. Good for rich local query/reporting and larger relational datasets. | SQLite schema migrations are mature but still need app migration orchestration. Export can use SQL dump or portable DB bundle; blobs can be external. Sync remains application-level and SQL rows require conflict protocol. | Higher: WASM download/init, worker lifecycle, VFS/browser support, lock handling, packaging and test strategy. wa-sqlite offers IndexedDB/OPFS VFS choices; official sqlite-wasm supports OPFS variants. Powerful but likely premature for current scale. |
| **SQLite WASM over IndexedDB VFS (e.g. wa-sqlite)** | Uses IndexedDB storage underneath, but requires maintaining a particular SQLite-WASM package/VFS and its browser/runtime matrix. | SQL and SQLite transaction semantics; adapter bridges database pages to IndexedDB. | SQL migration/export ecosystem; sync is still custom. | Combines SQL with IndexedDB portability, but duplicates abstraction: database bytes/pages in IndexedDB plus WASM/VFS integration. Select only if SQL query/constraints justify it. |
| **localStorage / Web Storage** | Widely available. | Synchronous string key/value storage, small capacity, no transactions or indexes; writes can block UI. | Manual whole-value versioning/export; easy to overwrite but fragile for concurrent updates and growing histories. | Suitable for small preferences only. Not suitable as conversation database. |
| **In-memory state only** | Universal while app is running. | Fast but no persistence, indexing, or durable transaction. | No migration or export because data disappears at unload. | Current behavior. Retain for transient UI state, not workspace history. |

IndexedDB is designed for significant structured browser data, indexes, and transactions. However, browser-managed origin storage is best-effort by default, may be evicted, and can raise quota errors; `navigator.storage.persist()` is a request with browser-controlled outcome, not a backup guarantee. SQLite OPFS provides a real SQLite engine but adds worker/VFS and deployment constraints. See source links at the end.

### Recommendation (proposed, requires approval)

Use native IndexedDB behind a `WorkspaceRepository`/`ConversationRepository` interface for Phase 3's local-first vertical slice. Keep records as typed, versioned objects with stores/indexes by workspace, assistant, conversation, and created/sequence fields. Use short transactions and serialize operations that update a conversation plus its message/order metadata. Include an app-level integrity check for relationships.

Do not add SQLite-WASM, ORM, or wrapper dependency until a concrete feature demonstrates need for joins/constraints/query complexity that cannot be handled cleanly with indexed repository methods. Keep attachments out of the first slice; IndexedDB can store Blobs, but attachment size/quota/deletion policy needs Phase 6 review. Offer export and clear failure states before users rely on persistence. This recommendation does not decide retention duration or promise immunity from browser clearing.

## 5. Repository and service boundaries

```mermaid
flowchart LR
  UI[React presentation] --> App[Workspace application operations]
  App --> Domain[Assistant and conversation domain]
  App --> Repo[Repository interfaces]
  Repo --> IDB[IndexedDB adapter proposed]
  App --> Chat[AI chat client / API contract]
  Chat --> API[Fastify API]
  API --> AIS[Provider-neutral AIService]
  AIS --> Provider[AIProvider interface]
  Provider --> Gemini[Gemini adapter current]
  Domain -. stable portable types/schemas .-> Shared[packages/shared, selective contracts]
```

### Proposed fit to monorepo

- **`apps/web` presentation:** keep React components focused on rendering and user events; no direct IndexedDB calls. App/router state coordinates selection and loading.
- **`apps/web` workspace application/domain:** initially add cohesive domain types, use cases, and repository interfaces inside web workspace only if they have one consumer. Avoid building an elaborate generic domain framework.
- **`apps/web` persistence adapter:** IndexedDB implementation is the only layer allowed to know object-store names, indexes, browser transactions, migrations, and quota errors. A repository factory selects it and exposes typed results/errors.
- **`apps/web` AI client:** keeps API transport and cancellation; conversation manager selects the history to send. Do not move credentials to frontend.
- **`apps/api`:** retain request schemas, AI service, provider abstraction, and Gemini adapter. Future cloud persistence/auth would be separate API services, after identity and tenant security are approved.
- **`packages/shared`:** promote only truly cross-workspace domain/API contracts and runtime validation. Avoid importing React, browser IndexedDB, Gemini SDK types, or storage implementation into shared code. Today it only exports health contracts.
- **Tests:** repository adapter tests use fake/in-memory IndexedDB or browser test harness; domain use cases use repository fakes; rendered tests mock use-case/API boundaries, not component state. Include real-browser smoke coverage before relying on browser-specific transaction behavior.

## 6. Existing functionality migration strategy

| Experience | Current behavior | Proposed assistant mapping | Preserve/change |
|---|---|---|---|
| FAQ | `FaqBot` stores transcript/draft in component state; sends to `findFaqAnswer` using local FAQ knowledge. | Built-in assistant with stable key such as `builtin.faq`, `kind=local`, local capability and knowledge reference. | Preserve synchronous local answer helper, suggestions, and no API/provider call. Move transcript ownership to selected conversation operations only after domain boundary exists. Keep knowledge data local/code-defined until KnowledgeSource feature is approved. |
| DIY/support | `SupportBot` maps product key `diy`; component uses `findSupportAnswer` and suggestions locally. | Built-in assistant key such as `builtin.diy` or `builtin.support` (choice pending), `kind=local`. | Preserve current support answers, suggestions, and no API/provider call. Avoid renaming external/stable key without compatibility plan. Conversation state can later be managed by shared conversation operations. |
| AI Bot | `AiBot` stores prompt/messages/loading/error/retry in component state; greeting is display-only; bounded user/assistant history is sent through `chatApi` with abort support. | Built-in `kind=remote` assistant key such as `builtin.ai`; provider/model selection remains a backend-safe reference. | Preserve API boundary, history validation, greeting exclusion, retry/cancellation, and limits. Replace component's ownership of durable message list with conversation use cases/repository; keep draft/loading/error ephemeral in UI. Persist only completed/accepted transcript according to approved failure semantics; never persist transport signal, API key, or trusted server instruction. |

The current application does not persist any bot transcript. Do not claim there is an existing dataset to migrate. When a persisted release ships, new conversations can be saved from that point. Messages from a prior page session cannot be recovered after reload/unmount because no copy was written. Optional session-only migration during a future live code transition is not a reliable requirement for normal deployments. Start with an empty workspace and make the change clear; do not fabricate old conversations.

Stable built-in IDs and the `diy` versus `support` naming decision need approval before records are written. Keep bot response engines independent behind a simple assistant handler/capability boundary; do not force deterministic FAQ/DIY answers through the Gemini provider abstraction.

## 7. Schema migration strategy

### Proposed format

- Store a `schemaVersion` for the database and a `recordVersion` only when independent record evolution is useful; avoid redundant versions without a migration need.
- Keep ordered, deterministic migration functions in the persistence adapter, each from version N to N+1. Validate required fields and relationships after transformation.
- Prefer stable IDs and explicit timestamps. Define serialization of dates as ISO-8601 strings or epoch values and remain consistent; JSON export must not depend on JavaScript `Date` structured-clone behavior.
- Treat API wire schemas and local persistence schema as separate versions; they evolve for different compatibility needs.

### Atomicity, failures, integrity

- For small IndexedDB upgrade transformations, perform the migration in the database's version-change transaction so an error aborts and leaves the prior version intact. Coordinate/blocking tabs using the browser upgrade lifecycle and ask old tabs to close/reload.
- Do not keep transactions open across unrelated async work; IndexedDB transactions are short-lived. Test browser behavior for upgrade, quota, blocked tabs, and transaction abort.
- If a future migration is too large for one upgrade transaction, use a staged copy/transform with a migration journal, checkpointed batches, and a cutover marker; preserve old records until verification succeeds. Design only when scale warrants it.
- On migration failure, do not delete/overwrite old data or silently open an empty store. Show a recoverable error, preserve the old version, and offer a safe export/diagnostic path that contains no secrets.
- Integrity verification checks workspace ownership, assistant/conversation references, unique IDs, message ordering/roles, and collection joins. Record counts and checksums of canonical non-secret records can compare before/after; avoid logging content. User approval is needed for any repair that discards or rewrites data.

## 8. Data lifecycle

These are proposed defaults, not approved retention policies.

- **Ownership:** a Workspace is the owner boundary. Every persisted entity belongs to one workspace; conversations belong to one assistant. Initially there is one local workspace and no authenticated User. Later cloud requests derive owner/workspace from authenticated server identity, not client-supplied workspace IDs alone.
- **Reassignment:** recommend conversation assistant association be immutable. To change assistant, create a new conversation seeded with explicitly selected/copied context or a fork, retaining provenance. Direct reassignment risks changed instructions/provider behavior and is pending product approval.
- **Conversation deletion:** remove conversation and messages. Delete exclusive attachments/derived data only if the user confirms and no other references exist; exact behavior pending. Use transaction for local metadata; clean external blobs/indexes with a retryable tombstone if introduced.
- **Assistant deletion:** built-ins cannot be deleted. For custom assistants, proposed archive/prevent-new-use while preserving prior conversations with an immutable minimal config snapshot. Offer an explicit destructive cascade only if approved; do not delete conversations unexpectedly.
- **Collection deletion:** delete grouping and join records only; keep conversations unfiled. This is the least surprising proposed behavior.
- **Workspace deletion:** explicit confirmation and clear irreversible scope; remove preferences, assistants, conversations/messages, collections/joins, local files, knowledge chunks/indexes, and credentials/config refs that belong solely to it. Cross-device copies and backups require later cloud/backup policy.
- **Account deletion:** future phase; enumerate every workspace, sync replica, credential, provider log, uploaded file, derived index, backup retention window, and legal exception before promising full deletion. No account deletion feature currently exists.
- **Retention:** no age-based auto-delete by default is recommended until user approval. Browser eviction or user-cleared site data can still remove local data; explain and support export/backup.

## 9. Export and import strategy

Proposed portable format: versioned UTF-8 JSON manifest plus optional asset files in a ZIP archive. Manifest contains `format`, `schemaVersion`, export timestamp, workspace metadata (without secrets), assistants/config revisions (sensitive instructions included only with explicit user warning), conversations/messages, collections and joins, and optional safe preferences. Future attachments may be included as separate assets with checksums and manifest references. Never include credentials, session tokens, `credentialRef` values that reveal server internals, or runtime caches.

Import should parse with strict size/field limits, validate every record and relationship, reject executable content, and preview counts before commit. Default to importing into a new workspace with newly remapped IDs; preserve original IDs in optional provenance fields only if needed. For merge into an existing workspace, require an explicit policy (skip/replace/duplicate conflicts) and show the plan before writing. Import in one transaction for small workspaces or staged temporary workspace + verified atomic cutover for large archives. Invalid import must leave existing data unchanged. Export itself is sensitive: use explicit user action, clear warning, safe filename/download flow, and no upload/logging.

Format/version, merge semantics, whether instructions are included by default, and attachment inclusion remain pending decisions.

## 10. Security and privacy considerations

- **Local isolation:** origin-scoped browser storage is not a login or OS-user boundary. Shared browser profiles/devtools/extensions or XSS can access origin data. Provide clear local-profile semantics; do not promise encryption-at-rest without an actual key-management design.
- **Cross-workspace access:** include workspace IDs in repository methods and verify every parent-child relationship. Future API must derive ownership from authenticated principal and enforce it at service/query boundary.
- **Instructions and messages:** assistant instructions may contain private data and affect model behavior. Treat them as sensitive user content, exclude them from logs, sanitize/render as text, and clarify when sent to a provider. Do not embed secrets in instructions.
- **Provider credentials:** store only on backend/platform secret service; client may select safe provider/model IDs. Never persist credentials in IndexedDB/localStorage, export, message history, or frontend bundle.
- **Exports:** exports can contain all conversation contents and custom instructions; warn, avoid temporary server copies, and let user choose destination. Do not automatically upload exports.
- **Future cloud auth:** enforce tenant isolation on every read/write/search/export/delete, protect sessions/CSRF, rate-limit account endpoints, audit security events without content, and test IDOR/cross-tenant attempts.
- **Documents/RAG:** treat files and retrieved chunks as untrusted, scan/type/size bound uploads, access-check before retrieval, defend against prompt injection by treating content as data, retain source/version provenance, and propagate deletion to chunks/embeddings/backups.
- **Browser storage:** use an application-owned origin; note that browser site-data clearing removes data. `persist()` is not a cross-device backup. Protect against XSS because same-origin script can access IndexedDB.

## 11. Future cloud synchronization compatibility

Local-first is compatible with cloud sync only if IDs, ownership, ordering, conflict semantics, and deletion are deliberately designed. The repository should return domain records, not raw IDB objects. Use stable globally unique IDs, `createdAt`/`updatedAt`, optional revision/etag, and explicit tombstones only when sync is approved. A future sync adapter may maintain an outbox/change cursor and server acknowledgements; conflict resolution must be defined per entity (message append, assistant edit, collection membership) rather than “last write wins” for everything.

Cloud sync must not change the local repository contract or make provider calls implicit. The server must authorize workspace ownership, validate schema and record limits, and isolate attachments/indexes. Client workspace ID is a selector, not authority. Full multi-device access is not provided by browser IndexedDB alone.

## 12. Risks and trade-offs

1. **Data loss:** browser storage can be evicted or cleared; mitigation is honest UX, export/backup, quota handling, and user-approved persistence request—not an absolute durability promise.
2. **IndexedDB complexity:** low-level async transaction semantics and lack of joins can produce repository bugs. Mitigate through small interfaces, focused wrapper evaluation, and browser-level tests.
3. **SQLite temptation:** SQL constraints/querying are attractive, but WASM/VFS workers, OPFS support/header requirements, multi-tab locking, browser differences, and package/runtime footprint exceed current needs.
4. **Multi-tab writes:** IndexedDB transactions protect individual operations, but application-level stale edits still need revision checks/refresh behavior.
5. **Assistant edits:** changed instructions can make old conversations ambiguous; config revision snapshots are recommended, but retention/UX need approval.
6. **Sync retrofit:** adding cloud sync later can be expensive if IDs, tombstones, revisions, and workspace scoping are omitted. Add only minimal future-compatible fields now and avoid implementing a speculative sync engine.
7. **Local privacy misconception:** data on the device is not inherently encrypted or immune to XSS/browser access. Product language must be accurate.
8. **Current worktree:** many unrelated Phase 2 application edits are already present; the Phase 3.1 task changed documentation only and did not overwrite those files.

## 13. Decisions requiring user approval

The following remain proposals, not confirmed decisions:

1. Approve or reject IndexedDB as initial local-first backing store; approve whether a small IndexedDB wrapper dependency may be evaluated.
2. Confirm whether Phase 3.4 stores data only in browser or introduces API persistence (recommended: browser-only for the first personal local slice; API remains stateless for conversation storage).
3. Confirm one local workspace for initial release and defer User/auth entity, or require multiple local profiles.
4. Confirm stable built-in IDs/names (`faq`, `ai`, and `diy` versus `support`) and whether built-in assistant definitions remain code-owned.
5. Confirm custom assistant persistence phase and conversation configuration snapshot behavior.
6. Confirm conversation reassignment/fork policy; recommendation is immutable assistant association plus explicit fork.
7. Confirm collection cardinality (one collection per conversation vs many-to-many), nesting, and deletion behavior; recommendation is flat collections and unlink-on-delete.
8. Confirm data retention, archive/delete semantics, browser eviction messaging, export availability, and future account deletion guarantees.
9. Confirm export format and whether instructions/attachments are included by default.
10. Confirm whether conversation histories should be sent in full/bounded form to AI provider; existing current behavior sends bounded history and should remain until a separately reviewed change.

No response should be inferred from this document. Update `DECISIONS.md` only after explicit confirmation.

## 14. Recommended Phase 3.2 implementation sequence

Phase 3.2 in the existing roadmap is the workspace shell; its design dependencies should be addressed in small gates:

1. **Approval checkpoint:** resolve items 1–8 above that affect the first shell/model; update decisions and Phase 3 specification. No code before this checkpoint.
2. **3.2a Domain contract:** define only Workspace, Assistant, Conversation, Message, and approved collection shape; map built-ins without changing behavior. Add pure type/schema and unit tests; no persistence.
3. **3.2b Workspace navigation shell:** replace launcher/modal navigation incrementally; preserve FAQ/DIY local handlers and AI API path. Add rendered navigation/accessibility tests.
4. **3.2c Conversation state boundary:** route transient conversation operations through a repository interface with an in-memory implementation first; ensure component tests cover selection and history association. Do not persist until separately approved stage.
5. **3.2d Acceptance/review:** verify regression behavior, keyboard/mobile states, and data-flow boundaries; update `CURRENT_STATUS.md`/`HANDOFF.md`; request authorization for the persistence vertical slice (Stage 3.4).

This sequence is a proposal; Phase 3.2 does not include custom assistant authoring, cloud sync, RAG, or deployment.

## 15. Sources and reference material

Storage comparison reflects browser/platform documentation reviewed 2026-12-09:

- [MDN IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) — structured browser storage, indexes, transactions, and worker access.
- [MDN IndexedDB basic terminology](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology) — transaction scope/lifetime and quota errors.
- [MDN storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) — best-effort storage, eviction, and persistent-storage request semantics.
- [SQLite WASM persistence documentation](https://sqlite.org/wasm/doc/trunk/persistence.md) — OPFS availability, workers, VFS and concurrency/header trade-offs.
- [SQLite WASM project](https://github.com/sqlite/sqlite-wasm) — official WebAssembly distribution and OPFS worker requirements.
- [wa-sqlite project](https://rhashimoto.github.io/wa-sqlite/) — SQLite VFS options using IndexedDB and OPFS.
