# dawn.academy

A `pnpm` + `Nx` monorepo for [dawn.academy](https://dawn.academy).

## Prerequisites

- **Node.js** >= 24
- **pnpm** 12 (pinned through the `packageManager` field)

A Nix development shell provides both:

- `direnv allow`, if you're using nix-direnv
- `nix develop` or `nix-shell`, to start a development shell

## Getting started

```bash
pnpm install

# Run the whole stack locally (alchemy dev)
pnpm dev

# Or run only the web app's Vite dev server
pnpm nx dev @dawn.academy/web
```

## Projects

| Project                               | Description                                |
| ------------------------------------- | ------------------------------------------ |
| [`@dawn.academy/web`](apps/web)       | [Foldkit](https://foldkit.dev) web app.    |
| [`@dawn.academy/server`](apps/server) | Cloudflare Worker that serves the backend. |

Both are deployed to Cloudflare Workers by a single [Alchemy](https://alchemy.run) stack, declared in [`alchemy.run.ts`](alchemy.run.ts) at the workspace root ([single-stack monorepo](https://alchemy.run/project-structure/monorepo-single-stack/)).

## Development

```bash
# List projects
pnpm nx show projects

# Run a target for one project
pnpm nx <build|test|lint|typecheck> @dawn.academy/web

# Run a target for every project
pnpm build
pnpm test
pnpm lint
pnpm typecheck

# Typecheck and lint the root alchemy.run.ts
pnpm check:stack

# Format, or check formatting
pnpm format
pnpm format:check
```

### Deploying

All apps are deployed together from the root stack. Alchemy reads Cloudflare credentials from your environment or from `alchemy login`.

```bash
# `deploy` is also a built-in pnpm command, so use `pnpm run`
pnpm run deploy
pnpm run destroy
```

## Releasing

Changes are tracked with [Changesets](https://github.com/changesets/changesets). Run `pnpm changeset` to describe a change. On `main`, the release workflow opens a PR that bumps versions and updates the changelogs.

## Tooling

- [pnpm](https://pnpm.io/) workspaces with catalogs
- [Nx](https://nx.dev/) for task running and caching
- [TypeScript](https://www.typescriptlang.org/) project references
- [oxlint](https://oxc.rs/docs/guide/usage/linter) and [oxfmt](https://oxc.rs/docs/guide/usage/formatter)
- [Changesets](https://github.com/changesets/changesets) for changelogs
