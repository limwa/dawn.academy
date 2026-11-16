import { Option } from 'effect';
import { Command, given, message, model, story } from 'foldkit/story';
import { describe, expect, test } from 'vitest';

import { blankForm, changedFrom, displayTime, formFromStored } from './Form';
import {
  FetchPlayerResults,
  FetchPoll,
  LoadResponse,
  Message,
  type Model,
  ReadDevice,
  SubmitResponse,
  update,
} from './main';

const NOW = Date.UTC(2026, 10, 15, 12, 0);
const roster = [
  { id: 'a', name: 'Ana', responded: false },
  { id: 'b', name: 'Ben', responded: true },
] as const;

const pollModel = (step: object = { _tag: 'Picking', saved: false }, search = ''): Model => ({
  language: 'en',
  origin: 'https://compromise.dawn.academy',
  page: {
    _tag: 'Poll',
    code: 'abc234',
    lookup: {
      _tag: 'Found',
      allianceName: 'Dawn',
      roster,
      responseCount: 1,
      closed: false,
      slotRules: [],
      search,
      pin: '1234',
      step,
      results: { _tag: 'Loading' },
    } as never,
  },
});

const respondingModel = (form = blankForm('Europe/Lisbon', NOW)): Model =>
  pollModel({ _tag: 'Responding', entry: roster[0], form });

const stepOf = (current: Model) => {
  if (current.page._tag !== 'Poll' || current.page.lookup._tag !== 'Found') {
    throw new Error('not on a found poll');
  }
  return current.page.lookup.step;
};

const formOf = (current: Model) => {
  const step = stepOf(current);
  if (step._tag !== 'Responding') throw new Error('no form');
  return step.form;
};

const evening = [{ from: '18:00', to: '20:30', availability: 'always' }] as const;

describe('picking a name', () => {
  test('a name without a response opens an empty form in the device zone, asking the server nothing', () => {
    story(
      update,
      given(pollModel()),
      message(Message.ClickedName({ id: 'a' })),
      Command.expectExact(ReadDevice),
      model((current) => expect(stepOf(current)._tag).toBe('OpeningBlankForm')),
      Command.resolve(
        ReadDevice,
        Message.CompletedReadDevice({ entryId: 'a', deviceTimeZone: 'Europe/Lisbon', now: NOW }),
      ),
      model((current) => {
        expect(stepOf(current)._tag).toBe('Responding');
        expect(formOf(current)).toMatchObject({
          rows: [],
          timeZone: 'Europe/Lisbon',
          maybeStoredTimeZone: Option.none(),
          confirmed: false,
        });
      }),
    );
  });

  test('a name with a response warns first without fetching it, and editing loads the stored rows', () => {
    story(
      update,
      given(pollModel()),
      message(Message.ClickedName({ id: 'b' })),
      Command.expectNone(),
      model((current) => expect(stepOf(current)._tag).toBe('Warning')),
      message(Message.ClickedEditExistingResponse()),
      Command.expectExact(LoadResponse),
      model((current) => expect(stepOf(current)._tag).toBe('LoadingResponse')),
      Command.resolve(
        LoadResponse,
        Message.SucceededLoadResponse({
          entryId: 'b',
          maybeResponse: Option.some({ rows: evening, timeZone: 'Europe/Lisbon' }),
          deviceTimeZone: 'Europe/Lisbon',
          now: NOW,
        }),
      ),
      model((current) => {
        expect(stepOf(current)._tag).toBe('Responding');
        expect(formOf(current).rows).toEqual(evening);
      }),
    );
  });

  test('a response deleted before it was loaded opens an empty form', () => {
    story(
      update,
      given(pollModel()),
      message(Message.ClickedName({ id: 'b' })),
      message(Message.ClickedEditExistingResponse()),
      Command.resolve(
        LoadResponse,
        Message.SucceededLoadResponse({
          entryId: 'b',
          maybeResponse: Option.none(),
          deviceTimeZone: 'UTC',
          now: NOW,
        }),
      ),
      model((current) => expect(formOf(current)).toMatchObject({ rows: [], timeZone: 'UTC' })),
    );
  });

  test('the warning lets the player pick another name instead', () => {
    story(
      update,
      given(pollModel()),
      message(Message.ClickedName({ id: 'b' })),
      message(Message.ClickedPickAnotherName()),
      Command.expectNone(),
      model((current) => expect(stepOf(current)._tag).toBe('Picking')),
    );
  });

  test('a response that cannot be loaded can be left again', () => {
    story(
      update,
      given(pollModel()),
      message(Message.ClickedName({ id: 'b' })),
      message(Message.ClickedEditExistingResponse()),
      Command.resolve(LoadResponse, Message.FailedLoadResponse({ entryId: 'b' })),
      model((current) => expect(stepOf(current)._tag).toBe('LoadFailed')),
      message(Message.ClickedPickAnotherName()),
      model((current) => expect(stepOf(current)._tag).toBe('Picking')),
    );
  });

  test('an answer that arrives after the player left the name is ignored', () => {
    story(
      update,
      given(pollModel()),
      message(
        Message.SucceededLoadResponse({
          entryId: 'a',
          maybeResponse: Option.none(),
          deviceTimeZone: 'UTC',
          now: NOW,
        }),
      ),
      message(Message.CompletedReadDevice({ entryId: 'a', deviceTimeZone: 'UTC', now: NOW })),
      Command.expectNone(),
      model((current) => expect(stepOf(current)._tag).toBe('Picking')),
    );
  });

  test('an answer for another name than the one being loaded is ignored', () => {
    story(
      update,
      given(pollModel({ _tag: 'LoadingResponse', entry: roster[1] })),
      message(
        Message.SucceededLoadResponse({
          entryId: 'a',
          maybeResponse: Option.none(),
          deviceTimeZone: 'UTC',
          now: NOW,
        }),
      ),
      model((current) => expect(stepOf(current)._tag).toBe('LoadingResponse')),
    );
  });

  test('the device read for another name than the one being opened is ignored', () => {
    story(
      update,
      given(pollModel({ _tag: 'OpeningBlankForm', entry: roster[0] })),
      message(Message.CompletedReadDevice({ entryId: 'b', deviceTimeZone: 'UTC', now: NOW })),
      model((current) => expect(stepOf(current)._tag).toBe('OpeningBlankForm')),
    );
  });
});

