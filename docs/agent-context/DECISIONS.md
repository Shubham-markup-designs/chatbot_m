# GlassChat Decisions

Dates use the project/client timezone, Asia/Kolkata. Decisions are confirmed only when labeled **Confirmed**. Proposals below are not implementation authorization.

## Confirmed decisions

| Date | Decision | Rationale |
|---|---|---|
| 2026-12-09 | GlassChat is a personal AI workspace, not primarily a chatbot comparison website. | Establishes product identity and guides workspace evolution. |
| 2026-12-09 | Gemini is the initial cloud AI provider. | Current adapter provides the first remote AI capability. |
| 2026-12-09 | Provider architecture must remain replaceable. | Avoid coupling product contracts/UI to one vendor SDK. |
| 2026-12-09 | Deployment and hosting are the final roadmap phase. | Product and data lifecycle should be reviewed before deployment choices. Earlier engineering must remain hosting-ready. |
| 2026-12-09 | Features are implemented incrementally with approval gates. | Keep changes reviewable and prevent proposals becoming accidental commitments. |
| 2026-12-09 | Existing FAQ and DIY local behavior must be preserved during workspace migration. | These experiences provide local behavior distinct from cloud AI and are already useful. |

## Pending proposals (not decisions)

- Local-first conversation persistence; `docs/architecture/PHASE_3_1_DOMAIN_AND_MIGRATION_DESIGN.md` recommends IndexedDB for an initial browser-only repository, but that technology choice and whether Phase 3 uses frontend-only storage remain pending.
- Assistant, conversation, message, and collection identity/migration semantics remain pending.
- Custom assistant authoring is planned for Phase 4, subject to approval.
- Additional providers, model selection UI, streaming, usage visibility, file/RAG support, accounts, cloud sync, and advanced integrations require separate design/approval.
- No database, ORM, vector store, identity vendor, cloud provider, or hosting vendor is selected.
- Numerical product success targets, retention policy, export format, deletion guarantees, and backup policy require owner decisions.
- Built-in stable assistant IDs, one-versus-many collection membership, assistant deletion/reassignment semantics, and export inclusion rules require owner decisions.

Update this file when a decision is explicitly confirmed or changed. Include date, rationale, and affected specifications. Do not silently convert a proposal into a decision.
