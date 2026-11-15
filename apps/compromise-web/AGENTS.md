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
- Languages: `src/Messages.ts` is the one `Messages` interface, and each language is a typed object in `src/catalogues/<language>.ts`, gathered in `src/Catalogue.ts` as `Record<Language, Messages>`, so a language that lacks a string does not compile. `src/Language.ts` holds the language list, `directionOf` (only `ar` is right to left), `chooseLanguage` and `pluralize`. A message with a count calls `pluralize('<own language>', count, forms)`, and the type demands exactly the forms that language has (Arabic six, Russian and Ukrainian four, `Language.test.ts` checks the table against the platform). The language reaches the Model through `Flags` (`LanguageStore.ts`: the saved choice, else `navigator.languages`, else English). Tests build their Models with `language: 'en'`.
- Right to left: use logical Tailwind utilities (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `justify-end`), never `ml-`, `mr-`, `left-`, `text-left` and the like, except inside the chart, which is forced `dir="ltr"`. A time, a time range, a time zone name or `BT1`/`BT2` that sits inside a translated sentence is wrapped by that language's catalogue (`ltr()` in `catalogues/ar.ts`, with U+2066 and U+2069); a player name is never in a sentence and always sits in its own `bdi`. Dates go through `formatUtcDate`, which forces Western digits and the Gregorian calendar.
- Times of day: use `timeField` from `src/TimeField.ts` (an hour select and a minute select in 5-minute steps, in a left-to-right group), never `<input type="time">`: the native input follows the device's clock settings, not the page, so it can show AM and PM, and `lang` does not change that.
