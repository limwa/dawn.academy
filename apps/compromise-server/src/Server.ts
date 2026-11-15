import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Http from 'alchemy/Http';
import * as Effect from 'effect/Effect';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as Layer from 'effect/Layer';

import { makeApiLayer } from './Handlers.ts';
import Poll from './Poll.ts';

export default class Server extends Cloudflare.Worker<Server>()(
  'CompromiseServer',
  {
    main: import.meta.url,
  },
  Effect.gen(function* () {
    const polls = yield* Poll;

    // `makeApiLayer` is the whole API, PIN gate included.
    const api = yield* HttpRouter.toHttpEffect(
      makeApiLayer({
        create: (code, poll) => polls.getByName(code).create(poll),
        checkAccess: (code, presented) => polls.getByName(code).checkAccess(presented),
        get: (code) => polls.getByName(code).get(),
        getResponse: (code, entryId) => polls.getByName(code).getResponse(entryId),
        getResultsInput: (code) => polls.getByName(code).getResultsInput(),
        getClosedResultsInput: (code) => polls.getByName(code).getClosedResultsInput(),
        putResponse: (code, entryId, response, now) =>
          polls.getByName(code).putResponse(entryId, response, now),
        getManaged: (code) => polls.getByName(code).getManaged(),
        updateSettings: (code, settings) => polls.getByName(code).updateSettings(settings),
        setClosed: (code, closed) => polls.getByName(code).setClosed(closed),
        updateSlotRules: (code, rules, now) => polls.getByName(code).updateSlotRules(rules, now),
        addName: (code, name) => polls.getByName(code).addName(name),
        renameName: (code, entryId, name) => polls.getByName(code).renameName(entryId, name),
        removeName: (code, entryId) => polls.getByName(code).removeName(entryId),
        getManagedResponse: (code, entryId) => polls.getByName(code).getManagedResponse(entryId),
        deleteResponse: (code, entryId) => polls.getByName(code).deleteResponse(entryId),
        remove: (code) => polls.getByName(code).remove(),
      }).pipe(Layer.provide(Http.Platform)),
    );

    return { fetch: api };
  }),
) {}
