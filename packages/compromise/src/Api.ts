import * as HttpApi from 'effect/http-api/HttpApi';
import * as HttpApiEndpoint from 'effect/http-api/HttpApiEndpoint';
import * as HttpApiGroup from 'effect/http-api/HttpApiGroup';
import * as Schema from 'effect/Schema';

import { Rows } from './Availability.js';
import { PollCode } from './PollCode.js';
import { PollInputProblem } from './PollInput.js';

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
 * The payload only bounds the raw sizes. The rules themselves live in `validatePollInput`
 * and are enforced by the handler, so a refusal can name what is wrong.
 */
const CreatePollPayload = Schema.Struct({
  allianceName: Schema.String.check(Schema.isMaxLength(1_000)),
  roster: Schema.String.check(Schema.isMaxLength(20_000)),
  pin: Schema.String.check(Schema.isMaxLength(100)),
});

export const RosterEntry = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  /** Whether this name has a response. */
  responded: Schema.Boolean,
});
export type RosterEntry = typeof RosterEntry.Type;

const createPoll = HttpApiEndpoint.post('createPoll', '/polls', {
  payload: CreatePollPayload,
  success: Schema.Struct({ code: PollCode, managementKey: Schema.String }),
  error: InvalidPollInput,
});

const getPoll = HttpApiEndpoint.get('getPoll', '/polls/:code', {
  params: Schema.Struct({ code: Schema.String }),
  success: Schema.Struct({
    allianceName: Schema.String,
    roster: Schema.Array(RosterEntry),
    /** How many roster names have a response. */
    responseCount: Schema.Number,
  }),
  error: PollNotFound,
});

/**
 * What a player sends and gets back for one name: the rows as entered, on the player's local
 * clock, and the name of their time zone. The rows may overlap; the server stores them
 * normalised, as `normalise` in `Availability` makes them.
 */
export const ResponseBody = Schema.Struct({
  rows: Rows,
  timeZone: Schema.String.check(Schema.isMaxLength(100)),
});
export type ResponseBody = typeof ResponseBody.Type;

const entryParams = Schema.Struct({ code: Schema.String, entryId: Schema.String });

/** `response` is null while the name has not responded. First-submitted and last-changed times never reach a player. */
const getResponse = HttpApiEndpoint.get('getResponse', '/polls/:code/responses/:entryId', {
  params: entryParams,
  success: Schema.Struct({ response: Schema.NullOr(ResponseBody) }),
  error: [PollNotFound, NoSuchName],
});

/** Stores the response of one name, replacing a previous one. */
const submitResponse = HttpApiEndpoint.put('submitResponse', '/polls/:code/responses/:entryId', {
  params: entryParams,
  payload: ResponseBody,
  success: Schema.Struct({ saved: Schema.Literal(true) }),
  error: [PollNotFound, NoSuchName, InvalidTimeZone],
});

export const PollsGroup = HttpApiGroup.make('polls')
  .add(createPoll)
  .add(getPoll)
  .add(getResponse)
  .add(submitResponse);

/** Declared once: the Worker serves it and the web app derives its client from it. */
export class CompromiseApi extends HttpApi.make('CompromiseApi').add(PollsGroup).prefix('/api') {}
