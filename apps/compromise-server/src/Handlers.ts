import {
  CompromiseApi,
  InvalidPollInput,
  PollNotFound,
  type RosterEntry,
} from '@dawn.academy/compromise/Api';
import { generateManagementKey, hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import { claimFreshPollCode } from '@dawn.academy/compromise/PollCode';
import { validatePollInput } from '@dawn.academy/compromise/PollInput';
import * as Effect from 'effect/Effect';
import * as HttpApiBuilder from 'effect/http-api/HttpApiBuilder';

/** A poll as it is first stored. */
export interface NewPoll {
  readonly allianceName: string;
  /** Stored as typed: the management page shows it. */
  readonly pin: string;
  /** Only the hash of the management secret is ever stored. */
  readonly managementKeyHash: string;
  readonly names: ReadonlyArray<string>;
}

export interface StoredPoll {
  readonly allianceName: string;
  readonly roster: ReadonlyArray<RosterEntry>;
  readonly responseCount: number;
}

/** Where polls live. In production, one Durable Object per code. */
export interface PollStore {
  /** Resolves to false, storing nothing, when the code is already in use. */
  readonly create: (code: string, poll: NewPoll) => Effect.Effect<boolean>;
  /** Resolves to null when nobody created a poll under this code. */
  readonly get: (code: string) => Effect.Effect<StoredPoll | null>;
}

export const makePollHandlers = (store: PollStore) =>
  HttpApiBuilder.group(CompromiseApi, 'polls', (group) =>
    group
      .handle('createPoll', ({ payload }) =>
        Effect.gen(function* () {
          const result = validatePollInput(payload);
          if (result._tag === 'Invalid') {
            return yield* Effect.fail(new InvalidPollInput({ problems: result.problems }));
          }
          const { allianceName, names, pin } = result.value;

          // One secret for the poll, however many codes are tried.
          const managementKey = yield* Effect.promise(generateManagementKey);
          const managementKeyHash = yield* Effect.promise(() => hashManagementKey(managementKey));

          const code = yield* claimFreshPollCode((candidate) =>
            store.create(candidate, { allianceName, pin, managementKeyHash, names }),
          );
          return { code, managementKey };
        }).pipe(Effect.catchTag('NoFreePollCode', Effect.die)),
      )
      .handle('getPoll', ({ params }) =>
        store
          .get(params.code)
          .pipe(
            Effect.flatMap((found) =>
              found === null
                ? Effect.fail(new PollNotFound({ code: params.code }))
                : Effect.succeed(found),
            ),
          ),
      ),
  );
