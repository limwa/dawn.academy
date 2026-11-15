import {
  CompromiseApi,
  InvalidPollInput,
  ManagementGate,
  managementKeyHeader,
  pinHeader,
  PlayerGate,
  PollClosed,
  PollStillOpen,
  InvalidTimeZone,
  type ManagedResponse,
  type ManagedSlotRule,
  NoSuchName,
  PollNotFound,
  type ResponseBody,
  type RosterEntry,
  WrongPin,
} from '@dawn.academy/compromise/Api';
import { normalise } from '@dawn.academy/compromise/Availability';
import { generateManagementKey, hashManagementKey } from '@dawn.academy/compromise/ManagementKey';
import { claimFreshPollCode } from '@dawn.academy/compromise/PollCode';
import {
  type PollInputProblem,
  validatePollInput,
  validateSettings,
} from '@dawn.academy/compromise/PollInput';
import { computeResults, forPlayers, type ResultsResponse } from '@dawn.academy/compromise/Results';
import {
  answeredBefore,
  type SlotRule,
  type SlotRuleInput,
  stampRules,
  validateSlotRules,
  withoutTime,
} from '@dawn.academy/compromise/SlotRules';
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
  /** Each stamped with the time it was added. */
  readonly slotRules: ReadonlyArray<SlotRule>;
}

export interface StoredPoll {
  readonly allianceName: string;
  readonly roster: ReadonlyArray<RosterEntry>;
  readonly responseCount: number;
  readonly closed: boolean;
  readonly slotRules: ReadonlyArray<SlotRule>;
}

/** A poll as the poll creator reads it: what a player reads, and the PIN. */
export interface StoredManagedPoll extends StoredPoll {
  readonly pin: string;
  /** When each response was last changed, in milliseconds since the epoch. These never leave the server as they are. */
  readonly lastChangedTimes: ReadonlyArray<number>;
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

export type ManagedResponseLookup =
  | { readonly _tag: 'NoSuchPoll' }
  | { readonly _tag: 'NoSuchName' }
  /** `response` is null while the name has not responded. */
  | { readonly _tag: 'Found'; readonly response: ManagedResponse | null };

/** The outcome of adding a name to the roster or renaming one. */
export type RosterChange =
  | { readonly _tag: 'NoSuchPoll' }
  | { readonly _tag: 'NoSuchName' }
  | { readonly _tag: 'Invalid'; readonly problems: ReadonlyArray<PollInputProblem> }
  | { readonly _tag: 'Saved'; readonly entry: RosterEntry };

/** What the results of a poll are computed from. */
export interface ResultsSource {
  readonly allianceName: string;
  /** In roster order. */
  readonly roster: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly responses: ReadonlyArray<ResultsResponse>;
  readonly slotRules: ReadonlyArray<SlotRule>;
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
   * The same as `getResultsInput`, for players: only while the poll is closed. An open poll
   * answers 'Open' without reading any response. The check and the read are one step inside the
   * object. Callers have passed the PIN gate.
   */
  readonly getClosedResultsInput: (code: string) => Effect.Effect<ResultsSource | 'Open' | null>;
  /**
   * Stores the response of one roster entry. The first one sets the first-submitted time; every
   * one sets the last-changed time, both to `now` (milliseconds since the epoch). A closed poll
   * stores nothing and answers 'Closed'; the check and the write are one step inside the object.
   */
  readonly putResponse: (
    code: string,
    entryId: string,
    response: StoredResponse,
    now: number,
  ) => Effect.Effect<'NoSuchPoll' | 'NoSuchName' | 'Closed' | 'Saved'>;

  // Management. Every method below is called only from behind `ManagementGate`.