describe('the rows', () => {
  test('adding a row offers two hours of Always from 18:00', () => {
    story(
      update,
      given(respondingModel()),
      message(Message.ClickedAddRow()),
      Command.expectNone(),
      model((current) =>
        expect(formOf(current).rows).toEqual([
          { from: '18:00', to: '20:00', availability: 'always' },
        ]),
      ),
    );
  });

  test('a To time at or before From runs past midnight', () => {
    story(
      update,
      given(respondingModel()),
      message(Message.ClickedAddRow()),
      message(Message.ChangedRowTo({ index: 0, value: '02:00' })),
      model((current) =>
        expect(formOf(current).rows).toEqual([
          { from: '18:00', to: '02:00', availability: 'always' },
        ]),
      ),
    );
  });

  test('times are kept to 5 minutes', () => {
    story(
      update,
      given(respondingModel()),
      message(Message.ClickedAddRow()),
      message(Message.ChangedRowTo({ index: 0, value: '21:03' })),
      model((current) => expect(formOf(current).rows[0]?.to).toBe('21:05')),
    );
  });

  test('a cleared time input changes nothing', () => {
    story(
      update,
      given(respondingModel()),
      message(Message.ClickedAddRow()),
      message(Message.ChangedRowTo({ index: 0, value: '' })),
      model((current) => expect(formOf(current).rows[0]?.to).toBe('20:00')),
    );
  });

  test('a row can change availability and be removed', () => {
    story(
      update,
      given(
        respondingModel(
          formFromStored({ rows: evening, timeZone: 'Europe/Lisbon' }, 'Europe/Lisbon', NOW),
        ),
      ),
      message(Message.ChangedRowAvailability({ index: 0, availability: 'usually' })),
      model((current) => expect(formOf(current).rows[0]?.availability).toBe('usually')),
      message(Message.ClickedRemoveRow({ index: 0 })),
      model((current) => expect(formOf(current).rows).toEqual([])),
    );
  });

  test('a new row goes after the others, even when it starts earlier', () => {
    story(
      update,
      given(
        respondingModel({
          ...blankForm('UTC', NOW),
          rows: [
            { from: '10:00', to: '12:00', availability: 'always' },
            { from: '16:00', to: '00:00', availability: 'always' },
          ],
        }),
      ),
      message(Message.ClickedAddRow()),
      model((current) =>
        expect(formOf(current).rows).toEqual([
          { from: '10:00', to: '12:00', availability: 'always' },
          { from: '16:00', to: '00:00', availability: 'always' },
          { from: '04:00', to: '06:00', availability: 'always' },
        ]),
      ),
    );
  });

  test('stretching a row over a later one keeps the later one', () => {
    const later = { from: '18:00', to: '19:00', availability: 'usually' } as const;
    story(
      update,
      given(
        respondingModel({
          ...blankForm('UTC', NOW),
          rows: [{ from: '13:00', to: '14:00', availability: 'always' }, later],
        }),
      ),
      message(Message.ChangedRowTo({ index: 0, value: '22:00' })),
      model((current) =>
        expect(formOf(current).rows).toEqual([
          { from: '13:00', to: '22:00', availability: 'always' },
          later,
        ]),
      ),
      message(Message.ChangedRowTo({ index: 0, value: '14:00' })),
      model((current) =>
        expect(formOf(current).rows).toEqual([
          { from: '13:00', to: '14:00', availability: 'always' },
          later,
        ]),
      ),
    );
  });

  test('a response is limited to 24 rows', () => {
    const rows = Array.from({ length: 24 }, (_, i) => ({
      from: `${String(i).padStart(2, '0')}:00`,
      to: `${String(i).padStart(2, '0')}:30`,
      availability: 'always' as const,
    }));
    story(
      update,
      given(respondingModel({ ...blankForm('UTC', NOW), rows })),
      message(Message.ClickedAddRow()),
      model((current) => expect(formOf(current).rows).toHaveLength(24)),
    );
  });
});

