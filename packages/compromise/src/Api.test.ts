import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as HttpApiBuilder from 'effect/http-api/HttpApiBuilder';
import * as HttpApiTest from 'effect/http-api/HttpApiTest';
import * as HttpServer from 'effect/http/HttpServer';
import { describe, expect, test } from 'vitest';

import { CompromiseApi, PollNotFound } from './Api.js';

const polls = new Map<string, string>();

const handlers = HttpApiBuilder.group(CompromiseApi, 'polls', (group) =>
  group
    .handle('createPoll', ({ payload }) =>
      Effect.sync(() => {
        polls.set('abc234', payload.allianceName);
        return { code: 'abc234' };
      }),
    )
    .handle('getPoll', ({ params }) => {
      const allianceName = polls.get(params.code);
      return allianceName === undefined
        ? Effect.fail(new PollNotFound({ code: params.code }))
        : Effect.succeed({ allianceName });
    }),
);

const makeClient = HttpApiTest.groups(CompromiseApi, ['polls']);

const run = <A, E>(
  f: (client: Effect.Success<typeof makeClient>) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    makeClient.pipe(
      Effect.flatMap(f),
      Effect.provide(Layer.mergeAll(handlers, HttpServer.layerServices)),
      Effect.scoped,
    ),
  );

describe('CompromiseApi', () => {
  test('a created poll can be read back by its code', async () => {
    const result = await run((client) =>
      Effect.gen(function* () {
        const { code } = yield* client.polls.createPoll({ payload: { allianceName: 'Dawn' } });
        return yield* client.polls.getPoll({ params: { code } });
      }),
    );
    expect(result).toEqual({ allianceName: 'Dawn' });
  });

  test('a code nobody created fails with a typed PollNotFound', async () => {
    const error = await run((client) =>
      client.polls.getPoll({ params: { code: 'zzzzzz' } }).pipe(Effect.flip),
    );
    expect(error).toBeInstanceOf(PollNotFound);
  });
});