  /** The poll as the poll creator reads it. Null when nobody created a poll under this code. */
  readonly getManaged: (code: string) => Effect.Effect<StoredManagedPoll | null>;
  readonly updateSettings: (
    code: string,
    settings: { readonly allianceName: string; readonly pin: string },
  ) => Effect.Effect<'NoSuchPoll' | 'Saved'>;
  readonly setClosed: (code: string, closed: boolean) => Effect.Effect<'NoSuchPoll' | 'Saved'>;
  /**
   * Replaces the rules. A rule identical to a stored one keeps the time it was added; the rest are
   * stamped `now`. Reading the stored rules and writing the new ones is one step inside the
   * object. Resolves to the rules as stored, with when each response was last changed.
   */
  readonly updateSlotRules: (
    code: string,
    rules: ReadonlyArray<SlotRuleInput>,
    now: number,
  ) => Effect.Effect<
    | 'NoSuchPoll'
    | {
        readonly rules: ReadonlyArray<SlotRule>;
        readonly lastChangedTimes: ReadonlyArray<number>;
      }
  >;
  /** The roster rules are checked inside the object, against the roster as it is at that moment. */
  readonly addName: (code: string, name: string) => Effect.Effect<RosterChange>;
  /** The name keeps its identifier, and so its response. */
  readonly renameName: (code: string, entryId: string, name: string) => Effect.Effect<RosterChange>;
  /** Deletes the name's response with it. */
  readonly removeName: (
    code: string,
    entryId: string,
  ) => Effect.Effect<'NoSuchPoll' | 'NoSuchName' | 'Removed'>;
  readonly getManagedResponse: (
    code: string,
    entryId: string,
  ) => Effect.Effect<ManagedResponseLookup>;
  readonly deleteResponse: (
    code: string,
    entryId: string,
  ) => Effect.Effect<'NoSuchPoll' | 'NoSuchName' | 'Deleted'>;
  /** Deletes everything the object stores. Afterwards the code behaves as if nobody had created it. */
  readonly remove: (code: string) => Effect.Effect<'NoSuchPoll' | 'Deleted'>;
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
        const { allianceName, names, pin, slotRules } = result.value;
        const now = yield* Clock.currentTimeMillis;
        const stamped = stampRules([], slotRules, now);

        // One secret for the poll, however many codes are tried.
        const managementKey = yield* Effect.promise(generateManagementKey);
        const managementKeyHash = yield* Effect.promise(() => hashManagementKey(managementKey));

