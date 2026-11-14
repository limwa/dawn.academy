# Drizzle on a Durable Object under the pinned Alchemy beta

Research for [issue #18](https://github.com/limwa/dawn.academy/issues/18), a child of the map [issue #3](https://github.com/limwa/dawn.academy/issues/3). It supports the decision in [issue #13](https://github.com/limwa/dawn.academy/issues/13) (one SQLite-backed Durable Object per Poll, queried through Drizzle's Effect client). Facts, one incompatibility and the smallest working shape. It does not design the schema.

- Pinned versions: `alchemy` and `@alchemy.run/cloudflare` are `2.0.0-beta.85` (`pnpm-workspace.yaml` catalog, `pnpm-lock.yaml`). `effect` is `~4.1.2` in the catalog and `4.1.2` in the lockfile, the only `effect` the lockfile resolves.
- Date read: 2026-11-14. Source paths below are relative to the package named in the heading or bullet (`src/…`).
- Packages were read from the installed pnpm store (`@alchemy.run/cloudflare`, `@alchemy.run/sql`, `alchemy`, `effect@4.1.2`) and from npm tarballs downloaded into a scratch directory (`@alchemy.run/drizzle@2.0.0-beta.85`, `drizzle-orm@1.0.0-rc.5`, `drizzle-kit@1.0.0-rc.5`, `@effect/sql-sqlite-do` `4.1.2`, `4.1.3` and `4.1.4`, `effect` `4.1.3` and `4.1.4`). Nothing was added to the workspace or installed.

## What was read and what was run

- **Read:** all package sources above, the npm registry metadata for `@alchemy.run/drizzle`, `@effect/sql-sqlite-do`, `@effect/platform-browser`, `drizzle-orm`, `drizzle-kit`, `effect` and `foldkit`, and three Alchemy docs pages ([SQL migrations for Drizzle](https://alchemy.run/sql/drizzle/migrations/), [Durable Objects](https://alchemy.run/cloudflare/compute/durable-objects/), [Add Drizzle ORM](https://alchemy.run/cloudflare/data/drizzle/)). The docs pages were fetched with `curl` and stripped of markup, so quotes are as that text read.
- **Run:** one thing. The native `tsc` 7.0.2 from the repo's store typechecked a small Durable Object, Worker and schema (listed under [Typecheck](#typecheck-of-the-smallest-shape)) against a scratch `node_modules` that mixes the installed packages with the downloaded tarballs. It is a type check only.
- **Not run:** `pnpm install` or any resolution (`node` and `pnpm` are not on `PATH` here), a bundle, workerd, `alchemy dev`, `alchemy plan` or a deploy. Every statement about bundling, resolution and `alchemy dev` is read from source and labelled as such.

## Answers in short

| Question | Answer | Basis |
| --- | --- | --- |
| Can the class-style Worker host an inline Durable Object? | Yes, with no extra machinery: define the class, import it into the Worker's construction Effect and `yield*` it. | Source, typechecked |
| Does `effect-sqlite-do` fit the object's body? | Yes. It needs the object's raw `DurableObjectStorage`, which Alchemy's `DurableObjectState` exposes as `raw.storage`. | Source, typechecked |
| Is `@alchemy.run/drizzle` the intended bridge? | Yes. Its `@alchemy.run/drizzle/Cloudflare` subpath exports `DurableObject(config)`, built for this. It peers on `drizzle-orm` and `drizzle-kit` at exactly `1.0.0-rc.5`. | Source, docs |
| Migrations | `drizzle-kit generate` writes committed SQL, `Cloudflare.SqlMigrations(dir)` embeds it in the bundle, and each object applies pending files when it activates. | Source, docs |
| One `effect` for every peer? | **Not as resolved by default.** `@effect/sql-sqlite-do` `4.1.4` peers on `effect ^4.1.4` and its types need `effect` 4.1.3 or later. The lockfile has `effect` 4.1.2. Two fixes below. | Registry, source, typechecked |
| Under `alchemy dev` | Same bundler and Durable Object bridge as a deploy, SQL storage on, data under `.alchemy/local`. Nothing observed. | Source |

## Incompatibility: `@effect/sql-sqlite-do` needs a newer `effect` than the lockfile has

The decision comment on issue #13 said both of Drizzle's ranges accept the `effect` `~4.1` this repo pins. That holds for `drizzle-orm` (`effect >=4.0.0` and `@effect/sql-sqlite-do >=4.0.0`, both optional peers). It does not hold for `@effect/sql-sqlite-do` itself.

Facts:

- `@effect/sql-sqlite-do` publishes in lockstep with `effect`: each `4.1.x` peers on `effect ^4.1.x` with the same patch (`4.1.0` → `^4.1.0` … `4.1.4` → `^4.1.4`, from the registry). `latest` is `4.1.4`.
- `@alchemy.run/drizzle@2.0.0-beta.85` depends on `@effect/sql-sqlite-do` at `^4.1.0` (a regular dependency, not a peer). A fresh resolution takes the highest match, `4.1.4`, unless something else stops it.
- `pnpm-lock.yaml` has `effect@4.1.2` and `@effect/sql-d1@4.1.0` and no `@effect/sql-sqlite-do`. `@effect/platform-browser` is at `4.1.2` (catalog `~4.1.2`).
- `SqlClient.Base` was added to `effect` in `4.1.3` (`@since 4.1.3` in `src/sql/SqlClient.ts` of the `4.1.3` tarball, absent from `4.1.2`). `@effect/sql-sqlite-do` `4.1.3` and later declare `interface SqliteClient extends Client.Base`. `4.1.2` and `4.1.0` extend `Client.SqlClient`.
- The runtime source of `@effect/sql-sqlite-do` `4.1.2` and `4.1.4` differs only in those type annotations (10 changed lines in `src/SqliteClient.ts`, nothing else under `src/`). So `4.1.4` on `effect` 4.1.2 is a peer-range and declaration mismatch. This research found no evidence of a runtime break, and it did not run it.
- `skipLibCheck: true` in `tsconfig.base.json` hides it. The scratch typecheck confirms both sides (see the [table](#typecheck-of-the-smallest-shape)).

Two ways out. Neither was tried by installing.

- **(a) Pin `@effect/sql-sqlite-do` to `4.1.2`.** It peers on `effect ^4.1.2`, which the lockfile satisfies, and its types are clean against `effect` 4.1.2 (typechecked). It is a transitive dependency of `@alchemy.run/drizzle`, so a direct dependency alone may not constrain it. An `overrides` entry would. The app should also depend on it directly, because `drizzle-orm`'s `effect-sqlite-do` driver imports it and it is only an optional peer there.
- **(b) Move `effect` to `4.1.4`.** The catalog range `~4.1.2` already allows it, and Foldkit `0.170.0` peers on `effect ~4.1.0` and `@effect/platform-browser ~4.1.0`. `@effect/platform-browser` `4.1.4` exists and peers on `effect ^4.1.4`, so it has to move with `effect`. `alchemy` and `@alchemy.run/*` peer on `effect ^4.1.0`. AGENTS.md already requires upgrading `effect`, Foldkit and the Alchemy packages together, then checking `pnpm peers check` and a single `effect` in the lockfile. Not checked: the peers of `@effect/platform-node`, and that Alchemy beta.85 and Foldkit run on `effect` 4.1.4.

What pnpm does with the unmet `^4.1.4` peer if nothing is done (warn, or install a second `effect`) was not run. A second `effect` copy would be the worse outcome, because Effect services and the Durable Object client would then come from two module instances.

Related pins. They matter because `latest` on npm is the wrong line for both:

- `drizzle-orm` dist-tags: `rc` is `1.0.0-rc.5`, `latest` is `0.45.4`. `0.45.4` has no `effect-sqlite-do`. The versions `1.0.0-rc.1` to `rc.5` exist and there is no `1.0.0`.
- `drizzle-kit`: `rc` is `1.0.0-rc.5`, `latest` is `0.31.11`.
- `@alchemy.run/drizzle` has `2.0.0-beta.84` to `beta.87` published. It peers on `alchemy` and `@alchemy.run/cloudflare` at exactly `2.0.0-beta.85`, so it must be exactly `2.0.0-beta.85` too.

## 1. What the class-style Worker needs to host an inline Durable Object

`apps/server/src/Server.ts` is `export default class Server extends Cloudflare.Worker<Server>()('Server', { main: import.meta.url }, Effect.succeed({ fetch: … })) {}`.

- **Define the object as a class.** `Cloudflare.DurableObject<Poll>()('Poll', Effect.gen(…))` (inline form, `@alchemy.run/cloudflare` `src/Workers/DurableObject.ts`). The Effect has two layers. The outer one binds resources and captures `Cloudflare.SqlMigrations`. The inner one runs per instance and returns the public methods.
- **Yield it in the Worker's construction Effect.** `const polls = yield* Poll` inside the Worker's third argument. That call does two things (`DurableObject.ts` around line 1491): `worker.bind` of a `durable_object_namespace` binding whose class name is the string `'Poll'`, and `worker.export('Poll', { kind: 'durableObject', constructor, services })`. The only requirement it adds is `Worker`, which the Worker's own construction provides.
- **Nothing else.** No resource in `alchemy/alchemy.run.ts`, no binding layer to provide, no hand-written Wrangler migration tag. The stack still only yields the Worker. The typecheck below confirms the Worker compiles with only that.
- **The bundle entry is generated.** `makeEffectVirtualEntry` in `src/Workers/Sources/Rolldown.ts` writes a virtual entry that default-exports the Worker bridge and adds `export class Poll extends DurableObjectBridge("Poll") {}` for each registered object. The Worker's `main` does not export the class itself.
- **The class name is the string.** The first argument is the logical id, the namespace and the exported class name. Per the doc comments, removing a Durable Object deletes it, and a move between Workers has to be declared with `transferredFrom`. Renaming `'Poll'` would very likely read as a new class and leave the old objects behind or delete them. Treat the string as permanent once data exists. This is inferred from the doc comments, not run.
- **The inline form cannot declare RPC `errors`.** `errors: [...]` is only accepted by the modular overload (`DurableObject<Self, Shape>()(name, { errors })` plus `.make(impl)`). The inline overload `<Self>()(name, impl)` takes no props. Failures that cross from the object to the Worker are serialised to plain `{ _tag, … }` objects (doc comment), so a Drizzle `EffectDrizzleQueryError` would arrive as a plain object. Either map or `Effect.orDie` the error inside the object, as the typechecked example does, or use the modular form.
- **Hosting a second Worker is a separate matter.** The third type argument (`Worker<Self, {}, Poll>`) and `Poll.from(Worker)` are for other Workers that bind the class. Not needed for a Worker that hosts its own object.
- **Relative imports need a tsconfig setting.** Under the repo's `nodenext`, a second source file in a Worker package means `./Poll.ts` imports, which fail with TS5097 unless `allowImportingTsExtensions` is on. That is permitted here because the base sets `emitDeclarationOnly`. The alternative is `.js` suffixes. `apps/server` has one file and gives no precedent; `apps/web` uses extensionless imports under `bundler` resolution. Whether rolldown maps a `.js` suffix back to `.ts` was not checked, and Alchemy's own docs use `.ts`.

## 2. How `drizzle-orm` `effect-sqlite-do` is constructed

From `drizzle-orm@1.0.0-rc.5` `effect-sqlite-do/driver.d.ts` and `driver.js`:

- Import path `drizzle-orm/effect-sqlite-do` (the package's `exports` is `.` and a `./*` wildcard). The migrator is `drizzle-orm/effect-sqlite-do/migrator`.
- `make(config)` needs three services: `SqliteClient` (from `@effect/sql-sqlite-do/SqliteClient`), `EffectLogger` and `EffectCache`. `makeWithDefaults(config)` provides no-op defaults for the last two, so it needs only `SqliteClient`.
- `config` is `EffectDrizzleSQLiteDoConfig`, the SQLite config without `cache`, `logger` and `jit`. `relations` is among its fields.
- The client comes from `@effect/sql-sqlite-do` (`src/SqliteClient.ts`). `SqliteClient.layer({ storage })` takes the workerd `DurableObjectStorage`. `{ db: storage.sql }` alone is accepted for queries, but then `withTransaction` fails with "Transactions require Durable Object storage; pass ctx.storage as the storage option".
- Transactions use `storage.transaction()`, not `BEGIN` and `COMMIT`. Access is serialised through a one-permit semaphore. Blobs come back as `Uint8Array` and `updateValues` is unsupported. The module is marked `@stability unstable`.
- Queries are Effects. Failures are tagged `EffectDrizzleQueryError`, and transactions add `SqlError` (doc comment in `@alchemy.run/drizzle/src/Cloudflare.ts`).
- `drizzle-orm` peers: `effect >=4.0.0` and `@effect/sql-sqlite-do >=4.0.0`, both optional. Its dev dependency on `@effect/sql-sqlite-do` is `4.0.0`.

Fit with Alchemy's object body: `DurableObjectState` has `raw: cf.DurableObjectState` (`src/Workers/DurableObjectState.ts`), so `state.raw.storage` is the raw storage `SqliteClient.layer` wants. Alchemy's own `state.storage` is an Effect wrapper and is not what the bridge uses.

## 3. `@alchemy.run/drizzle` `2.0.0-beta.85` is the bridge

- **Dependencies:** `@alchemy.run/sql` `2.0.0-beta.85`, `@effect/sql-d1 ^4.1.0`, `@effect/sql-sqlite-do ^4.1.0`.
- **Peers:** `alchemy` and `@alchemy.run/cloudflare` at `2.0.0-beta.85` (`@alchemy.run/cloudflare` optional), `drizzle-orm` at exactly `1.0.0-rc.5`, `drizzle-kit` at exactly `1.0.0-rc.5` (optional), `effect ^4.1.0`, and optional `@effect/sql-pg`, `@effect/sql-libsql` and `@effect/sql-mysql2` at `^4.1.0`.
- **It accepts `drizzle-orm` `1.0.0-rc.5`; it requires it exactly.** `alchemy@2.0.0-beta.85` itself lists `drizzle-orm` `1.0.0-rc.5` as a dev dependency. Alchemy's docs say to keep the exact Drizzle prerelease pins together and `drizzle-kit` a development dependency.
- **`@alchemy.run/cloudflare` does not depend on or import it.** It only mentions `Drizzle.DurableObject` and `Drizzle.Schema` in doc comments (`src/Workers/SqlMigrations.ts`, `src/D1/Database.ts`).
- **Use the subpath.** The root barrel (`src/index.ts`) exports the D1 client, Drizzle's error classes, `Providers` and `Schema`, and not `Cloudflare.ts`. Import `@alchemy.run/drizzle/Cloudflare`. `Schema.ts` uses `node:crypto` and Alchemy's build-time modules, which the barrel would pull into a Worker bundle (inference).
- **`Drizzle.DurableObject(config?)`** (`src/Cloudflare.ts` lines 110 to 143) runs in the object's inner Effect:
  1. `state = yield* DurableObjectState`, `storage = state.raw.storage`.
  2. Builds `SqliteDoClient.layer({ storage })` on the instance scope and takes the `SqliteClient`.
  3. Replaces the client's `withTransaction` with one that runs under a synchronous `Scheduler.MixedScheduler`. Its comment says a parent input-gate timer can block later transaction timers. I did not exercise transactions.
  4. Creates the database with `makeWithDefaults(drizzleConfig)`.
  5. Applies `migrations` (below) and dies if that fails (`Effect.orDie`): "the instance is unusable without its schema".
  6. Returns `db`.
  `config` is the Drizzle config plus `migrations?: SqlMigrations | { migrations: Record<string, string>; migrationsTable? }`.
- **`Drizzle.Schema`** (a stack resource that runs `drizzle-kit generate` on deploy) is for the D1 and Postgres path and needs `Drizzle.providers()` in the stack. The docs say `SqlMigrations` "does not run drizzle-kit or wait for `Drizzle.Schema`", and that committed migration files do not need `Drizzle.providers()`. It cannot feed a Durable Object anyway: `SqlMigrations` is called in the object's outer Effect, where a stack resource's output is not available.

## 4. Migrations

Two engines can apply the same files.

- **Drizzle's migrator.** `migrate(db, { migrations, migrationsTable? })` in `drizzle-orm/effect-sqlite-do/migrator` takes `Record<string, string>` keyed `<14-digit timestamp>_<name>`, splits each on `--> statement-breakpoint`, and records in Drizzle's own table. It is fed by the `migrations.js` that `drizzle-kit generate` emits when the config says `driver: 'durable-sqlite'` (`bundle: driver === "expo" || driver === "durable-sqlite"` in `drizzle-kit@1.0.0-rc.5`). That file imports each `migration.sql` as a text module. Alchemy's Worker bundling treats `.sql` as Text by default (`Worker.ts` docs on `rules`), so the imports have a loader by default. Not bundled here. With `driver: 'durable-sqlite'`, drizzle-kit refuses `migrate`, `push`, `pull` and `studio`.
- **Alchemy's `Cloudflare.SqlMigrations(dir)`** (`@alchemy.run/cloudflare` `src/Workers/SqlMigrations.ts`, `@alchemy.run/sql` `src/Migrations/`). The `Drizzle.DurableObject` doc comment says to prefer it over the `migrations.js` input. It reads the directory when the Worker is constructed (plan time), then embeds the records in the Worker's JavaScript through `withSqlMigrations(entrypoint, …)` in the generated entry. No `.sql` imports and no loader rules are needed, and the runtime never reads the directory. `migrations.apply()` runs in the inner Effect: it reads `__alchemy_migrations` (configurable via `{ dir, table }`) and applies each pending file and its history row in one `storage.transactionSync` (`SqlMigrationsApply.ts`). A failed file rolls back, earlier files stay applied. The first activation of a new object creates the tables, so for a poll's object that is the creation of its schema.
  - **Format.** Flat `.sql` files or the drizzle-kit v1 layout `<14 digits>_<name>/migration.sql` (`DRIZZLE_DIR_PATTERN = /^\d{14}_.+/`). A pre-v1 layout (`meta/_journal.json`) fails construction with a typed error telling you to run `drizzle-kit up`. `drizzle-kit@1.0.0-rc.5 generate` writes the v1 layout (`{out}/{timestamp}_{name}/migration.sql` plus `snapshot.json`), so no `driver` setting is needed for this route.
  - **Adopting Drizzle history.** Per the docs, existing modern Drizzle history is adopted without replaying SQL, but only one way: keep every historical file and stop using Drizzle's migrator.
  - **Per object.** Each Durable Object has its own database, so a new migration file reaches a poll's object the next time that object activates, with its own `__alchemy_migrations` table. Each activation costs a read of that table, and the first one costs a write per file plus the DDL. The row meters for Durable Object SQL are in the [storage research](https://github.com/limwa/dawn.academy/blob/research/compromise-storage-options/docs/research/compromise-storage-options.md).
- **Generating.** `drizzle-kit generate` with a `drizzle.config.ts` of `{ dialect: 'sqlite', schema, out }`. It needs no credentials. Review and commit the output; the Alchemy docs describe the same loop for D1 and Postgres.
- **The `dir` argument must be a literal string.** The runtime finds the embedded records under the key `alchemy:sql-migrations:${JSON.stringify([dir, table])}`, built from the argument as written (`SqlMigrations.ts`). The plan-time call in Node and the call inside workerd must produce the same string, otherwise the object dies with "SQL migrations for … were not captured during construction". Websites in this repo anchor paths on `import.meta.dirname` (`alchemy/alchemy.run.ts`); that expression would not give workerd the same value as plan time, so do not use it here. The path is read relative to the process's working directory (`readMigrationRecords(dir)` uses `fs.readDirectory(dir)`), which is `alchemy/` under `pnpm dev` and the other stack scripts. That makes the working path something like `'../apps/compromise-server/drizzle'`. All of this is inferred from source and from the doc comment ("Paths are relative to the directory where Alchemy runs, not this module"), not run. The same inference was in the storage research.

## 5. Under `alchemy dev`

Read from `@alchemy.run/cloudflare` `src/Workers/LocalWorkerProvider.ts` and `src/LocalRuntime.ts`. Nothing was observed.

- The local provider bundles with the same `workerBundleOptions` as a deploy, so the generated entry, the Durable Object bridge and the embedded migration records are the same.
- Each hosted class is declared to local workerd with `sql: binding.storage !== "legacy-kv"`, so SQL storage is on by default. Its storage key is `encodeURIComponent(`${workerName}-${className}`)`.
- workerd storage lives under `alchemy/.alchemy/local` (`localStorageDirectory`, gitignored). The exact subdirectory for object data was not traced.
- The runtime package pins `workerd` `1.20261026.1`.
- No watcher on the migrations directory exists in the local provider (the only directory watcher there is for container build contexts). The SQL is read when the stack is planned and is not an import, so I expect a new migration file to need a restart or a replan before running objects see it. This is an inference from the absence of a watcher, not observed.
- Jurisdictions are not implemented by local workerd (Alchemy falls back to the unrestricted namespace). Not relevant unless a jurisdiction is chosen.

## The smallest working shape

Types only: this exact code passed `tsc` (see below). Nothing here was bundled or run. The `poll` table is a placeholder to give the types something to infer, not a schema proposal.

Package `apps/compromise-server`:

- `package.json`: `exports` of `./Server` pointing at `./src/Server.ts` (as `apps/server` does). Dependencies: `@alchemy.run/cloudflare`, `@alchemy.run/drizzle`, `alchemy`, `drizzle-orm`, `@effect/sql-sqlite-do`, `effect`. Development: `drizzle-kit`, `@types/node`. Pin in the catalog: `@alchemy.run/drizzle` `2.0.0-beta.85`, `drizzle-orm` `1.0.0-rc.5`, `drizzle-kit` `1.0.0-rc.5`, and `@effect/sql-sqlite-do` per the fix chosen above. List `drizzle-orm` and `@effect/sql-sqlite-do` directly: `@effect/sql-sqlite-do` is only an optional peer of `drizzle-orm`, and the app is what installs `drizzle-orm`. It may still resolve through pnpm's hoisting without that, but this was not tested and should not be relied on.
- `drizzle.config.ts`: `defineConfig({ dialect: 'sqlite', schema: './src/schema.ts', out: './drizzle' })`. `drizzle-kit generate`, then commit `drizzle/`.
- `tsconfig.app.json`: add `allowImportingTsExtensions: true` for the relative `.ts` imports.
- The repo bookkeeping in AGENTS.md as for any new app: root `tsconfig.json` reference, `@dawn.academy/compromise-server` as a `workspace:*` dependency of `alchemy/package.json`, and `yield*` of the Worker class in `alchemy/alchemy.run.ts`. No `Drizzle.providers()` is needed.

`src/schema.ts`:

```ts
import { defineRelations } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const poll = sqliteTable('poll', {
  id: integer('id').primaryKey(),
  alliance: text('alliance').notNull(),
});

export const relations = defineRelations({ poll }, () => ({}));
```

`src/Poll.ts`:

```ts
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Drizzle from '@alchemy.run/drizzle/Cloudflare';
import * as Effect from 'effect/Effect';

import { poll, relations } from './schema.ts';

export default class Poll extends Cloudflare.DurableObject<Poll>()(
  'Poll',
  Effect.gen(function* () {
    // A literal string, read relative to Alchemy's working directory (see Migrations).
    const migrations = yield* Cloudflare.SqlMigrations('./drizzle');
    return Effect.gen(function* () {
      const db = yield* Drizzle.DurableObject({ migrations, relations });
      return {
        // typed Drizzle error channel left in place
        alliances: () => db.select().from(poll),
        // error channel collapsed to a defect
        alliancesOrDie: () => db.select().from(poll).pipe(Effect.orDie),
        insert: (alliance: string) =>
          db.insert(poll).values({ alliance }).pipe(Effect.orDie),
      };
    });
  }),
) {}
```

`src/Server.ts`:

```ts
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Effect from 'effect/Effect';
import * as HttpServerResponse from 'effect/http/HttpServerResponse';

import Poll from './Poll.ts';

export default class Server extends Cloudflare.Worker<Server>()(
  'Server',
  { main: import.meta.url },
  Effect.gen(function* () {
    const polls = yield* Poll;
    return {
      fetch: Effect.gen(function* () {
        const stub = polls.getByName('abc');
        const rows = yield* stub.alliancesOrDie();
        yield* stub.insert('x');
        return yield* HttpServerResponse.json(rows);
      }).pipe(Effect.orDie),
    };
  }),
) {}
```

The typechecked literal `'./drizzle'` matches the Alchemy doc example, where the stack runs next to the folder. In this repo the stack runs from `alchemy/`, so for `apps/compromise-server/drizzle` the literal would be `'../apps/compromise-server/drizzle'`. The string type-checks either way. Which one resolves was not run.

## Typecheck of the smallest shape

`tsc` 7.0.2 (`@typescript/typescript-linux-x64@7.0.2`, the compiler behind the repo's `tsc`). The compiler options mirror `tsconfig.base.json` plus `allowImportingTsExtensions`. The scratch `node_modules` linked the installed `effect@4.1.2`, `alchemy`, `@alchemy.run/cloudflare` and `@alchemy.run/sql` from the store, and copied the downloaded `@alchemy.run/drizzle`, `drizzle-orm`, `drizzle-kit` and `@effect/sql-sqlite-do` tarballs flat beside them. pnpm's peer layout was not reproduced, so this checks types, not resolution.

| Case | Result |
| --- | --- |
| Shape above, `@effect/sql-sqlite-do` `4.1.4`, `skipLibCheck: true` (the repo's setting) | No errors |
| Same, `skipLibCheck: false` | One error concerns this stack of packages: `SqliteClient.d.ts(50,46) TS2694: … has no exported member 'Base'` (`effect@4.1.2`'s `SqlClient`). The run also reports 134 other errors inside declaration files of `@alchemy.run/cloudflare`, `effect`, `@alchemy.run/sql` and `drizzle-orm` (its SingleStore driver), which `skipLibCheck: true` already hides in this repo. The `drizzle-orm` ones are a missing `mysql2` type package (SingleStore), `TextDecoder` used as a type in `utils.d.ts`, and the `PgRole` policy classes; I did not chase them. None is under `drizzle-orm`'s `effect-sqlite-do` or `sqlite-core` directories, and none mentions `@effect/sql-sqlite-do` |
| Shape above, `@effect/sql-sqlite-do` `4.1.2`, both settings | No errors in `@effect/sql-sqlite-do`, `drizzle-orm`'s `effect-sqlite-do`, `@alchemy.run/drizzle` or the example files |
| Control: call a method the object does not have, and assign the rows to `number` | Both reported: `Property 'doesNotExist' does not exist on type 'DurableObjectStub<Poll>'` and the row type `{ id: number; alliance: string; }[]` is not assignable to `number`. So the stub and the query result are really typed |

I did not inspect what the hidden `Base` error does to inferred types when `skipLibCheck` is on.

## Not established

- Nothing was installed, resolved, bundled, run in workerd, planned, deployed or run under `alchemy dev`. That includes whether rolldown bundles `drizzle-orm`'s `effect-sqlite-do` path cleanly. The one thing checked is that its `sqlite-core`, `effect-core`, `effect-sqlite-do` and `cache` directories contain no `node:` imports.
- How pnpm resolves `@effect/sql-sqlite-do` and its unmet peer, whether an `overrides` entry constrains it as intended, and whether a release-age gate (the workspace sets `minimumReleaseAgeExclude`) affects `4.1.4` or `drizzle-orm` `1.0.0-rc.5`.
- That the stack runs with `alchemy/` as its working directory (inferred from the `alchemy` package's scripts and AGENTS.md, as in the storage research), and so the exact `SqlMigrations` path. That `import.meta.dirname` would break the key is inferred from how the key is built.
- Whether Alchemy beta.85 and Foldkit run on `effect` `4.1.4`, and the peers of `@effect/platform-node`.
- Drizzle transactions and the `withTransaction` scheduler patch under real input gates; the rationale is from a source comment.
- Whether `alchemy dev` picks up a new migration file without a restart.
- Whether rolldown resolves `./x.js` to `./x.ts`.
- Where under `alchemy/.alchemy/local` the object data sits.
- The size of the row writes and reads that migrations add per object activation.
