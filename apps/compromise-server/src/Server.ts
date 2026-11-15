import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Http from 'alchemy/Http';
import type { RuntimeContext } from 'alchemy/RuntimeContext';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as Layer from 'effect/Layer';

import { makeApiLayer, type VisitorLimits } from './Handlers.ts';
import Poll from './Poll.ts';

/**
 * The runtime of the request being served. The rate limit binding needs it when it is called, but
 * the handlers are built before any request exists, so `fetch` hands it to them through the fiber.
 */
const CurrentRuntime = Context.Reference<Context.Context<RuntimeContext> | undefined>(
  'compromise/CurrentRuntime',
  { defaultValue: () => undefined },
);

export default class Server extends Cloudflare.Worker<Server>()(
  'CompromiseServer',
  {
    main: import.meta.url,
  },
  Effect.gen(function* () {
    const polls = yield* Poll;

    // Cloudflare's rate limit binding counts per key. The key is the visitor's address, which goes
    // no further than this call: it is not stored, logged or passed to a poll's object. The
    // platform's counting is approximate and kept per location, so the numbers are targets.
    // NOTE: A namespace id names a configuration, account-wide: each limit needs its own.
    const wrongPins = yield* Cloudflare.RateLimit('WrongPinsPerVisitor', {
      namespaceId: 4201,
      simple: { limit: 5, period: 60 },
    });
    const creations = yield* Cloudflare.RateLimit('PollCreationsPerVisitor', {
      namespaceId: 4202,
      simple: { limit: 5, period: 60 },
    });
    /** Within the limit, or true when the platform cannot say: a failed counter must not shut players out. */
    const allowed = (limit: typeof wrongPins) => (visitor: string) =>
      Effect.gen(function* () {
        const runtime = yield* CurrentRuntime;
        if (runtime === undefined) return true;
        return yield* limit.limit({ key: visitor }).pipe(
          Effect.map(({ success }) => success),
          Effect.catch(() => Effect.succeed(true)),
          Effect.provideContext(runtime),
        );
      });
    const limits: VisitorLimits = {
      wrongPin: allowed(wrongPins),
      createPoll: allowed(creations),
    };

    // `makeApiLayer` is the whole API, PIN gate included.
    const api = yield* HttpRouter.toHttpEffect(
      makeApiLayer(
        {
          create: (code, poll, now) => polls.getByName(code).create(poll, now),
          checkAccess: (code, presented, now) => polls.getByName(code).checkAccess(presented, now),
          get: (code) => polls.getByName(code).get(),
          getResponse: (code, entryId) => polls.getByName(code).getResponse(entryId),
          getResultsInput: (code) => polls.getByName(code).getResultsInput(),
          getClosedResultsInput: (code) => polls.getByName(code).getClosedResultsInput(),
          putResponse: (code, entryId, response, now) =>
            polls.getByName(code).putResponse(entryId, response, now),
          getManaged: (code, now) => polls.getByName(code).getManaged(now),
          updateSettings: (code, settings) => polls.getByName(code).updateSettings(settings),
          setClosed: (code, closed) => polls.getByName(code).setClosed(closed),
          updateSlotRules: (code, rules, now) => polls.getByName(code).updateSlotRules(rules, now),
          addName: (code, name) => polls.getByName(code).addName(name),
          renameName: (code, entryId, name) => polls.getByName(code).renameName(entryId, name),
          removeName: (code, entryId) => polls.getByName(code).removeName(entryId),
          getManagedResponse: (code, entryId) => polls.getByName(code).getManagedResponse(entryId),
          deleteResponse: (code, entryId) => polls.getByName(code).deleteResponse(entryId),
          remove: (code) => polls.getByName(code).remove(),
        },
        limits,
      ).pipe(Layer.provide(Http.Platform)),
    );

    return {
      fetch: Effect.gen(function* () {
        const runtime = yield* Effect.context<RuntimeContext>();
        return yield* api.pipe(Effect.provideService(CurrentRuntime, runtime));
      }),
    };
  }).pipe(Effect.provide(Cloudflare.Workers.RateLimitBinding)),
) {}
