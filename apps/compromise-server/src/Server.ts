import * as Cloudflare from '@alchemy.run/cloudflare';
import { CompromiseApi, PollNotFound } from '@dawn.academy/compromise/Api';
import { claimFreshPollCode } from '@dawn.academy/compromise/PollCode';
import * as Http from 'alchemy/Http';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as HttpApiBuilder from 'effect/http-api/HttpApiBuilder';
import * as HttpRouter from 'effect/http/HttpRouter';

import Poll from './Poll.ts';

export default class Server extends Cloudflare.Worker<Server>()(
  'CompromiseServer',
  {
    main: import.meta.url,
  },
  Effect.gen(function* () {
    const polls = yield* Poll;

    const handlers = HttpApiBuilder.group(CompromiseApi, 'polls', (group) =>
      group
        .handle('createPoll', ({ payload }) =>
          claimFreshPollCode((code) => polls.getByName(code).create(payload.allianceName)).pipe(
            Effect.map((code) => ({ code })),
            Effect.orDie,
          ),
        )
        .handle('getPoll', ({ params }) =>
          polls
            .getByName(params.code)
            .get()
            .pipe(
              Effect.flatMap((found) =>
                found === null
                  ? Effect.fail(new PollNotFound({ code: params.code }))
                  : Effect.succeed(found),
              ),
              Effect.orDie,
            ),
        ),
    );

    const api = yield* HttpRouter.toHttpEffect(
      HttpApiBuilder.layer(CompromiseApi).pipe(
        Layer.provide(handlers),
        Layer.provide(Http.Platform),
      ),
    );

    return { fetch: api };
  }),
) {}
