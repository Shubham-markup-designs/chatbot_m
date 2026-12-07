# Fastify plugins

This folder contains CORS registration, centralized error handlers, and safe
request-completion logging. `app.ts` installs the infrastructure before route
plugins; CORS uses the configured `FRONTEND_ORIGIN`.
