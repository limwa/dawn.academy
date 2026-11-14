# One Durable Object per poll

`compromise-server` keeps each poll in its own SQLite-backed Durable Object, named after the poll's code, with Drizzle's Effect client over it. A poll is small and self-contained, so its object orders its own writes, lives near the alliance that created it, and can delete itself. We chose this over a single D1 database knowing the cost: nothing can list, count or query across polls.

## Considered Options

- **A single D1 database.** Queries across polls and schema changes applied once on deploy, but one fixed location for every alliance.
- **Workers KV.** Rejected outright: reads can be stale after a write, concurrent writes lose updates, and the free tier allows 1,000 writes a day for the whole app.

## Consequences

- Both links carry the poll code, because the code is the only way to find a poll's object: `/poll/<code>` and `/poll/<code>/manage?key=<secret>`.
- A schema change reaches a poll only when its object next wakes, so migrations must tolerate objects at older versions.
- Anything that needs a view across polls, such as usage figures or limits per visitor, needs a separate mechanism.
