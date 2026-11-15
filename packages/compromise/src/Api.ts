import * as HttpApi from 'effect/http-api/HttpApi';
import * as HttpApiEndpoint from 'effect/http-api/HttpApiEndpoint';
import * as HttpApiGroup from 'effect/http-api/HttpApiGroup';
import * as HttpApiMiddleware from 'effect/http-api/HttpApiMiddleware';
import * as Schema from 'effect/Schema';

import { Rows } from './Availability.js';
import { PollCode } from './PollCode.js';
import { PollInputProblem } from './PollInput.js';
import { PlayerResults, Results } from './Results.js';
import { SlotRule, SlotRuleInput } from './SlotRules.js';

/** A poll input broke the rules in `PollInput`. The server checks them again, whatever the browser did. */
export class InvalidPollInput extends Schema.TaggedError<InvalidPollInput>()(
  'InvalidPollInput',
  { problems: Schema.Array(PollInputProblem) },
  { httpApiStatus: 400 },
) {}

/** No poll exists under this code. */
export class PollNotFound extends Schema.TaggedError<PollNotFound>()(
  'PollNotFound',
  { code: Schema.String },
  { httpApiStatus: 404 },
) {}

/** No roster name has this identifier in this poll. */
export class NoSuchName extends Schema.TaggedError<NoSuchName>()(
  'NoSuchName',
  { entryId: Schema.String },
  { httpApiStatus: 404 },
) {}

/** The time zone of a response is not one the platform knows. */
export class InvalidTimeZone extends Schema.TaggedError<InvalidTimeZone>()(
  'InvalidTimeZone',
  { timeZone: Schema.String },
  { httpApiStatus: 400 },
) {}

/**
 * The rows, once normalised, are more than a response may hold. Normalising can split a row that
 * another one cuts into, so rows that fit as sent may not fit as stored.
 */
export class TooManyRows extends Schema.TaggedError<TooManyRows>()(
  'TooManyRows',
  { max: Schema.Number },
  { httpApiStatus: 400 },
) {}

/**
 * The payload only bounds the raw sizes. The rules themselves live in `validatePollInput`
 * and are enforced by the handler, so a refusal can name what is wrong.
 */
/**
 * Slot rules as the poll creator sends them, without the time they were added: the server stamps
 * that. The payload only bounds the size; `validateSlotRules` holds the rules.
 */
const SlotRulesPayload = Schema.Array(SlotRuleInput).check(Schema.isMaxLength(100));

const CreatePollPayload = Schema.Struct({
  allianceName: Schema.String.check(Schema.isMaxLength(1_000)),
  roster: Schema.String.check(Schema.isMaxLength(20_000)),
  pin: Schema.String.check(Schema.isMaxLength(100)),
  /** Slot rules can be added at creation or later. Left out, there are none. */
  slotRules: Schema.optional(SlotRulesPayload),
});

export const RosterEntry = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  /** Whether this name has a response. */
  responded: Schema.Boolean,
});
export type RosterEntry = typeof RosterEntry.Type;

/** The request header a player's browser sends the poll's PIN in, with every player request. */
export const pinHeader = 'x-poll-pin';

/** The request header the poll creator's browser sends the management secret in. It stands in for the PIN. */
export const managementKeyHeader = 'x-management-key';

/**
 * The PIN is missing or wrong, or the management key is wrong. The cases look the same on purpose:
 * a refusal must reveal nothing about the poll. That a poll exists is not secret, though: a code
 * nobody created gets `PollNotFound` instead, whatever the request brought.
 */
export class WrongPin extends Schema.TaggedError<WrongPin>()(
  'WrongPin',
  {},
  { httpApiStatus: 401 },
) {}

/**
 * Too many attempts: a visitor tried too many wrong PINs or created too many polls in a minute, or
 * the poll received too many wrong PINs and refuses every PIN, the right one included, for a few
 * minutes. The player is told to try again in a few minutes and nothing more: a refusal reveals
 * nothing about the poll. The management link is never refused this way.
 */
export class TooManyAttempts extends Schema.TaggedError<TooManyAttempts>()(
  'TooManyAttempts',
  {},
  { httpApiStatus: 429 },
) {}

