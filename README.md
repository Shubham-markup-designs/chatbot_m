# GlassChat

GlassChat is a React and TypeScript chatbot playground with three existing chat
experiences: a keyword FAQ bot, a Puter-powered AI assistant, and a lightweight
support bot.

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

## Quality checks

```sh
npm run typecheck
npm run lint
npm run build
```

## Repository layout

- `apps/web` contains the existing Vite frontend, its assets, styles, and
  frontend-only dependencies.
- `apps/api` is reserved for the future Fastify backend; no server or backend
  dependencies are included yet.
- `packages/shared` is reserved for contracts and validation schemas shared by
  the frontend and API. Keep UI-only types in `apps/web`.
- `scripts` is reserved for future ingestion and automation tasks.

The root `package.json` manages npm workspaces and common tooling. TypeScript
projects inherit strict compiler checks from `tsconfig.base.json`; each app
keeps its own project-specific compiler settings.
