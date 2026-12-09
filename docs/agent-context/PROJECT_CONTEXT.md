# GlassChat Project Context

GlassChat is moving from a small chatbot playground toward a **personal AI workspace**. That direction is confirmed; most workspace features are proposed and not implemented. Read the product/architecture specifications before extending the system.

## Stack and layout

- `apps/web`: React 19, TypeScript, Vite 8; current UI has a launcher/modal and FAQ, AI, DIY/support experiences.
- `apps/api`: Fastify 5, TypeScript, Node; health/status/chat routes, validation, request protection, AI orchestration, Gemini adapter.
- `packages/shared`: framework-independent contracts; currently health schema/type exports.
- npm workspaces at repository root; strict shared TypeScript settings in `tsconfig.base.json`.

FAQ and DIY/support use local keyword/knowledge logic. AiBot sends bounded conversation history to the API and keeps current UI state in memory. The API adds a trusted system instruction and uses a provider-neutral interface; Gemini is the only current cloud adapter. No durable conversation store, account system, custom assistant authoring, document RAG, or cloud sync is present.

## Development commands

Run from monorepo root:

```sh
npm ci
npm run dev
npm run api:dev
npm test --workspace @glasschat/api
npm test --workspace @glasschat/web
npm run test:components --workspace @glasschat/web
npm run typecheck
npm run build
npm run lint
```

Root build order is shared, API, then web. Backend settings belong to `apps/api/.env`; frontend `VITE_API_BASE_URL` is public configuration in `apps/web/.env.local`. Never expose actual secret values or put credentials in a `VITE_` variable.

## Constraints and documents

- Preserve local FAQ and DIY behavior during migration.
- Keep provider-specific code behind replaceable boundaries.
- No database/ORM/storage technology has been selected for the future workspace.
- Deployment/hosting is the final roadmap phase; engineer earlier phases for portability and safe configuration.
- Make incremental changes with approval gates; do not implement proposals just because they appear in specs.

Main references: [PRD](../product/PRD.md), [feature specification](../product/FEATURE_SPECIFICATION.md), [system architecture](../architecture/SYSTEM_ARCHITECTURE.md), [data model](../architecture/DATA_MODEL.md), [roadmap](../roadmap/ROADMAP.md), and [Phase 3 specification](../roadmap/PHASE_3_SPECIFICATION.md).
