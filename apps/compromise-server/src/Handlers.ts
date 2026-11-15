import {
  CompromiseApi,
  InvalidPollInput,
  InvalidTimeZone,
  NoSuchName,
  PollNotFound,
  type ResponseBody,
  type RosterEntry,
} from '@dawn.academy/compromise/Api';
import { normalise } from '@dawn.academy/compromise/Availability';
import { generateManagementKey, hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import { claimFreshPollCode } from '@dawn.academy/compromise/PollCode';
import { validatePollInput } from '@dawn.academy/compromise/PollInput';
import { isTimeZone } from '@dawn.academy/compromise/TimeZone';
import * as Clock from 'effect/Clock';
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

/** A response as a player sees it: the times it was stored at never leave the poll. */
export type StoredResponse = ResponseBody;

export type ResponseLookup =
  | { readonly _tag: 'NoSuchPoll' }
  | { readonly _tag: 'NoSuchName' }
  /** `response` is null while the name has not responded. */
  | { readonly _tag: 'Found'; readonly response: StoredResponse | null };

/** Where polls live. In production, one Durable Object per code. */
export interface PollStore {
  /** Resolves to false, storing nothing, when the code is already in use. */
  readonly create: (code: string, poll: NewPoll) => Effect.Effect<boolean>;
  /** Resolves to null when nobody created a poll under this code. */
  readonly get: (code: string) => Effect.Effect<StoredPoll | null>;
  readonly getResponse: (code: string, entryId: string) => Effect.Effect<ResponseLookup>;
  /**
   * Stores the response of one roster entry. The first one sets the first-submitted time; every
   * one sets the last-changed time, both to `now` (milliseconds since the epoch).
   */
  readonly putResponse: (
    code: string,
    entryId: string,
    response: StoredResponse,
    now: number,
  ) => Effect.Effect<'NoSuchPoll' | 'NoSuchName' | 'Saved'>;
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
      )
      .handle('getResponse', ({ params }) =>
        Effect.gen(function* () {
          const found = yield* store.getResponse(params.code, params.entryId);
          if (found._tag === 'NoSuchPoll') {
            return yield* Effect.fail(new PollNotFound({ code: params.code }));
          }
          if (found._tag === 'NoSuchName') {
            return yield* Effect.fail(new NoSuchName({ entryId: params.entryId }));
          }
          return { response: found.response };
        }),
      )
      .handle('submitResponse', ({ params, payload }) =>
        Effect.gen(function* () {
          if (!isTimeZone(payload.timeZone)) {
            return yield* Effect.fail(new InvalidTimeZone({ timeZone: payload.timeZone }));
          }
          const now = yield* Clock.currentTimeMillis;
          const result = yield* store.putResponse(
            params.code,
            params.entryId,
            { rows: normalise(payload.rows), timeZone: payload.timeZone },
            now,
          );
          if (result === 'NoSuchPoll') {
            return yield* Effect.fail(new PollNotFound({ code: params.code }));
          }
          if (result === 'NoSuchName') {
            return yield* Effect.fail(new NoSuchName({ entryId: params.entryId }));
          }
          return { saved: true } as const;
        }),
      ),
  );
