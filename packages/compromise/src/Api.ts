import * as Schema from 'effect/Schema';
import * as HttpApi from 'effect/http-api/HttpApi';
import * as HttpApiEndpoint from 'effect/http-api/HttpApiEndpoint';
import * as HttpApiGroup from 'effect/http-api/HttpApiGroup';

import { PollCode } from './PollCode.js';

export const AllianceName = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(60));

/** No poll exists under this code. */
export class PollNotFound extends Schema.TaggedError<PollNotFound>()(
  'PollNotFound',
  { code: Schema.String },
  { httpApiStatus: 404 },
) {}

const createPoll = HttpApiEndpoint.post('createPoll', '/polls', {
  payload: Schema.Struct({ allianceName: AllianceName }),
  success: Schema.Struct({ code: PollCode }),
});

const getPoll = HttpApiEndpoint.get('getPoll', '/polls/:code', {
  params: Schema.Struct({ code: Schema.String }),
  success: Schema.Struct({ allianceName: Schema.String }),
  error: PollNotFound,
});

export const PollsGroup = HttpApiGroup.make('polls').add(createPoll).add(getPoll);

/** Declared once: the Worker serves it and the web app derives its client from it. */
export class CompromiseApi extends HttpApi.make('CompromiseApi').add(PollsGroup).prefix('/api') {}
