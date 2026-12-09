# GlassChat API

The Fastify API exposes `GET /api/health`, `GET /api/status`, and
`POST /api/chat`. Shared contracts live in `packages/shared`.

## AI request flow

The React frontend submits the current user/assistant conversation to
`POST /api/chat`. The route validates the request and calls the
provider-independent `AIService`, which supplies a trusted backend-controlled
system instruction. The service delegates generation to the configured AI
provider; the current provider adapter is Gemini. The Gemini API key and model
configuration are read by the API and are never required in frontend code.

The FAQ Bot and DIY/support bot use local response logic and do not call this
API.

## Development

From the repository root, install dependencies with `npm ci`. Copy
`apps/api/.env.example` to `apps/api/.env`, then set the Gemini configuration
for local AI requests. The example values are placeholders, not working
credentials. Keep the local `.env` file private and out of source control.

Start the API from the repository root:

```sh
npm run api:dev
```

By default, it listens on `http://127.0.0.1:3000`. `HOST` and `PORT` can change
the listener. The web app's API origin is configured separately with
`VITE_API_BASE_URL` in `apps/web/.env.local`; it is public frontend configuration
and must not contain secrets.

## Environment settings

Backend settings belong in `apps/api/.env` and are loaded by the API. The
checked-in `apps/api/.env.example` lists the supported settings and safe
placeholders:

- `NODE_ENV`, `PORT`, `HOST`, and `FRONTEND_ORIGIN` configure the server and its
  allowed browser origin. Defaults are `development`, `3000`, `127.0.0.1`, and
  `http://localhost:5173` respectively.
- `AI_PROVIDER=gemini` selects the current provider. Leave it unset to run
  without configuring AI.
- `GEMINI_API_KEY` is the private backend credential. It is required when
  `AI_PROVIDER=gemini`.
- `GEMINI_MODEL` names the model used by the Gemini adapter. Set it when enabling
  Gemini. The provider factory checks it when the AI service is initialized for
  the first chat request; environment schema validation currently does not
  require it at API startup.
- `AI_REQUEST_TIMEOUT_MS` defaults to 30,000 ms.
- `AI_MAX_OUTPUT_TOKENS` defaults to 1,024 and is validated from 1 to 65,536.
- `AI_RATE_LIMIT_MAX` and `AI_RATE_LIMIT_WINDOW_MS` default to 10 requests per
  60,000 ms per client IP.
- `AI_MAX_CONCURRENT_REQUESTS` defaults to 3 active AI requests.

The web setting `VITE_API_BASE_URL` belongs in the frontend environment and
defaults to `http://127.0.0.1:3000`. Vite-exposed variables are public. Never
place `GEMINI_API_KEY` or other credentials in a `VITE_` variable.

Values rejected by the environment schema produce field-specific startup
errors. `AI_PROVIDER_API_KEY` and `DATABASE_URL` remain optional placeholders
for possible future integrations; the current application does not use them.

## Request protection and diagnostics

JSON request bodies are limited to 1 MiB. `POST /api/chat` accepts validated
user/assistant history with up to 30 messages, at most 10,000 characters per
message, and at most 30,000 combined message characters. Client system
instructions and unknown request fields are rejected.

The API applies in-memory per-IP rate limiting and a process-wide concurrent AI
request limit. These controls apply to one server process only and reset when
it restarts; they are not shared between API instances. Fastify proxy trust is
disabled, so forwarded headers do not determine the client IP. CORS restricts
browser origins but is not authentication or protection against direct API
clients.

When a client disconnects before the response finishes, the API aborts the
generation signal and releases its concurrency slot. The route also enforces
the configured server-side generation timeout. Provider failures are mapped to
sanitized API errors. Request logs record the method, route template, and status
code, not request bodies or conversation content. Safe provider diagnostics may
include provider/model identifiers, error class, and bounded status/code fields;
raw provider messages and credentials are not returned to clients.

## Checks

From the repository root:

```sh
npm test --workspace @glasschat/api
npm run typecheck --workspace @glasschat/api
npm run build --workspace @glasschat/api
```

The root `npm run build` and `npm run typecheck` scripts include shared
contracts and dependent workspaces.
