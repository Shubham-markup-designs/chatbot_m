# GlassChat API

Fastify API application. The server exposes `GET /api/health` and
`GET /api/status`; shared contracts live in `packages/shared`.

From the repository root, run `npm run api:dev` to start the API on
`http://127.0.0.1:3000`. Set `HOST` or `PORT` to override the listener.

Copy `apps/api/.env.example` to `apps/api/.env` for local settings. `NODE_ENV`
defaults to `development`; `PORT` defaults to `3000`; `HOST` defaults to
`127.0.0.1`; `FRONTEND_ORIGIN` defaults to `http://localhost:5173` and must be a
single HTTP(S) origin. CORS allows only this origin. Invalid values produce
field-specific startup errors. Optional AI-provider and database variables are
placeholders only; no integrations are configured. Keep credentials out of
source control and logs.

Routes can declare Fastify JSON Schemas to validate request bodies, query
strings, and parameters. Validation failures use the API error response
envelope; request bodies are limited to 1 MiB. Request logs include the method,
route template, and status code, not request bodies or query values. Unhandled
errors return a generic message, without stack traces. The server closes
gracefully on `SIGINT` and `SIGTERM`.

Use `npm run build` and `npm run typecheck` at the repository root to validate
all workspaces.