/**
 * The PIN gate. It runs before an endpoint's own code and lets a request through only with the
 * poll's PIN (`pinHeader`) or its management secret (`managementKeyHeader`), for the poll named by
 * the `:code` in the endpoint's path. The server keeps no sessions: every request proves itself.
 *
 * The gate is attached to the whole `PlayerGroup`, not to endpoints one by one. See `PlayerGroup`.
 */
export class PlayerGate extends HttpApiMiddleware.Service<PlayerGate>()('compromise/PlayerGate', {
  error: [PollNotFound, WrongPin, TooManyAttempts],
}) {}

/**
 * The management gate. It runs before an endpoint's own code and lets a request through only with
 * the poll's management secret (`managementKeyHeader`), for the poll named by the `:code` in the
 * endpoint's path. Unlike `PlayerGate` it ignores the PIN: the PIN is shared with the whole
 * alliance, so it must never open what only the poll creator may do. A code nobody created gets
 * `PollNotFound`, and a missing or wrong key gets `WrongPin`, as in `PlayerGate`.
 *
 * The gate is attached to the whole `ManagementGroup`. See `ManagementGroup`.
 */
export class ManagementGate extends HttpApiMiddleware.Service<ManagementGate>()(
  'compromise/ManagementGate',
  { error: [PollNotFound, WrongPin] },
) {}

/** The poll is closed: it takes no new responses and no corrections. The poll creator can reopen it. */
export class PollClosed extends Schema.TaggedError<PollClosed>()(
  'PollClosed',
  { code: Schema.String },
  { httpApiStatus: 409 },
) {}

/** Players asked for results while the poll is open. They get nothing from it: no results, no one's availability. */
export class PollStillOpen extends Schema.TaggedError<PollStillOpen>()(
  'PollStillOpen',
  { code: Schema.String },
  { httpApiStatus: 409 },
) {}

const createPoll = HttpApiEndpoint.post('createPoll', '/polls', {
  payload: CreatePollPayload,
  success: Schema.Struct({ code: PollCode, managementKey: Schema.String }),
  error: [InvalidPollInput, TooManyAttempts],
});

const getPoll = HttpApiEndpoint.get('getPoll', '/polls/:code', {
  params: Schema.Struct({ code: Schema.String }),
  success: Schema.Struct({
    allianceName: Schema.String,
    roster: Schema.Array(RosterEntry),
    /** How many roster names have a response. */
    responseCount: Schema.Number,
    /** Whether the poll is closed to responses. */
    closed: Schema.Boolean,
    /** The slot rules, for the input screen. The times they were added are not part of it. */
    slotRules: Schema.Array(SlotRuleInput),
  }),
  error: PollNotFound,
});

/**
 * What a player sends and gets back for one name: the rows as entered, on the player's local
 * clock, and the name of their time zone. The rows may overlap; the server stores them
 * normalised, as `normalise` in `Availability` makes them. At most `MAX_ROWS` are sent, and at most
 * `MAX_ROWS` are stored once normalised.
 */
export const ResponseBody = Schema.Struct({
  rows: Rows,
  timeZone: Schema.String.check(Schema.isMaxLength(100)),
});
export type ResponseBody = typeof ResponseBody.Type;

const entryParams = Schema.Struct({ code: Schema.String, entryId: Schema.String });

/**
 * `response` is null while the name has not responded. First-submitted and last-changed times never
 * reach a player. A response is read to be corrected, so a closed poll answers `PollClosed` and
 * gives no one's availability away.
 */
const getResponse = HttpApiEndpoint.get('getResponse', '/polls/:code/responses/:entryId', {
  params: entryParams,
  success: Schema.Struct({ response: Schema.NullOr(ResponseBody) }),
  error: [PollNotFound, NoSuchName, PollClosed],
});

/** Stores the response of one name, replacing a previous one. */
const submitResponse = HttpApiEndpoint.put('submitResponse', '/polls/:code/responses/:entryId', {
  params: entryParams,
  payload: ResponseBody,
  success: Schema.Struct({ saved: Schema.Literal(true) }),
  error: [PollNotFound, NoSuchName, InvalidTimeZone, TooManyRows, PollClosed],
});
/** The results screen of the poll creator: the alliance's name and `Results`, every name included. */
export const ManagementResults = Schema.Struct({
  allianceName: Schema.String,
  ...Results.fields,
});
export type ManagementResults = typeof ManagementResults.Type;

