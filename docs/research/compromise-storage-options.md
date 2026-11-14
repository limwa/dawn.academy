# Cloudflare storage options for `compromise-server` under the pinned Alchemy beta

Research for [issue #4](https://github.com/limwa/dawn.academy/issues/4), a child of the map [issue #3](https://github.com/limwa/dawn.academy/issues/3). Facts and trade-offs only. It does not pick an option.

- Pinned versions: `alchemy` and `@alchemy.run/cloudflare` are `2.0.0-beta.85` (`pnpm-workspace.yaml` catalog, confirmed in each installed `package.json`). `@alchemy.run/cloudflare` depends on `@alchemy.run/cloudflare-runtime` at exactly `2.0.0-beta.85`.
- Cloudflare documentation was read on 2026-11-14. Numbers are as the pages stated them that day.
- Alchemy source paths below are relative to the installed `@alchemy.run/cloudflare` package (`src/…`).
- Nothing was run. Every statement about `alchemy dev` is read from source, not observed.

## The workload

From the map's Notes and `GLOSSARY.md`: a poll has a roster of up to 100 names and up to 100 responses. A response is 288 availabilities, each one of Always, Usually or Never. A response is written a handful of times (once, plus corrections until the poll closes) and a poll is read often.

A full poll is 100 × 288 = 28,800 availabilities. Three states need 2 bits, so a response is 72 bytes packed or 288 bytes as one character per slot. A whole poll's responses are under 30 KB before names and JSON overhead. That is far below every per-value size limit listed below, so the limits that matter are the per-operation quotas, not sizes.

The storage shape decides what one operation costs:

| Shape | Writes per response written | Units read to load a full poll |
| --- | --- | --- |
| One row per availability | 288 rows (more with secondary indexes) | 28,800 rows |
| One row or key per response | 1 | up to 100 |
| One value per poll | 1, as a read-modify-write of a shared value | 1 |

## What applies to every option

- The pattern in this package is that a resource is declared at module level next to the Worker and bound inside the Worker's construction Effect. The stack only yields the Worker. `README.md` shows it with R2: `export const Bucket = Cloudflare.R2.Bucket("Bucket")`, then `yield* Cloudflare.R2.ReadWriteBucket(Bucket)` inside the Worker.
- A binding is a `Binding.Service`: calling it returns an Effect that requires the service itself (`alchemy/src/Binding.ts`, the `Self` in the requirements of the callable). So the Worker's Effect has to be given the implementation layer, for example `.pipe(Effect.provide(Cloudflare.R2.ReadWriteBucketBinding))` in `README.md`. The short examples in the D1 and KV doc comments leave that line out. `src/KV/Namespace.ts` says it in words: "Provide `Cloudflare.KV.ReadWriteNamespaceBinding` […] in the worker's runtime layer".
- Binding happens in the construction phase and the client's methods run in the runtime phase. Runtime methods carry a `RuntimeContext` requirement.
- `apps/compromise-server` needs `@alchemy.run/cloudflare`, `alchemy` and `effect` in its own `package.json`, as `apps/server` has (AGENTS.md).
- Workers Free limits sit in front of any storage choice: 100,000 requests per day, 10 ms CPU per request, 50 subrequests per request. Past the daily limit Cloudflare returns error 1027. Limits reset at midnight UTC. ([Workers limits](https://developers.cloudflare.com/workers/platform/limits/))
- Local state for `alchemy dev` lives under `.alchemy/local` (`src/LocalRuntime.ts`, `localStorageDirectory`), inside the gitignored `alchemy/.alchemy/`.

## D1

### Declaring and binding (beta.85)

- Resource: `Cloudflare.D1.Database("id", props)` (`src/D1/Database.ts`). Props: `name`, `primaryLocationHint` (`wnam`, `enam`, `weur`, `eeur`, `apac`, `oc`), `readReplication`, `jurisdiction`, `migrations`, `importFiles`, `clone`.
- Changing `primaryLocationHint`, `jurisdiction` or an explicit `name` replaces the database. With an explicit name kept across the replacement, "the existing database and its data are deleted before the new one is created" (doc comment on `name`).
- `migrations` takes a directory path, a `{ dir, table? }` object or a `Drizzle.Schema` resource. Pending files are applied on deploy. Bookkeeping lives in an `__alchemy_migrations` table.
- Relative `migrations` and `importFiles` paths resolve against `process.cwd()` (`rootDir` at the end of `src/D1/Database.ts`). The stack runs from `alchemy/`, so a relative path is relative to `alchemy/`, not to `apps/compromise-server`. Websites in this repo already anchor paths on `import.meta.dirname` for the same reason.
- Binding: `yield* Cloudflare.D1.QueryDatabase(db)` with the layer `Cloudflare.D1.QueryDatabaseBinding` provided. It registers a native `d1` binding named after the resource's logical id (`src/D1/QueryDatabaseBinding.ts`).

### Use from Effect code

- The client (`src/D1/QueryDatabase.ts`) has `prepare(sql).bind(...).all() / first() / run() / raw()`, `exec(sql)`, `batch(statements)` and `raw` (the underlying `D1Database`).
- Every executor's error channel is `never`. The implementation wraps the native promise in `Effect.promise`, so a failed query is a defect, not a typed failure.
- `@alchemy.run/cloudflare/D1/SQL` (reachable through the package's `./*` export) wraps the binding in `@effect/sql-d1`: `SQL.D1(d1)` gives a tagged-template client and `SQL.D1Layer(d1)` provides `SqlClient.SqlClient`. `@effect/sql-d1` is a regular dependency of `@alchemy.run/cloudflare`, so the subpath needs no extra install.
- The Drizzle examples in the doc comments use `@alchemy.run/drizzle`. That package is not installed in this workspace.

### Consistency

- Without read replication, "D1 routes all queries (both read and write) to a specific database instance" in one location. Read replication is opt-in, needs the Sessions API to be used at all, and costs nothing extra. Within a session the API "ensures sequential consistency". ([read replication](https://developers.cloudflare.com/d1/best-practices/read-replication/))
- `batch()` runs its statements in order as a transaction: on failure "it aborts or rolls back the entire sequence". The D1 database API page does not describe interactive `BEGIN`/`COMMIT` transactions. ([D1 database API](https://developers.cloudflare.com/d1/worker-api/d1-database/))
- Cloudflare's storage comparison page does not name a consistency model for D1. ([storage options](https://developers.cloudflare.com/workers/platform/storage-options/))
- One database holds every poll, so one location serves every alliance. `primaryLocationHint` picks it at creation and cannot be changed without a replacement.

### Limits and free tier

From [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/):

| | Free | Workers Paid |
| --- | --- | --- |
| Rows read | 5 million / day | 25 billion / month included, then $0.001 per million |
| Rows written | 100,000 / day | 50 million / month included, then $1.00 per million |
| Storage | 5 GB total | 5 GB included, then $0.75 per GB-month |
| Databases | 10 | 100,000 included |
| Database size | 500 MB | 10 GB |
| Queries per Worker invocation | 50 | 1,000 |

- Both plans: 2 MB maximum string, BLOB or row; 100 KB maximum statement; 100 bound parameters per query; 100 columns per table.
- A `batch()` counts as one query towards the per-invocation limit, and per-query limits apply to each statement in it.
- A write to an indexed column counts an extra row written, because the table and the index are both updated.
- At the free daily limit, "you will not be able to run queries against D1" until 00:00 UTC.

Against the workload:

- One row per availability: a response is 288 rows written, so the free tier covers about 347 response writes per day (100,000 ÷ 288) before any index. Loading a poll reads 28,800 rows, so about 173 full loads per day (5,000,000 ÷ 28,800). A 288-row insert does not fit one statement under the 100-parameter limit, so it needs a batch of several statements or a JSON-driven insert.
- One row per response: 1 row written per response write and up to 100 rows read per poll load. The free tier covers about 100,000 response writes and 50,000 full loads per day.
- One row per poll: 1 row read per load. Each response write rewrites the shared row, so two players responding at once must be merged in SQL (a single statement or a batch), not in Worker code.

### Expiry and deletion

D1 has no per-row expiry. Rows go away when a query deletes them, so expiry needs either a check at read time or a scheduled job. `src/Workers/CronEventSource.ts` provides Cron Triggers for Effect Workers. Deleting a poll is a `DELETE` over its rows. The D1 pricing page does not say how deletes are counted. The Durable Objects pricing page says deletes count as rows written and that its row rates match D1's. Time Travel keeps 7 days of restore history on Free and 30 on Paid.

### Under `alchemy dev`

- The local provider makes the database "purely virtual: a `dev:` id keyed into the local workerd D1 simulator (DO SQLite under `.alchemy/local/d1`)" (`src/D1/Database.ts`, `ProviderLocal`).
- "Migrations ARE applied locally": reconcile boots an ephemeral workerd gateway and runs the same migration flow as the live provider.
- `jurisdiction` is ignored by the local simulator (`src/Workers/DurableObject.ts`, comment on jurisdictions).

## Durable Objects (SQLite-backed)

### Declaring and binding (beta.85)

- A Durable Object is a class: `export default class Poll extends Cloudflare.DurableObject<Poll>()("Poll", Effect.gen(...)) {}` (inline form), or a bare class plus `Poll.make(...)` (modular form) (`src/Workers/DurableObject.ts`).
- The body is two nested Effects. The outer one binds resources and resolves `yield* Cloudflare.DurableObjectState`. The inner one runs per instance and returns the public methods. Storage calls are only allowed in the inner one.
- The Worker gets a namespace with `yield* Poll` in its construction Effect and addresses an instance with `getByName(name)`, `getById(id)`, `idFromName` or `newUniqueId`. No separate resource is declared in the stack and no binding layer is named in the inline examples.
- In the modular form the host Worker provides the implementation (`Effect.provide(CounterLive)` in the doc example) and may declare the class in its type: `Cloudflare.Worker<Self, {}, Counter>()`.
- `storage` defaults to `"sqlite"`. The Worker provider emits `new_sqlite_classes` migrations for new classes on its own (`src/Workers/WorkerProvider.ts`: "Default all new Durable Object classes to SQLite"). There is no hand-written migration tag.
- A class can move between Workers with `transferredFrom`, which carries its stored objects along.

### Use from Effect code

- Methods returned from the inner Effect become typed RPC methods on the stub. They must return an Effect, and may return a `Stream`. The stub also has `fetch(request)`.
- Errors that cross the RPC boundary are serialised to plain objects. Listing the tagged-error classes in the `errors` prop lets the caller get real instances back for `Effect.catchTag`.
- `state.storage` (`src/Workers/DurableObjectStorage.ts`) offers key-value `get`, `put`, `delete`, `list`, `deleteAll`; `sql.exec(query, ...bindings)` returning a cursor with `toArray()`, `one()`, `next()`, and usable as a `Stream`; `transaction(effect)`; and alarms.
- Storage methods have a `never` error channel. `transaction` can fail with `DurableObjectStorageError` and rolls back on typed failure, defect or interruption. On SQLite-backed storage "SQL, KV, and alarm writes to this storage commit together".
- `Cloudflare.SqlMigrations("./dir")` captures `.sql` files at construction and `migrations.apply()` runs the pending ones when an instance starts. Each instance has its own database, so a schema change reaches a poll's object the next time that object starts. Paths are "relative to the directory where Alchemy runs, not this module", so `alchemy/` again.
- No `@effect/sql` `SqlClient` wrapper for Durable Object SQLite ships in `@alchemy.run/cloudflare` at this version: `src/D1/SQL.ts` is the only file in the package that references `SqlClient`. Other `@alchemy.run/*` packages were not searched. The doc comments mention `Drizzle.DurableObject` from `@alchemy.run/drizzle`, which is not installed.
- Redeploys reach a busy object late: it "keeps running its previous code for up to about 5 minutes", and a new Worker calling a method only the new code has fails with `RpcCallError`. The doc comment advises backward-compatible RPC changes. `codeUpdateStrategy` on the Worker changes the delay.

### Consistency

- "Durable Objects are single-threaded and cooperatively multi-tasked", each "has a globally-unique name", and storage is "private to its unique instance". ([what are Durable Objects](https://developers.cloudflare.com/durable-objects/concepts/what-are-durable-objects/))
- Cloudflare's storage comparison describes "strict serializability" for Durable Objects. ([storage options](https://developers.cloudflare.com/workers/platform/storage-options/))
- With one object per poll, every read and write for that poll passes through one single-threaded instance, so two players responding at once are ordered rather than racing.
- An object is created "geographically close to where it is first requested" and stays there. A `locationHint` only applies at creation.
- Data is spread over many objects. Anything across polls (listing polls, counting them, sweeping old ones) has no query to run and needs a separate index, or each object looking after itself.

### Limits and free tier

From [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/):

| | Free | Workers Paid |
| --- | --- | --- |
| Requests | 100,000 / day | 1 million / month included, then $0.15 per million |
| Duration | 13,000 GB-s / day | 400,000 GB-s / month included, then $12.50 per million GB-s |
| Rows read | 5 million / day | 25 billion / month included, then $0.001 per million |
| Rows written | 100,000 / day | 50 million / month included, then $1.00 per million |
| SQL stored data | 5 GB total | 5 GB-month included, then $0.20 per GB-month |
| Classes per account | 100 | 500 |

- The Free plan only offers SQLite-backed objects. The key-value backend is Paid-only and only for accounts that already have such a namespace.
- Row limits and rates match D1's. Key-value methods on a SQLite-backed object are billed as rows read and written. Each `setAlarm()` is one row written. Deletes count as rows written.
- Each RPC session from the Worker counts as one Durable Object request, on top of the Worker's own request. Duration is billed at 128 MB while the object is active.
- Per object: 10 GB storage, 8 MB maximum row, string or BLOB, 100 KB statement, 100 bound parameters, and a soft limit of about 1,000 requests per second.
- Past a free limit, further operations of that type fail until 00:00 UTC.
- The limits page's table gives 5 GB of free storage per account while its FAQ says 1 GB. The pages disagree.
- The pricing page still describes SQLite storage billing as starting "in January 2026" in the future tense, so it does not confirm that storage billing is live.

Against the workload, the row arithmetic is the same as D1's for each shape, because the row quotas are the same numbers. The extra meters are the request and duration quotas: every poll load or response write that reaches the object is one of the 100,000 free daily Durable Object requests.

### Expiry and deletion

Each object has one native alarm. Alchemy layers named, payload-carrying schedules over it (`Alchemy.makeCallback`, or `Cloudflare.Workers.scheduleEvent` with an `alarm` handler), stored in the object's SQLite. `deleteAll()` "Deletes all stored data, effectively deallocating all storage used by the Durable Object" ([SQLite storage API](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)). So a poll's object can expire and erase itself without a job that knows about every poll. Point-in-time recovery covers the past 30 days.

### Under `alchemy dev`

- The local Worker provider declares the Worker's classes to local workerd with `sql: binding.storage !== "legacy-kv"`, so SQL storage is on by default locally as well (`src/Workers/LocalWorkerProvider.ts`).
- The provider passes the shared `.alchemy/local` storage directory to the runtime. The exact subdirectory for Durable Object data was not traced.
- "Local workerd (`alchemy dev`) does not implement jurisdictions", so the unrestricted namespace is used.

## Workers KV

### Declaring and binding (beta.85)

- Resource: `Cloudflare.KV.Namespace("id", { title? })` (`src/KV/Namespace.ts`).
- Binding: `yield* Cloudflare.KV.ReadWriteNamespace(ns)` with the layer `Cloudflare.KV.ReadWriteNamespaceBinding`. `ReadNamespace` and `WriteNamespace` are least-privilege variants with their own `…Binding` layers. Each registers a native `kv_namespace` binding (`src/KV/NamespaceBinding.ts`).
- `…Http` layers reach the same namespace over the REST API with a scoped token instead of a native binding.
- `Cloudflare.KV.InstantNamespace` also exists. Its doc comment says it "Requires private beta access" and that the beta limits a namespace to 1 MB and 10,000 pairs with one write per namespace per second.

### Use from Effect code

- Read client: `get(key)` with `"text"`, `"json"`, `"arrayBuffer"` or `"stream"`, `get([keys])` returning a `Map`, `getWithMetadata`, `list(options)`, and `raw` (`src/KV/ReadNamespace.ts`).
- Write client: `put(key, value, options?)` and `delete(key)` (`src/KV/WriteNamespace.ts`). `options` is the native `KVNamespacePutOptions`, which carries expiry and metadata.
- Every method fails with a typed `NamespaceError`, where D1's executors and Durable Object storage calls other than `transaction` are typed `never`.

### Consistency

- "KV achieves high performance by being eventually-consistent." "Changes may take up to 60 seconds or more to be visible in other global network locations". ([how KV works](https://developers.cloudflare.com/kv/concepts/how-kv-works/))
- A write is usually visible at once in the location that made it, but "this is not guaranteed and therefore it is not advised to rely on this behaviour". A player who corrects a response and reloads can be shown the old one.
- "Negative lookups indicating that the key does not exist are also cached", so a poll that was just created can look missing from another location for the same period.
- "If concurrent writes are made to the same key, the last write will take precedence." ([write key-value pairs](https://developers.cloudflare.com/kv/api/write-key-value-pairs/)) With one value per poll, two players responding at once is a read-modify-write race and one response is lost. One key per response avoids writing a shared key.
- KV is "not ideal for applications where you need support for atomic operations". The same page suggests sending all writes for a key through a Durable Object when ordering matters.

### Limits and free tier

From [KV limits](https://developers.cloudflare.com/kv/platform/limits/) and [KV pricing](https://developers.cloudflare.com/kv/platform/pricing/):

| | Free | Workers Paid |
| --- | --- | --- |
| Keys read | 100,000 / day | 10 million / month included, then $0.50 per million |
| Keys written | 1,000 / day | 1 million / month included, then $5.00 per million |
| Keys deleted | 1,000 / day | 1 million / month included, then $5.00 per million |
| List requests | 1,000 / day | 1 million / month included, then $5.00 per million |
| Stored data | 1 GB | 1 GB included, then $0.50 per GB-month |

- Both plans: 1 write per second to the same key (a faster second write gets a `429`), 512-byte keys, 1,024 bytes of metadata per key, 25 MiB values, 1,000 operations per Worker invocation.
- Past a free daily limit, "further operations of that type will fail with an error" until 00:00 UTC.

Against the workload:

- The free tier allows 1,000 writes per day across the whole app. Creating a poll and every response written or corrected each take at least one. That is fewer than 10 polls' worth of responses per day at 100 players each.
- One key per response: loading a poll needs up to 100 values. Whether a multi-key `get` is billed as one read or as one per key was not established from the pages read. It counts as one operation towards the per-invocation limit.
- One value per poll: 1 read per load, with the lost-update race above and the 1 write per second per key limit shared by all of a poll's players.

### Expiry and deletion

KV has native expiry: `expiration` (absolute) or `expirationTtl` (relative, "The minimum value is 60") on `put`. Expiry is per key, so a poll stored under several keys needs the same expiry set on each write. Deleting a poll is one `delete` per key, against the 1,000 deletes per day on Free.

### Under `alchemy dev`

- The local provider makes the namespace "purely virtual: a `dev:` id keyed into the local workerd KV simulator"; "data persists under `.alchemy/local/kv`" (`src/KV/Namespace.ts`, `ProviderLocal`).
- Whether the local simulator reproduces cross-location propagation delay was not checked in source. A single local store has no second location, so stale reads are unlikely to show up in local testing. That is an inference.

## Side by side

| | D1 | Durable Object (SQLite) | KV |
| --- | --- | --- | --- |
| Declared as | Resource + binding layer | Class yielded by the Worker | Resource + binding layer |
| Schema | Migrations directory applied on deploy | Migrations applied by each object on start, or none with key-value methods | None |
| Client error channel | `never` (defects) | `never`, except `transaction` | Typed `NamespaceError` |
| Effect SQL client shipped | Yes, `D1/SQL` over `@effect/sql-d1` | No | Not applicable |
| Concurrent responses to one poll | Ordered by the single primary; multi-statement atomicity through `batch()` | Ordered by the single-threaded object | Last write wins on a shared key |
| Read after own write | From the primary, unless replicas are enabled | Yes | Not guaranteed |
| Queries across polls | Yes, one database | No, one object per poll | `list` by key prefix only |
| Location | One primary for all polls | Per object, near its first request | Global, cached per location |
| Native expiry | No | Alarms + `deleteAll()` | `expirationTtl`, per key |
| Free daily write quota | 100,000 rows written | 100,000 rows written | 1,000 keys written |
| Local data under `alchemy dev` | `.alchemy/local/d1`, migrations applied | Local workerd with SQL storage | `.alchemy/local/kv` |

The options are not exclusive. A Durable Object can bind D1 or KV in its outer Effect (the doc examples bind `Cloudflare.D1.QueryDatabase` inside one), and Cloudflare's KV page describes routing a key's writes through a Durable Object.

## Not established

- Nothing was deployed or run, so no claim here was observed in `alchemy dev` or on Cloudflare.
- The Cloudflare pages were read through a summarising fetch, so quoted fragments are as that tool relayed them.
- What this repo's class-style Worker (`Cloudflare.Worker<Server>()(…)` in `apps/server`) needs, beyond yielding the class, to host an inline Durable Object.
- That the stack runs with `alchemy/` as its working directory is inferred from the `alchemy` package's scripts and AGENTS.md.
- The directory where local Durable Object data is stored.
- Whether SQLite storage billing for Durable Objects is live, and whether the free storage cap is 1 GB or 5 GB.
- How a multi-key KV `get` is billed.
- D1's named consistency model on a single primary, and whether interactive transactions are available.
- Whether `@alchemy.run/drizzle` at `2.0.0-beta.85` fits this workspace. It is not installed.
