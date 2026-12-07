# Shared contracts

This workspace contains framework-independent TypeScript contracts and runtime
schemas used across GlassChat applications. Keep frontend-only types in
`apps/web`.

Build the package before building or typechecking dependent workspaces; the
root scripts handle this ordering.