describe('the UTC toggle', () => {
  const lisbonInSummer = Date.UTC(2026, 6, 1, 12, 0); // UTC+1

  test('changes what times are shown and nothing that is stored or ordered', () => {
    const form = formFromStored(
      {
        rows: [
          { from: '01:00', to: '03:00', availability: 'usually' },
          { from: '18:00', to: '20:00', availability: 'always' },
        ],
        timeZone: 'Europe/Lisbon',
      },
      'Europe/Lisbon',
      lisbonInSummer,
    );
    story(
      update,
      given(respondingModel(form)),
      message(Message.ClickedToggleUtc()),
      model((current) => {
        expect(formOf(current).rows).toEqual(form.rows);
        expect(displayTime(formOf(current), '18:00')).toBe('17:00');
        expect(displayTime(formOf(current), '01:00')).toBe('00:00');
      }),
      message(Message.ClickedToggleUtc()),
      model((current) => expect(displayTime(formOf(current), '18:00')).toBe('18:00')),
    );
  });

  test('a time typed while it is on is read as UTC and stored on the local clock', () => {
    story(
      update,
      given(
        respondingModel({
          ...formFromStored(
            { rows: evening, timeZone: 'Europe/Lisbon' },
            'Europe/Lisbon',
            lisbonInSummer,
          ),
          showUtc: true,
        }),
      ),
      message(Message.ChangedRowTo({ index: 0, value: '21:00' })),
      model((current) =>
        expect(formOf(current).rows[0]).toEqual({
          from: '18:00',
          to: '22:00',
          availability: 'always',
        }),
      ),
    );
  });
});

describe('the time zone', () => {
  const stored = { rows: evening, timeZone: 'America/New_York' };

  test('a device in another zone keeps the rows, says the zone changed and saves nothing yet', () => {
    const form = formFromStored(stored, 'Europe/Lisbon', NOW);
    expect(form.rows).toEqual(evening);
    expect(changedFrom(form)).toEqual(Option.some('America/New_York'));
    expect(form.maybeStoredTimeZone).toEqual(Option.some('America/New_York'));
  });

  test('the same zone says nothing', () => {
    expect(changedFrom(formFromStored(stored, 'America/New_York', NOW))).toEqual(Option.none());
  });

  test('changing the zone by hand keeps the rows and takes back the confirmation', () => {
    story(
      update,
      given(
        respondingModel({ ...blankForm('Europe/Lisbon', NOW), rows: evening, confirmed: true }),
      ),
      message(Message.ChangedTimeZone({ value: 'Asia/Tokyo' })),
      model((current) => {
        expect(formOf(current)).toMatchObject({
          timeZone: 'Asia/Tokyo',
          rows: evening,
          confirmed: false,
        });
      }),
    );
  });

  test('a zone the platform does not know is not taken', () => {
    story(
      update,
      given(respondingModel()),
      message(Message.ChangedTimeZone({ value: 'Mars/Olympus' })),
      model((current) => expect(formOf(current).timeZone).toBe('Europe/Lisbon')),
    );
  });
});

