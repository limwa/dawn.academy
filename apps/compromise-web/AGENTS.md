# Agent Development Notes

This is a Foldkit app. Read [`FOLDKIT.md`](./FOLDKIT.md) before writing any code in this project. It covers the architecture, the APIs, and the conventions the project is built on.

Foldkit owns `FOLDKIT.md` and replaces it whole on upgrade. This file is yours. Anything you want an agent to know about this project goes below, where an upgrade won't touch it.

`FOLDKIT.md` reads the line below to decide whether it has already offered to vendor the Foldkit source. Leave it in place.

subtree_prompted: false

## Project Notes

- This app lives in the `dawn.academy` monorepo. See the root [`AGENTS.md`](../../AGENTS.md) for workspace-wide commands and conventions.
- It is deployed to Cloudflare Workers with [Alchemy](https://alchemy.run/cloudflare/frontend/foldkit/), as the `CompromiseWeb` resource (`Cloudflare.Website.Foldkit`) in the single workspace stack at [`../../alchemy/alchemy.run.ts`](../../alchemy/alchemy.run.ts). `pnpm nx dev @dawn.academy/compromise-web` runs Vite alone (no `/api`); `pnpm dev` at the root runs the whole stack.
- Everything under `/api/` is forwarded to `compromise-server` by `src/worker.ts`, which Alchemy bundles (Vite does not), so it has its own `tsconfig.worker.json`.
- Rendering is client-only (SPA). To switch to SSR/SSG, configure `ssr` in the `foldkit()` plugin in `vite.config.ts`.
- Formatting follows the workspace `oxfmt` config (single quotes, semicolons), not Foldkit's scaffold defaults.