        const code = yield* claimFreshPollCode((candidate) =>
          store.create(candidate, {
            allianceName,
            pin,
            managementKeyHash,
            names,
            slotRules: stamped,
          }),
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
        store.get(params.code).pipe(
          Effect.flatMap((found) =>
            found === null
              ? Effect.fail(new PollNotFound({ code: params.code }))
              : // A player reads the rules, not when they were added, and nothing the store holds beyond that.
                Effect.succeed({
                  allianceName: found.allianceName,
                  roster: found.roster,
                  responseCount: found.responseCount,
                  closed: found.closed,
                  slotRules: found.slotRules.map(withoutTime),
                }),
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
      .handle('getPlayerResults', ({ params }) =>
        Effect.gen(function* () {
          const found = yield* store.getClosedResultsInput(params.code);
          if (found === null) return yield* Effect.fail(new PollNotFound({ code: params.code }));
          if (found === 'Open') return yield* Effect.fail(new PollStillOpen({ code: params.code }));
          const now = yield* Clock.currentTimeMillis;
          return { allianceName: found.allianceName, ...forPlayers(resultsOf(found, now)) };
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
          if (result === 'Closed') return yield* Effect.fail(new PollClosed({ code: params.code }));
          return { saved: true } as const;
        }),
      ),
  );

/** The rules with how many players responded before each existed. */
const managedRules = (
  rules: ReadonlyArray<SlotRule>,
  lastChangedTimes: ReadonlyArray<number>,
): ReadonlyArray<ManagedSlotRule> =>
  rules.map((rule) => ({ rule, answeredBefore: answeredBefore(rule.addedAt, lastChangedTimes) }));

/**
 * The results of a poll as of `now` (milliseconds since the epoch). The poll creator's results and
 * the players' come from here, so that a rule that changes what is selected, such as a disabled
 * slot, changes both and the two never disagree.
 */
const resultsOf = (source: ResultsSource, now: number) =>
  computeResults({
    roster: source.roster,
    responses: source.responses,
    rules: source.slotRules,
    now: new Date(now),
  });

const notFound = (code: string) => Effect.fail(new PollNotFound({ code }));
const noSuchName = (entryId: string) => Effect.fail(new NoSuchName({ entryId }));

/**
 * Behind the management gate: see `ManagementGate`. A new management endpoint's handler goes here.
 * Every handler fails with `PollNotFound` when its poll turns out to be missing, so a poll deleted
 * between the gate and the handler is reported as it is.
 */
export const makeManagementHandlers = (store: PollStore) => {
  /** Turns a roster change into its entry, or into the typed failure it stands for. */
  const settled = (
    code: string,
    entryId: string | undefined,
    change: RosterChange,
  ): Effect.Effect<
    { readonly entry: RosterEntry },
    PollNotFound | NoSuchName | InvalidPollInput
  > => {
    switch (change._tag) {
      case 'NoSuchPoll':
        return notFound(code);
      case 'NoSuchName':
        return noSuchName(entryId ?? '');
      case 'Invalid':
        return Effect.fail(new InvalidPollInput({ problems: change.problems }));
      case 'Saved':
        return Effect.succeed({ entry: change.entry });
    }
  };

  return HttpApiBuilder.group(CompromiseApi, 'management', (group) =>
    group
      .handle('getManagedPoll', ({ params }) =>
        store.getManaged(params.code).pipe(
          Effect.flatMap((found) => {
            if (found === null) return notFound(params.code);
            const { lastChangedTimes, slotRules, ...rest } = found;
            return Effect.succeed({
              ...rest,
              slotRules: managedRules(slotRules, lastChangedTimes),
            });
          }),
        ),
      )
      .handle('updateSettings', ({ params, payload }) =>
        Effect.gen(function* () {
          const result = validateSettings(payload);
          if (result._tag === 'Invalid') {
            return yield* Effect.fail(new InvalidPollInput({ problems: result.problems }));
          }
          const saved = yield* store.updateSettings(params.code, result.value);
          if (saved === 'NoSuchPoll') return yield* notFound(params.code);
          return result.value;
        }),
      )
      .handle('setClosed', ({ params, payload }) =>
        Effect.gen(function* () {
          const saved = yield* store.setClosed(params.code, payload.closed);
          if (saved === 'NoSuchPoll') return yield* notFound(params.code);
          return { closed: payload.closed };
        }),
      )
      .handle('updateSlotRules', ({ params, payload }) =>
        Effect.gen(function* () {
          const checked = validateSlotRules(payload.slotRules);
          if (checked._tag === 'Invalid') {
            return yield* Effect.fail(new InvalidPollInput({ problems: checked.problems }));
          }
          const now = yield* Clock.currentTimeMillis;
          const saved = yield* store.updateSlotRules(params.code, payload.slotRules, now);
          if (saved === 'NoSuchPoll') return yield* notFound(params.code);
          return { slotRules: managedRules(saved.rules, saved.lastChangedTimes) };
        }),
      )
      .handle('addName', ({ params, payload }) =>
        store.addName(params.code, payload.name).pipe(
          Effect.flatMap((change) => settled(params.code, undefined, change)),
          // Adding names no entry, so the store never answers NoSuchName.
          Effect.catchTag('NoSuchName', Effect.die),
        ),
      )
      .handle('renameName', ({ params, payload }) =>
        store
          .renameName(params.code, params.entryId, payload.name)
          .pipe(Effect.flatMap((change) => settled(params.code, params.entryId, change))),
      )
      .handle('removeName', ({ params }) =>
        Effect.gen(function* () {
          const result = yield* store.removeName(params.code, params.entryId);
          if (result === 'NoSuchPoll') return yield* notFound(params.code);
          if (result === 'NoSuchName') return yield* noSuchName(params.entryId);
          return { removed: true } as const;
        }),
      )
      .handle('getManagedResponse', ({ params }) =>
        Effect.gen(function* () {
          const found = yield* store.getManagedResponse(params.code, params.entryId);
          if (found._tag === 'NoSuchPoll') return yield* notFound(params.code);
          if (found._tag === 'NoSuchName') return yield* noSuchName(params.entryId);
          return { response: found.response };
        }),
      )
      .handle('deleteResponse', ({ params }) =>
        Effect.gen(function* () {
          const result = yield* store.deleteResponse(params.code, params.entryId);
          if (result === 'NoSuchPoll') return yield* notFound(params.code);
          if (result === 'NoSuchName') return yield* noSuchName(params.entryId);
          return { deleted: true } as const;
        }),
      )
      .handle('deletePoll', ({ params }) =>
        Effect.gen(function* () {
          const result = yield* store.remove(params.code);
          if (result === 'NoSuchPoll') return yield* notFound(params.code);
          return { deleted: true } as const;
        }),
      )
      .handle('getResults', ({ params }) =>
        Effect.gen(function* () {
          const found = yield* store.getResultsInput(params.code);
          if (found === null) return yield* notFound(params.code);
          const now = yield* Clock.currentTimeMillis;
          return { allianceName: found.allianceName, ...resultsOf(found, now) };
        }),
      ),
  );
};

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