/**
 * The poll's results for the poll creator, computed on the server for today's date on every
 * request and never stored: the whole screen, with every name, as `Results` describes it.
 */
const getResults = HttpApiEndpoint.get('getResults', '/polls/:code/manage/results', {
  params: Schema.Struct({ code: Schema.String }),
  success: ManagementResults,
  error: PollNotFound,
});

/** The results screen of a player: the alliance's name and `PlayerResults`, with counts for the four groups and no names in them. */
export const PlayerResultsBody = Schema.Struct({
  allianceName: Schema.String,
  ...PlayerResults.fields,
});
export type PlayerResultsBody = typeof PlayerResultsBody.Type;

/**
 * The poll's results for a player, computed on the server for today's date on every request. They
 * exist only once the poll is closed: while it is open the answer is `PollStillOpen` and the
 * responses are not even read. The success type has no names of players who responded, only
 * counts, so that no later change can send them by accident. Names are left out by the server, not
 * hidden by the page.
 */
const getPlayerResults = HttpApiEndpoint.get('getPlayerResults', '/polls/:code/results', {
  params: Schema.Struct({ code: Schema.String }),
  success: PlayerResultsBody,
  error: [PollNotFound, PollStillOpen],
});

/** Open to anyone: creating a poll needs no PIN, because there is nothing to protect yet. */
export const PollsGroup = HttpApiGroup.make('polls').add(createPoll);

/**
 * Everything a player can do. THIS IS THE SEAM FOR THE PIN GATE: add a player endpoint to this
 * group, before `.middleware(PlayerGate)`, with `:code` in its path, and it is gated with nothing
 * else to do.
 *
 * `.middleware` only covers the endpoints added before it, so it must stay the last call. The test
 * in `apps/compromise-server/src/Gate.test.ts` reads the whole contract. It fails for any endpoint
 * the gate does not cover unless that endpoint is named as open on purpose, and for any gated
 * endpoint that lets a request through without the PIN.
 */
export const PlayerGroup = HttpApiGroup.make('player')
  .add(getPoll)
  .add(getResponse)
  .add(submitResponse)
  .add(getPlayerResults)
  .middleware(PlayerGate);

/**
 * A slot rule as the poll creator reads it: with the time it was added, and how many players
 * responded before that. Only a note is a warning, but the count is there for every rule.
 */
export const ManagedSlotRule = Schema.Struct({ rule: SlotRule, answeredBefore: Schema.Number });
export type ManagedSlotRule = typeof ManagedSlotRule.Type;

/** What the poll creator reads about the poll: the player's view plus the PIN. */
const getManagedPoll = HttpApiEndpoint.get('getManagedPoll', '/polls/:code/manage', {
  params: Schema.Struct({ code: Schema.String }),
  success: Schema.Struct({
    allianceName: Schema.String,
    /** The current PIN, readable here so the poll creator can share it again. */
    pin: Schema.String,
    closed: Schema.Boolean,
    roster: Schema.Array(RosterEntry),
    responseCount: Schema.Number,
    /**
     * When the poll deletes itself, in milliseconds since the epoch: 180 days after its last
     * activity. Opening this very page is activity, so this is 180 days from now.
     */
    deletesAt: Schema.Number,
    slotRules: Schema.Array(ManagedSlotRule),
  }),
  error: PollNotFound,
});

const updateSettings = HttpApiEndpoint.put('updateSettings', '/polls/:code/manage/settings', {
  params: Schema.Struct({ code: Schema.String }),
  payload: Schema.Struct({
    allianceName: Schema.String.check(Schema.isMaxLength(1_000)),
    pin: Schema.String.check(Schema.isMaxLength(100)),
  }),
  success: Schema.Struct({ allianceName: Schema.String, pin: Schema.String }),
  error: [PollNotFound, InvalidPollInput],
});

/**
 * Replaces the whole list of slot rules. A rule left as it was keeps the time it was added; a new
 * or changed one gets the time of this request. The list is checked by `validateSlotRules`, and
 * nothing changes when it is refused.
 */
