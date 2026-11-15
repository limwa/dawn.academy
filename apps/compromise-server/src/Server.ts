import * as Cloudflare from '@alchemy.run/cloudflare';
import { CompromiseApi } from '@dawn.academy/compromise/Api';
import * as Http from 'alchemy/Http';
import * as Effect from 'effect/Effect';
import * as HttpApiBuilder from 'effect/http-api/HttpApiBuilder';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as Layer from 'effect/Layer';

import { makePollHandlers } from './Handlers.ts';
import Poll from './Poll.ts';

export default class Server extends Cloudflare.Worker<Server>()(
  'CompromiseServer',
  {
    main: import.meta.url,
  },
  Effect.gen(function* () {
    const polls = yield* Poll;

    const handlers = makePollHandlers({
      create: (code, poll) => polls.getByName(code).create(poll),
      get: (code) => polls.getByName(code).get(),
      getResponse: (code, entryId) => polls.getByName(code).getResponse(entryId),
      putResponse: (code, entryId, response, now) =>
        polls.getByName(code).putResponse(entryId, response, now),
    });

    const api = yield* HttpRouter.toHttpEffect(
      HttpApiBuilder.layer(CompromiseApi).pipe(
        Layer.provide(handlers),
        Layer.provide(Http.Platform),
      ),
    );

    return { fetch: api };
  }),
) {}
