import {
  CompromiseApi,
  InvalidPollInput,
  managementKeyHeader,
  pinHeader,
  PlayerGate,
  PollNotFound,
  type RosterEntry,
  WrongPin,
} from '@dawn.academy/compromise/Api';
import { generateManagementKey, hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import { claimFreshPollCode } from '@dawn.academy/compromise/PollCode';
import { validatePollInput } from '@dawn.academy/compromise/PollInput';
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

/**
 * The one rule for opening a poll: its PIN, or its management secret. Nothing empty ever matches,
 * so a poll stored before PINs existed and a request that sent nothing cannot meet in the middle.
 */
export const decideAccess = (
  poll: { readonly pin: string; readonly managementKeyHash: string },
  presented: PresentedCredentials,
): boolean =>
  (presented.pin !== undefined && presented.pin !== '' && presented.pin === poll.pin) ||
  (presented.managementKeyHash !== undefined &&
    presented.managementKeyHash !== '' &&
    presented.managementKeyHash === poll.managementKeyHash);

/** Where polls live. In production, one Durable Object per code. */
export interface PollStore {
  /** Resolves to false, storing nothing, when the code is already in use. */
  readonly create: (code: string, poll: NewPoll) => Effect.Effect<boolean>;
  /**
   * Whether the credentials open this poll. Resolves to false for a code nobody created, exactly as
   * for a wrong PIN. The check runs inside the poll's object, next to the PIN it compares against.
   */
  readonly checkAccess: (code: string, presented: PresentedCredentials) => Effect.Effect<boolean>;
  /** Resolves to null when nobody created a poll under this code. Callers have passed the gate. */
  readonly get: (code: string) => Effect.Effect<StoredPoll | null>;
}

/**
 * The gate itself, for every endpoint in `PlayerGroup`. It reads the PIN or the management secret
 * from the request headers and the poll code from the route, and refuses with `WrongPin` unless the
 * poll's object accepts them. A route without a `:code` is refused too, so the gate fails closed.
 */
export const makePlayerGate = (store: PollStore) =>
  Layer.succeed(PlayerGate, (httpEffect) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const { code } = yield* HttpRouter.params;
      if (code === undefined) return yield* Effect.fail(new WrongPin());

      const managementKey = request.headers[managementKeyHeader];
      const presented: PresentedCredentials = {
        pin: request.headers[pinHeader],
        managementKeyHash:
          managementKey === undefined
            ? undefined
            : yield* Effect.promise(() => hashManagementKey(managementKey)),
      };
      const granted = yield* store.checkAccess(code, presented);
      if (!granted) return yield* Effect.fail(new WrongPin());
      return yield* httpEffect;
    }),
  );

/** Open to anyone. */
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
      ),
  );

/** Behind the PIN gate: see `PlayerGate`. A new player endpoint's handler goes here. */
export const makePlayerHandlers = (store: PollStore) =>
  HttpApiBuilder.group(CompromiseApi, 'player', (group) =>
    group.handle('getPoll', ({ params }) =>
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

/**
 * The whole API: every group's handlers and the gate that guards the player group. The Worker
 * serves exactly this and the gate tests drive exactly this. It still needs the platform services.
 */
export const makeApiLayer = (store: PollStore) =>
  HttpApiBuilder.layer(CompromiseApi).pipe(
    Layer.provide(makePollHandlers(store)),
    Layer.provide(makePlayerHandlers(store)),
    Layer.provide(makePlayerGate(store)),
  );