const updateSlotRules = HttpApiEndpoint.put('updateSlotRules', '/polls/:code/manage/slot-rules', {
  params: Schema.Struct({ code: Schema.String }),
  payload: Schema.Struct({ slotRules: SlotRulesPayload }),
  success: Schema.Struct({ slotRules: Schema.Array(ManagedSlotRule) }),
  error: [PollNotFound, InvalidPollInput],
});

/** Closing and reopening is by hand. The poll creator keeps every ability either way. */
const setClosed = HttpApiEndpoint.put('setClosed', '/polls/:code/manage/closed', {
  params: Schema.Struct({ code: Schema.String }),
  payload: Schema.Struct({ closed: Schema.Boolean }),
  success: Schema.Struct({ closed: Schema.Boolean }),
  error: PollNotFound,
});

const NamePayload = Schema.Struct({ name: Schema.String.check(Schema.isMaxLength(1_000)) });

const addName = HttpApiEndpoint.post('addName', '/polls/:code/manage/roster', {
  params: Schema.Struct({ code: Schema.String }),
  payload: NamePayload,
  success: Schema.Struct({ entry: RosterEntry }),
  error: [PollNotFound, InvalidPollInput],
});

/** The name keeps its identifier, and so its response. */
const renameName = HttpApiEndpoint.put('renameName', '/polls/:code/manage/roster/:entryId', {
  params: entryParams,
  payload: NamePayload,
  success: Schema.Struct({ entry: RosterEntry }),
  error: [PollNotFound, NoSuchName, InvalidPollInput],
});

/** Removes the name and deletes its response. Asking for confirmation is the caller's job. */
const removeName = HttpApiEndpoint.delete('removeName', '/polls/:code/manage/roster/:entryId', {
  params: entryParams,
  success: Schema.Struct({ removed: Schema.Literal(true) }),
  error: [PollNotFound, NoSuchName],
});

/** A response as the poll creator reads it: with the times it was first submitted and last changed, in milliseconds since the epoch. */
export const ManagedResponse = Schema.Struct({
  ...ResponseBody.fields,
  firstSubmittedAt: Schema.Number,
  lastChangedAt: Schema.Number,
});
export type ManagedResponse = typeof ManagedResponse.Type;

const getManagedResponse = HttpApiEndpoint.get(
  'getManagedResponse',
  '/polls/:code/manage/responses/:entryId',
  {
    params: entryParams,
    success: Schema.Struct({ response: Schema.NullOr(ManagedResponse) }),
    error: [PollNotFound, NoSuchName],
  },
);

const deleteResponse = HttpApiEndpoint.delete(
  'deleteResponse',
  '/polls/:code/manage/responses/:entryId',
  {
    params: entryParams,
    success: Schema.Struct({ deleted: Schema.Literal(true) }),
    error: [PollNotFound, NoSuchName],
  },
);

/** Removes everything the poll holds, for good. Both links then report no such poll. */
const deletePoll = HttpApiEndpoint.delete('deletePoll', '/polls/:code/manage', {
  params: Schema.Struct({ code: Schema.String }),
  success: Schema.Struct({ deleted: Schema.Literal(true) }),
  error: PollNotFound,
});

/**
 * Everything the poll creator can do. THIS IS THE SEAM FOR THE MANAGEMENT KEY: add a management
 * endpoint to this group, before `.middleware(ManagementGate)`, with a path of
 * `/polls/:code/manage/...`, and it is gated with nothing else to do. The PIN does not open it.
 *
 * `.middleware` only covers the endpoints added before it, so it must stay the last call.
 * `apps/compromise-server/src/Gate.test.ts` reads the whole contract and fails for any endpoint in
 * this group that lets a request through without the key.
 */
export const ManagementGroup = HttpApiGroup.make('management')
  .add(getManagedPoll)
  .add(updateSettings)
  .add(setClosed)
  .add(updateSlotRules)
  .add(addName)
  .add(renameName)
  .add(removeName)
  .add(getManagedResponse)
  .add(deleteResponse)
  .add(deletePoll)
  .add(getResults)
  .middleware(ManagementGate);

/** Declared once: the Worker serves it and the web app derives its client from it. */
export class CompromiseApi extends HttpApi.make('CompromiseApi')
  .add(PollsGroup)
  .add(PlayerGroup)
  .add(ManagementGroup)
  .prefix('/api') {}
