# GlassChat Roadmap

**Status:** Direction confirmed; boundaries and feature inclusion remain subject to phase review. Hosting is intentionally last. Earlier phases must still use hosting-ready practices: configuration by environment, bounded work, replaceable dependencies, no embedded secrets, reproducible checks, and observable failures.

| Phase | Direction | Exit focus |
|---|---|---|
| **Phase 2 — Core chatbot foundation** | Substantially implemented: React/Vite launcher, FAQ/AI/DIY bots, Fastify chat API, provider interface/Gemini adapter, validation/protection, and baseline tests. | Stabilize existing behavior and document known limits; do not infer all production requirements are complete. |
| **Phase 3 — Workspace foundation and conversation management** | Establish the workspace shell and assistant/conversation concepts; decide and implement a modest persistence boundary; organize/resume conversations while preserving local FAQ/DIY behavior. | Approved domain model, migration plan, accessible shell, verified lifecycle and data control behavior. |
| **Phase 4 — Assistant creation and customization** | Custom assistants, instructions/defaults, assistant management, safe editing/preview. | Users can create and manage an assistant without breaking built-ins or leaking secrets. |
| **Phase 5 — Advanced AI and provider management** | Provider/model catalog, capabilities, streaming/response controls, improved usage transparency. | Provider choice and failure behavior are understandable, bounded, and tested. |
| **Phase 6 — Knowledge, documents, and RAG** | Explicit document/source handling, processing, retrieval, provenance, deletion. | Isolation, file security, quality evaluation, and data lifecycle gates pass. |
| **Phase 7 — Productivity and advanced workspace features** | Prompt library, summaries/actions, richer organization, usage insights, integrations considered individually. | Actions are reviewable/opt-in and measurable; no large feature batch without approval. |
| **Phase 8 — Accounts, persistence, synchronization, and user controls** | Account access, cloud persistence/sync, export/delete/backup controls as approved. | Threat model, tenant isolation, recovery, migration, and deletion verification pass. |
| **Final phase — Production readiness, deployment, and hosting** | Select hosting, deploy, operate, monitor, backup, incident response, and release process. | Operational readiness and security review complete before public launch. |

Phase boundaries can change after repository inspection and each approval gate. See [Phase 3 specification](PHASE_3_SPECIFICATION.md) for incremental work units. No future feature listed here is implemented merely because it appears in the roadmap.
