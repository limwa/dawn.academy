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

# Or run a single app's dev server
pnpm nx dev @dawn.academy/web
pnpm nx dev @dawn.academy/marketing
```

## Projects

| Project                                     | Description                                  |
| ------------------------------------------- | -------------------------------------------- |
| [`@dawn.academy/marketing`](apps/marketing) | [Astro](https://astro.build) marketing site. |
| [`@dawn.academy/web`](apps/web)             | [Foldkit](https://foldkit.dev) web app.      |
| [`@dawn.academy/server`](apps/server)       | Cloudflare Worker that serves the backend.   |

All are deployed to Cloudflare Workers by a single [Alchemy](https://alchemy.run) stack ([single-stack monorepo](https://alchemy.run/project-structure/monorepo-single-stack/)), declared in [`alchemy/alchemy.run.ts`](alchemy/alchemy.run.ts) in the `@dawn.academy/alchemy` package.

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

# Format, or check formatting
pnpm format
pnpm format:check
```

### Deploying

All apps are deployed together from the stack in `alchemy/`. Alchemy reads Cloudflare credentials from your environment or from `alchemy login`.

```bash
# Preview changes
pnpm plan

# `deploy` is also a built-in pnpm command, so use `pnpm run`
pnpm run deploy
pnpm run destroy
```

Without `--stage`, Alchemy deploys to a personal `live_$USER` stage. Production is the `prod` stage, where the web app is served at [app.dawn.academy](https://app.dawn.academy):

```bash
pnpm plan --stage prod
pnpm run deploy --stage prod
```

## Releasing

Changes are tracked with [Changesets](https://github.com/changesets/changesets). Run `pnpm changeset` to describe a change. On `main`, the release workflow opens a PR that bumps versions and updates the changelogs.

## Tooling

- [pnpm](https://pnpm.io/) workspaces with catalogs
- [Nx](https://nx.dev/) for task running and caching
- [TypeScript](https://www.typescriptlang.org/) project references
- [oxlint](https://oxc.rs/docs/guide/usage/linter) and [oxfmt](https://oxc.rs/docs/guide/usage/formatter)
- [Changesets](https://github.com/changesets/changesets) for changelogs