describe('submitting', () => {
  const ready = () => respondingModel({ ...blankForm('Europe/Lisbon', NOW), rows: evening });

  test('is refused until the player confirms their time zone', () => {
    story(
      update,
      given(ready()),
      message(Message.SubmittedResponse()),
      Command.expectNone(),
      model((current) => expect(formOf(current).submission._tag).toBe('Unconfirmed')),
    );
  });

  test('sends the rows and the zone once confirmed, then returns to the names and refreshes them', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedConfirmTimeZone()),
      message(Message.SubmittedResponse()),
      Command.expectHas(SubmitResponse),
      model((current) => expect(formOf(current).submission._tag).toBe('Submitting')),
      Command.resolve(SubmitResponse, Message.SucceededSubmitResponse()),
      Command.expectHas(FetchPoll),
      model((current) => expect(stepOf(current)).toEqual({ _tag: 'Picking', saved: true })),
      Command.resolve(
        FetchPoll,
        Message.SucceededFetchPoll({
          slotRules: [],
          allianceName: 'Dawn',
          roster: [
            { id: 'a', name: 'Ana', responded: true },
            { id: 'b', name: 'Ben', responded: true },
          ],
          responseCount: 2,
          closed: false,
        }),
      ),
      model((current) => {
        if (current.page._tag !== 'Poll' || current.page.lookup._tag !== 'Found') throw new Error();
        expect(current.page.lookup.responseCount).toBe(2);
        expect(current.page.lookup.roster.map((entry) => entry.responded)).toEqual([true, true]);
      }),
    );
  });

  test('a failed save keeps the form so it can be tried again', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedConfirmTimeZone()),
      message(Message.SubmittedResponse()),
      Command.resolve(SubmitResponse, Message.FailedSubmitResponse()),
      model((current) => {
        expect(formOf(current).submission._tag).toBe('Failed');
        expect(formOf(current).rows).toEqual(evening);
      }),
    );
  });
});

describe('refreshing the roster', () => {
  test('a refresh that fails after a save keeps the names and the saved notice', () => {
    story(
      update,
      given(
        respondingModel({ ...blankForm('Europe/Lisbon', NOW), rows: evening, confirmed: true }),
      ),
      message(Message.SubmittedResponse()),
      Command.resolve(SubmitResponse, Message.SucceededSubmitResponse()),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'Unavailable' })),
      model((current) => {
        if (current.page._tag !== 'Poll' || current.page.lookup._tag !== 'Found') {
          throw new Error('the found poll was lost');
        }
        expect(current.page.lookup.step).toEqual({ _tag: 'Picking', saved: true });
      }),
    );
  });

  test('keeps what the player typed in the search field', () => {
    story(
      update,
      given(pollModel({ _tag: 'Picking', saved: false }, 'An')),
      message(
        Message.SucceededFetchPoll({
          slotRules: [],
          allianceName: 'Dawn',
          roster,
          responseCount: 1,
          closed: false,
        }),
      ),
      model((current) => {
        if (current.page._tag !== 'Poll' || current.page.lookup._tag !== 'Found') throw new Error();
        expect(current.page.lookup.search).toBe('An');
      }),
    );
  });

  test('a poll closed while the player filled the form leaves the form and shows it as closed', () => {
    story(
      update,
      given(respondingModel({ ...blankForm('Europe/Lisbon', NOW), rows: evening })),
      message(Message.ClickedConfirmTimeZone()),
      message(Message.SubmittedResponse()),
      Command.resolve(SubmitResponse, Message.RejectedSubmitResponseClosed()),
      Command.expectExact(FetchPlayerResults),
      Command.resolve(
        FetchPlayerResults,
        Message.FailedFetchPlayerResults({ reason: 'Unavailable' }),
      ),
      model((current) => {
        if (current.page._tag !== 'Poll' || current.page.lookup._tag !== 'Found') throw new Error();
        expect(current.page.lookup.closed).toBe(true);
        expect(current.page.lookup.step._tag).toBe('Picking');
      }),
    );
  });
});
