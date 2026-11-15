import * as HttpApi from 'effect/http-api/HttpApi';
import * as HttpApiEndpoint from 'effect/http-api/HttpApiEndpoint';
import * as HttpApiGroup from 'effect/http-api/HttpApiGroup';
import * as Schema from 'effect/Schema';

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

/**
 * The payload only bounds the raw sizes. The rules themselves live in `validatePollInput`
 * and are enforced by the handler, so a refusal can name what is wrong.
 */
const CreatePollPayload = Schema.Struct({
  allianceName: Schema.String.check(Schema.isMaxLength(1_000)),
  roster: Schema.String.check(Schema.isMaxLength(20_000)),
  pin: Schema.String.check(Schema.isMaxLength(100)),
});

export const RosterEntry = Schema.Struct({ id: Schema.String, name: Schema.String });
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

export const PollsGroup = HttpApiGroup.make('polls').add(createPoll).add(getPoll);

/** Declared once: the Worker serves it and the web app derives its client from it. */
export class CompromiseApi extends HttpApi.make('CompromiseApi').add(PollsGroup).prefix('/api') {}
