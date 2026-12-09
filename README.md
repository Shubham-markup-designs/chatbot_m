# GlassChat

GlassChat is a TypeScript monorepo with a React chatbot frontend, a Fastify API,
and shared contracts. It contains three chat experiences:

- **FAQ Bot** uses local keyword-based response logic.
- **AI Bot** sends conversation history to the backend Gemini integration.
- **DIY Bot** (the support assistant) uses local response logic.

The FAQ and DIY bots do not depend on the AI API. The AI request flow is:

```text
React frontend -> Fastify POST /api/chat -> provider-independent AIService -> Gemini provider adapter
```

The API validates requests, adds a trusted server-side system instruction, and
passes generation requests to the configured provider adapter. The Gemini API
key is used only by the backend. Never add Gemini credentials to frontend
variables, source files, or commits.

## Requirements

- Node.js 22.12 or newer
- npm

## Install and run

From the repository root, install dependencies:

```sh
npm ci
```

Configure the API by copying `apps/api/.env.example` to `apps/api/.env`. Set
`GEMINI_API_KEY` to your own credential and set `GEMINI_MODEL` to the Gemini
model you intend to use. The checked-in example contains only a safe placeholder;
do not commit the local `.env` file. See [API environment settings](apps/api/README.md#environment-settings).

The frontend API URL defaults to `http://127.0.0.1:3000`. To change it, copy
`apps/web/.env.example` to `apps/web/.env.local` and set `VITE_API_BASE_URL`.
This variable is public frontend configuration; do not put credentials in any
`VITE_` variable.

Start the frontend and API in separate terminals from the repository root:

```sh
npm run dev
npm run api:dev
```

The frontend runs through Vite. The API listens on `http://127.0.0.1:3000` by
default and exposes `GET /api/health`, `GET /api/status`, and `POST /api/chat`.
`HOST` and `PORT` can override the API listener. The AI Bot needs a configured
backend Gemini credential and model; FAQ and DIY remain local.

## Verification commands

Run the existing workspace checks from the repository root:

```sh
npm test --workspace @glasschat/api
npm test --workspace @glasschat/web
npm run typecheck --workspace @glasschat/api
npm run typecheck --workspace @glasschat/web
npm run build --workspace @glasschat/api
npm run lint
npm run build
```

`npm run build` builds shared contracts, the API, and the web app. `npm run
lint` runs ESLint across the repository.

## Repository layout

- `apps/web` contains the Vite/React frontend, bot interfaces, styles, and
  frontend API client.
- `apps/api` contains the Fastify server, request validation, configuration,
  routes, AI service, and Gemini adapter.
- `packages/shared` contains framework-independent contracts shared between
  workspaces.
- `scripts` is reserved for future ingestion and automation tasks.

The root `package.json` manages npm workspaces and common tooling. Root build
and typecheck scripts build shared contracts before dependent workspaces.
TypeScript projects inherit strict compiler checks from `tsconfig.base.json`.
