# Repository Guidelines

## Project Structure & Module Organization

This repository is a `pnpm` + `Nx` monorepo.

- `apps/` contains deployable applications:
  - `apps/marketing/`: Astro marketing site (`Cloudflare.Website.Astro`).
  - `apps/web/`: Foldkit web app (`Cloudflare.Website.Foldkit`).
  - `apps/server/`: Cloudflare Worker (`Cloudflare.Worker`).
  - `apps/compromise-web/`: Foldkit web app for compromise, served at `compromise.dawn.academy` on `prod`. Its `src/worker.ts` forwards `/api/*` to `compromise-server`.
  - `apps/compromise-server/`: Cloudflare Worker for compromise. Serves the HTTP API and hosts one SQLite-backed `Poll` Durable Object per poll, queried with Drizzle.
- `alchemy/` (`@dawn.academy/alchemy`) holds the Alchemy stack that deploys every app.
- `packages/` holds shared libraries. `packages/compromise/` (`@dawn.academy/compromise`) has compromise's domain logic and its HTTP API contract.
- Root workspace config lives in `nx.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `tsconfig.json`, `.oxlintrc.json` and `.oxfmtrc.json`.
- Nix shell files (`flake.nix`, `shell.nix`) provide Node.js and pnpm.

## Deployment (Alchemy)

All apps deploy from one Alchemy stack in `alchemy/alchemy.run.ts`, following Alchemy's [single-stack monorepo](https://alchemy.run/project-structure/monorepo-single-stack/) layout. The stack is kept in its own `@dawn.academy/alchemy` package rather than at the workspace root, so it is a normal Nx project with inferred `typecheck` and `lint` targets.

- A Worker app defines its Worker class in its own package, with `main: import.meta.url` so the entry resolves relative to the defining file rather than the stack's directory. It exports that class through `package.json` `exports`, pointing at the `.ts` source, because Alchemy bundles it and tsc never builds it. The stack imports it (e.g. `@dawn.academy/server/Server`) and `yield*`s it.
- Websites are declared directly in the stack, with `rootDir` anchored on `import.meta.dirname` (e.g. `resolve(import.meta.dirname, '../apps/web')`).
- `Cloudflare.Website.Astro` builds with Alchemy's Cloudflare adapter from `@alchemy.run/frontend-frameworks`, which Alchemy injects. Don't add an adapter to `astro.config.ts`. The package has to be installed both in `alchemy/` (Alchemy imports it, and it needs `astro` as a peer) and in `apps/marketing/` (Astro's Vite resolves the adapter entrypoints from the app's root). The marketing site is built with `output: 'static'`, so it deploys assets only and no Worker code runs.
- Add every deployed app to `alchemy/package.json` `dependencies` (`workspace:*`), including websites the stack doesn't import, so `nx affected` and the project graph see the dependency. Then run `pnpm nx sync`, which adds the matching TypeScript references to `alchemy/tsconfig.app.json`.
- Alchemy keeps local state, logs and bundles in `alchemy/.alchemy/`, which is gitignored.
- Stages: `prod` is production. `alchemy dev` defaults to `dev_$USER` and `alchemy deploy` to `live_$USER`. Production-only settings branch on `yield* Alchemy.Stage`. On `prod`, the web app is served at `app.dawn.academy`, and the `dawn.academy` zone must exist in the Cloudflare account. Other stages leave `domain` unset; passing `null` would detach every custom domain.
- Cloudflare resources come from `@alchemy.run/cloudflare` (`import * as Cloudflare from '@alchemy.run/cloudflare'`); `alchemy` itself provides `Stack` and `Stage`. Install `@alchemy.run/cloudflare` in every package that imports it.
- compromise's website has a custom Worker entry (`main: 'src/worker.ts'`) and `assets: { runWorkerFirst: ['/api/*'] }`. Setting `assets` replaces Alchemy's client-only default, so `notFoundHandling: 'single-page-application'` is repeated there. The page's `<script src>` in `index.html` is absolute, because a relative one breaks a hard reload of `/poll/<code>`.
- Alchemy imports the stack under Node and bundles the Worker with Rolldown, and neither honours the `@dawn.academy/source` condition, so both load `packages/compromise/dist`. The `dev`, `plan`, `deploy` and `destroy` Nx targets of `@dawn.academy/alchemy` therefore build `@dawn.academy/compromise` first. Run `pnpm nx build @dawn.academy/compromise` after editing the library during `pnpm dev`, and before calling `alchemy` directly.
- The `Poll` Durable Object (`apps/compromise-server/src/Poll.ts`) applies the committed Drizzle migrations in `apps/compromise-server/drizzle/` when a poll is created in it, and when it wakes holding a poll. An object with no poll stores nothing: it never migrates, and one that wakes with tables but no poll is emptied (`src/ObjectStorage.ts`). The path given to `Cloudflare.SqlMigrations` is a literal relative to `alchemy/`, the directory Alchemy runs in. After changing `src/schema.ts`, run `pnpm --filter @dawn.academy/compromise-server generate` and commit the output. The `Poll` class name is permanent once polls exist.
- Upgrade `effect`, Foldkit and the Alchemy packages together, so that a single `effect` version satisfies every peer. Foldkit and its `@foldkit/*` packages need `effect` `~4.1.0`, and alchemy and `@alchemy.run/*` need `^4.1.0`, so the catalog pins `effect` and `@effect/platform-browser` to one exact version (currently `4.1.4`), which satisfies both ranges. Do not add an override for `@effect/sql-sqlite-do`. Alchemy packages are pinned to one exact beta, because they peer on each other's exact version. After upgrading, check `pnpm peers check` and that `pnpm-lock.yaml` resolves one version of `effect`.

## TypeScript

- Every project is a TypeScript project reference. Add new projects to the root `tsconfig.json` `references`.
- A project's `tsconfig.json` only references its sub-configs (`tsconfig.app.json` / `tsconfig.lib.json`, `tsconfig.spec.json`, ...). When a project depends on a workspace library, add that library to the matching sub-config's `references`.
- Libraries expose each public module as a deep import (`@dawn.academy/<lib>/<Module>`) through `package.json` `exports`. Each entry has an `@dawn.academy/source` condition pointing at `src/<Module>.ts`, so workspace consumers resolve the source directly, plus `types`/`import`/`default` conditions pointing at `dist/`. The custom condition is enabled in `tsconfig.base.json`.
- `typescript` is aliased to `@typescript/typescript6` because Nx's TypeScript plugin needs the JS compiler API. The `tsc` binary comes from `@typescript/native`, an alias for TypeScript 7.
- Use `moduleResolution: bundler` only for code that Vite bundles (e.g. `apps/web` sources). Elsewhere keep the base `nodenext`. TypeScript 7.0's declaration emit can't name types from pnpm-linked packages such as `alchemy` under `bundler` (TS2883).

## Build, Test, and Development Commands

- `pnpm install` installs workspace dependencies.
- `pnpm nx show projects` lists workspace projects.
- `pnpm dev` runs the whole stack locally (`nx dev @dawn.academy/alchemy`, i.e. `alchemy dev`). `pnpm nx dev @dawn.academy/web` runs only the web app's Vite dev server, and `pnpm nx dev @dawn.academy/marketing` runs only the marketing site's `astro dev`.
- `pnpm plan` previews changes, and `pnpm run deploy` / `pnpm run destroy` deploys or tears down the stack (`nx plan|deploy|destroy @dawn.academy/alchemy`). `pnpm deploy` is a built-in pnpm command, so `run` is required. Extra flags are passed through to Alchemy, e.g. `pnpm plan --stage prod`.
- `pnpm build`, `pnpm test`, `pnpm lint` and `pnpm typecheck` run the matching target across the workspace.
- `pnpm nx affected -t lint test build typecheck` runs only what changed.
- `pnpm format` formats files; `pnpm format:check` checks formatting.

## Coding Style & Naming Conventions

- Language: TypeScript with ESM.
- Formatting: oxfmt (`singleQuote: true`, sorted imports).
- Linting: oxlint, with targets inferred by `@nx/oxlint`. Projects can add a nested `.oxlintrc.json` that extends the root config (e.g. `apps/web` adds the Foldkit plugin).
- Use `import type` for type-only imports.

## Testing Guidelines

- Framework: Vitest, with `*.test.ts` / `*.spec.ts` files next to the source.
- Foldkit apps test `update` with `foldkit/story` and `view` with `foldkit/scene`.

## Commit & Pull Request Guidelines

- Use conventional commits: `feat: ...`, `fix: ...`, `ci: ...`, `release: ...`.
- Add a changeset (`pnpm changeset`) for user-facing changes.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`limwa/dawn.academy`), via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
