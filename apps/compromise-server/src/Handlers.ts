import {
  CompromiseApi,
  InvalidPollInput,
  ManagementGate,
  managementKeyHeader,
  pinHeader,
  PlayerGate,
  InvalidTimeZone,
  NoSuchName,
  PollNotFound,
  type ResponseBody,
  type RosterEntry,
  WrongPin,
} from '@dawn.academy/compromise/Api';
import { normalise } from '@dawn.academy/compromise/Availability';
import { generateManagementKey, hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import { claimFreshPollCode } from '@dawn.academy/compromise/PollCode';
import { validatePollInput } from '@dawn.academy/compromise/PollInput';
import { computeResults, type ResultsResponse } from '@dawn.academy/compromise/Results';
import { isTimeZone } from '@dawn.academy/compromise/TimeZone';
import * as Clock from 'effect/Clock';
import * as Effect from 'effect/Effect';
import * as HttpApiBuilder from 'effect/http-api/HttpApiBuilder';
import * as HttpRouter from 'effect/http/HttpRouter';
import * as HttpServerRequest from 'effect/http/HttpServerRequest';
import * as Layer from 'effect/Layer';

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

/** What a request brought to prove it may open a poll. The management secret is only ever handled as its hash. */
export interface PresentedCredentials {
  readonly pin: string | undefined;
  readonly managementKeyHash: string | undefined;
}

/** The three answers to "may this request open that poll?". A missing poll is not a refusal. */
export type AccessDecision = 'granted' | 'refused' | 'missing';

/**
 * The one rule for opening a poll: its PIN, or its management secret. Nothing empty ever matches,
 * so a poll stored before PINs existed and a request that sent nothing cannot meet in the middle.
 */
export const decideAccess = (
  poll: { readonly pin: string; readonly managementKeyHash: string },
  presented: PresentedCredentials,
): 'granted' | 'refused' =>
  (presented.pin !== undefined && presented.pin !== '' && presented.pin === poll.pin) ||
  (presented.managementKeyHash !== undefined &&
    presented.managementKeyHash !== '' &&
    presented.managementKeyHash === poll.managementKeyHash)
    ? 'granted'
    : 'refused';

/** A response as a player sees it: the times it was stored at never leave the poll. */
export type StoredResponse = ResponseBody;

export type ResponseLookup =
  | { readonly _tag: 'NoSuchPoll' }
  | { readonly _tag: 'NoSuchName' }
  /** `response` is null while the name has not responded. */
  | { readonly _tag: 'Found'; readonly response: StoredResponse | null };

/** What the results of a poll are computed from. */
export interface ResultsSource {
  readonly allianceName: string;
  /** In roster order. */
  readonly roster: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly responses: ReadonlyArray<ResultsResponse>;
}

/** Where polls live. In production, one Durable Object per code. */
export interface PollStore {
  /** Resolves to false, storing nothing, when the code is already in use. */
  readonly create: (code: string, poll: NewPoll) => Effect.Effect<boolean>;
  /**
   * Whether the credentials open this poll. Resolves to 'missing' for a code nobody created, which
   * is not the same as 'refused': a code's existence is not secret, only the poll's contents are.
   * The check runs inside the poll's object, next to the PIN it compares against.
   */
  readonly checkAccess: (
    code: string,
    presented: PresentedCredentials,
  ) => Effect.Effect<AccessDecision>;
  /** Resolves to null when nobody created a poll under this code. Callers have passed the gate. */
  readonly get: (code: string) => Effect.Effect<StoredPoll | null>;
  readonly getResponse: (code: string, entryId: string) => Effect.Effect<ResponseLookup>;
  /**
   * Everything the results are computed from, in one read: the roster in order and every stored
   * response, without the times they were stored at. Resolves to null when nobody created a poll
   * under this code. Callers have passed the management gate.
   */
  readonly getResultsInput: (code: string) => Effect.Effect<ResultsSource | null>;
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

/**
 * The gate itself. It reads the credentials from the request headers and the poll code from the
 * route. It fails with `PollNotFound` for a code nobody created, before looking at any credential,
 * and with `WrongPin` unless the poll's object accepts them. A route without a `:code` is refused
 * too, so the gate fails closed. `acceptPin` says whether the PIN counts: the management key always
 * does.
 */
const gate =
  (store: PollStore, acceptPin: boolean) =>
  <A, E, R>(httpEffect: Effect.Effect<A, E, R>) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const { code } = yield* HttpRouter.params;
      if (code === undefined) return yield* Effect.fail(new WrongPin());

      const managementKey = request.headers[managementKeyHeader];
      const presented: PresentedCredentials = {
        pin: acceptPin ? request.headers[pinHeader] : undefined,
        managementKeyHash:
          managementKey === undefined
            ? undefined
            : yield* Effect.promise(() => hashManagementKey(managementKey)),
      };
      const decision = yield* store.checkAccess(code, presented);
      if (decision === 'missing') return yield* Effect.fail(new PollNotFound({ code }));
      if (decision === 'refused') return yield* Effect.fail(new WrongPin());
      return yield* httpEffect;
    });

/**
 * The gate of every endpoint in `PlayerGroup`: the poll's PIN or its management secret opens it.
 */
export const makePlayerGate = (store: PollStore) => Layer.succeed(PlayerGate, gate(store, true));

/**
 * The gate of every endpoint in `ManagementGroup`: only the poll's management secret opens it. The
 * PIN is ignored, even the right one.
 */
export const makeManagementGate = (store: PollStore) =>
  Layer.succeed(ManagementGate, gate(store, false));

/** Open to anyone. */
export const makePollHandlers = (store: PollStore) =>
  HttpApiBuilder.group(CompromiseApi, 'polls', (group) =>
    group.handle('createPoll', ({ payload }) =>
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
    ),
  );

/** Behind the PIN gate: see `PlayerGate`. A new player endpoint's handler goes here. */
export const makePlayerHandlers = (store: PollStore) =>
  HttpApiBuilder.group(CompromiseApi, 'player', (group) =>
    group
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

/**
 * Behind the management gate: see `ManagementGate`. A new management endpoint's handler goes here.
 */
export const makeManagementHandlers = (store: PollStore) =>
  HttpApiBuilder.group(CompromiseApi, 'management', (group) =>
    group.handle('getResults', ({ params }) =>
      Effect.gen(function* () {
        const found = yield* store.getResultsInput(params.code);
        if (found === null) return yield* Effect.fail(new PollNotFound({ code: params.code }));
        const now = yield* Clock.currentTimeMillis;
        return {
          allianceName: found.allianceName,
          // Slot rules are not stored yet: no slot is disabled.
          ...computeResults({ ...found, disabled: new Set(), now: new Date(now) }),
        };
      }),
    ),
  );

/**
 * The whole API: every group's handlers and the gates that guard the player and management
 * groups. The Worker serves exactly this and the gate tests drive exactly this. It still needs the
 * platform services.
 */
export const makeApiLayer = (store: PollStore) =>
  HttpApiBuilder.layer(CompromiseApi).pipe(
    Layer.provide(makePollHandlers(store)),
    Layer.provide(makePlayerHandlers(store)),
    Layer.provide(makeManagementHandlers(store)),
    Layer.provide(makePlayerGate(store)),
    Layer.provide(makeManagementGate(store)),
  );
