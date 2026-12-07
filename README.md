# GlassChat

GlassChat is a TypeScript monorepo with a React chatbot frontend, a Fastify API,
and shared contracts. The frontend currently includes a keyword FAQ bot, a
Puter-powered AI assistant, and a lightweight support bot.

## Requirements

- Node.js 22.12 or newer
- npm

## Install and run

From the repository root:

```sh
npm ci
npm run dev
```

The FAQ and support bots work locally. The AI bot requires Puter sign-in and an
available AI model.

Start the API in a separate terminal with `npm run api:dev`. Its
`GET /api/health` and `GET /api/status` endpoints listen on
`http://127.0.0.1:3000` by default; `HOST` and `PORT` can override the
listener.

## Quality checks

```sh
npm run typecheck
npm run lint
npm run build
```

## Repository layout

- `apps/web` contains the existing Vite frontend, its assets, styles, and
  frontend-only dependencies.
- `apps/api` contains the Fastify API, configuration, routes, and services.
- `packages/shared` contains contracts and schemas shared by the frontend and
  API. Keep UI-only types in `apps/web`.
- `scripts` is reserved for future ingestion and automation tasks.

The root `package.json` manages npm workspaces and common tooling. Root build
and typecheck scripts cover all workspaces and build shared contracts before
the API. TypeScript projects inherit strict compiler checks from
`tsconfig.base.json`; each app keeps its own project-specific compiler
settings.
