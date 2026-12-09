# GlassChat System Architecture

**Status:** Current architecture is repository-observed; evolution is proposed.  
**Last reviewed:** 2026-12-09

## Current system (implemented)

### Workspaces and runtime

- `apps/web`: React 19, TypeScript, Vite 8. The single-page launcher opens FAQ, AI, or DIY/support chats in a modal; there is no route-based workspace navigation.
- `apps/api`: Fastify 5 and TypeScript on Node. `src/server.ts` starts the API; `src/app.ts` assembles plugins and routes.
- `packages/shared`: framework-independent package currently exporting the health response schema/type. Frontend-specific chat/bot types remain under `apps/web`.
- npm workspaces and shared strict TypeScript settings. API compiles `src` to `dist` with NodeNext/ES modules; the web app uses Vite/Bundler resolution.

### Current request lifecycle

1. AiBot owns its prompt, message list, loading/error/retry state, and request lifecycle in React memory. Its greeting is UI-only and excluded from API history.
2. The client maps visible user/assistant turns to `{ role, content }`, bounds retained history, and posts JSON to `POST /api/chat` with an `AbortSignal`.
3. The Fastify route applies per-process IP rate limiting, strict Zod validation, message/body limits, and a process-wide concurrency slot before obtaining the AI service.
4. A server `AbortController` is passed to the service. Client disconnect and configured timeout abort generation; `finally` releases concurrency and cleans timeout/listeners.
5. `AIService` adds a trusted server-controlled system instruction and calls the `AIProvider` interface. The factory selects the Gemini adapter from environment configuration.
6. The Gemini adapter maps messages to the SDK's user/model roles, passes cancellation, normalizes response metadata, and maps errors to bounded safe diagnostics.
7. Route response validation and centralized Fastify errors return normalized success or sanitized error bodies. Logs contain route/method/status and bounded diagnostics, not message bodies or credentials.

FAQ and DIY/support keep their own component state and local keyword/knowledge-based response helpers. They do not call the API. Switching modal tabs changes mounted bot component identity; there is no durable cross-session conversation store.

### Boundaries, validation, and protection

- Frontend/API boundary is the JSON chat client and server route; browser configuration only contains the public API base URL.
- Chat requests are strict objects containing alternating user/assistant messages, at most 30 turns, 10,000 characters per message, 30,000 combined characters; request body cap is 1 MiB.
- System instructions are server-controlled. Unknown fields and client-provided system roles are rejected.
- Rate limit and concurrency accounting are in-memory and per process; they reset at restart and are not distributed across replicas. Fastify proxy trust is disabled.
- API generation has a configurable timeout and aborts on client disconnect. The current Gemini API is request/response, not a documented workspace streaming system.
- CORS is origin restriction for browsers, not authentication; direct API clients remain possible.

### Environment configuration

Backend configuration is loaded by `apps/api/src/config/env.ts` using dotenv from `apps/api/.env` (the same relative path from compiled `apps/api/dist/config/env.js`). Settings are schema-validated. Gemini is optional at startup unless selected; provider construction is lazy until a chat request. `GEMINI_API_KEY` is backend-only. `apps/web/.env.local` can hold public `VITE_API_BASE_URL` only. `.gitignore` excludes `.env` and `.env.*` except safe `.env.example` files. Never read or print local secret files during routine repository inspection.

### Current testing and build strategy

- API uses Node's built-in test runner (`node --import tsx --test`) for provider and route behavior.
- Web has Node tests for chat/API and conversation helpers plus Vitest + jsdom + Testing Library rendered tests. Component tests mock the API boundary.
- Root build order is shared, API, then web; API production output is TypeScript JS and source maps under ignored `apps/api/dist`.
- Existing test files and scripts are listed in their package manifests. A present test is not evidence it ran in a given task; agents must report checks actually executed.

## Proposed evolution (not implemented)

1. Introduce a versioned, provider-neutral assistant/conversation domain contract and migration from the current bot keys/messages.
2. Add a storage interface behind UI/domain operations. Prefer local-first storage for a personal workspace, but choose and approve the concrete storage mechanism after evaluating privacy, browser support, export, migration, and quota behavior.
3. Keep provider configuration and secrets server-side. Add a provider/model capability catalog instead of leaking SDK-specific names into UI state.
4. Add optional cloud persistence/synchronization only after identity, tenant isolation, conflict resolution, encryption, retention, export, deletion, and threat-model requirements are approved.
5. Add document ingestion/retrieval as a separate capability boundary. Sources, chunks, access checks, provenance, deletion, and prompt-injection handling must be designed together.
6. Preserve local FAQ and DIY behavior while exposing them as built-in assistants; do not silently route their content to a cloud provider.

### Proposed boundary diagram

```text
Workspace UI
  -> Assistant / Conversation domain
      -> Storage interface (local-first implementation proposed)
      -> AI orchestration interface
          -> Provider adapters (Gemini current; others proposed)
      -> Knowledge retrieval interface (Phase 6 proposal)
  -> Fastify API (current remote AI boundary; future sync/upload endpoints proposed)
```

No database, ORM, identity service, sync protocol, vector store, or hosting vendor is selected by this architecture note.
