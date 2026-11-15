import { Option } from 'effect';
import {
  all,
  Command,
  click,
  expect,
  expectAll,
  given,
  label,
  role,
  scene,
  selector,
  submit,
  text,
  type,
} from 'foldkit/scene';
import { describe, test } from 'vitest';

import { type Model, update, view } from './main';
import { FetchManagedPoll, Message as ManageMessage, RemoveName, SaveSettings } from './Manage';

const origin = 'https://compromise.dawn.academy';

const response = {
  rows: [
    { from: '18:00', to: '20:30', level: 'always' as const },
    { from: '21:00', to: '22:00', level: 'usually' as const },
  ],
  timeZone: 'Europe/Lisbon',
  firstSubmittedAt: Date.UTC(2026, 10, 15, 4, 38),
  lastChangedAt: Date.UTC(2026, 10, 16, 9, 5),
};

/** The poll deletes itself on this day, which the management page names in UTC. */
const deletesAt = Date.UTC(2027, 4, 12, 23, 30);

const roster = [
  { id: 'a', name: 'Ana', responded: true },
  { id: 'b', name: 'Ben', responded: false },
] as const;

const manageModel = (ready: Record<string, unknown> = {}, load: object = {}): Model => ({
  language: 'en',
  origin,
  page: {
    _tag: 'Manage',
    code: 'abc234',
    key: 's3cret',
    results: { _tag: 'Loading' },
    manage: {
      code: 'abc234',
      key: 's3cret',
      load: {
        _tag: 'Ready',
        ready: {
          allianceName: 'Dawn',
          pin: '1234',
          closed: false,
          roster,
          responseCount: 1,
          deletesAt,
          settings: { allianceName: 'Dawn', pin: '1234', status: { _tag: 'Idle' } },
          newName: { value: '', status: { _tag: 'Idle' } },
          renaming: Option.none(),
          confirmingRemoval: Option.none(),
          response: Option.none(),
          confirmingPollDeletion: false,
          actionFailed: false,
          ...ready,
        },
        ...load,
      },
    },
  },
});

describe('the management page', () => {
  test('says on which date the poll deletes itself, and what moves it', () => {
    scene(
      { update, view },
      given(manageModel()),
      expect(
        text(
          'This poll deletes itself on May 12, 2027 (UTC) if nobody submits or changes a response, or opens this page, before then. Closing the poll does not change this.',
        ),
      ).toExist(),
    );
  });

  test('shows the sections: opening, responses, roster, settings with the current PIN, links', () => {
    scene(
      { update, view },
      given(manageModel()),
      expect(role('heading', { name: 'Manage poll' })).toExist(),
      expect(role('heading', { name: 'Taking responses' })).toExist(),
      expect(role('heading', { name: 'Responses' })).toExist(),
      expect(role('heading', { name: 'Roster' })).toExist(),
      expect(role('heading', { name: 'Settings' })).toExist(),
      expect(role('heading', { name: 'Links' })).toExist(),
      expect(role('heading', { name: 'Delete the poll' })).toExist(),
      expect(label('PIN')).toHaveValue('1234'),
      expect(label('Alliance name')).toHaveValue('Dawn'),
    );
  });

  test('shows both links again, and the warning about losing the management link', () => {
    scene(
      { update, view },
      given(manageModel()),
      expect(role('link', { name: `${origin}/poll/abc234` })).toExist(),
      expect(role('link', { name: `${origin}/poll/abc234/manage?key=s3cret` })).toExist(),
      expect(text(/If you lose it, the poll can no longer be managed/)).toExist(),
    );
  });

  test('a management link the server does not accept says so and shows nothing else', () => {
    scene(
      { update, view },
      given(manageModel({}, { _tag: 'Failed', reason: 'WrongKey' })),
      expect(text(/management link is not valid/)).toExist(),
      expectAll(all.selector('section')).toHaveCount(0),
    );
  });

  test('every name sits in an element of its own', () => {
    scene({ update, view }, given(manageModel()), expectAll(all.selector('bdi')).toHaveCount(3));
  });
});

describe('closing', () => {
  test('an open poll offers to close, a closed poll says so and offers to reopen', () => {
    scene(
      { update, view },
      given(manageModel()),
      expect(text('The poll is open.')).toExist(),
      expect(role('button', { name: 'Close the poll' })).toExist(),
    );
    scene(
      { update, view },
      given(manageModel({ closed: true })),
      expect(text('The poll is closed.')).toExist(),
      expect(role('button', { name: 'Reopen the poll' })).toExist(),
    );
  });
});

describe('settings', () => {
  test('typing the new name and PIN and saving sends them', () => {
    scene(
      { update, view },
      given(manageModel()),
      type(label('Alliance name'), 'Dusk'),
      type(label('PIN'), '987654'),
      submit(selector('#settings-form')),
      Command.resolve(SaveSettings, ManageMessage.SucceededSaveSettings()),
      Command.resolve(
        FetchManagedPoll,
        ManageMessage.LoadedPoll({
          allianceName: 'Dusk',
          pin: '987654',
          closed: false,
          roster,
          responseCount: 1,
          deletesAt,
        }),
      ),
      expect(text('Saved.')).toExist(),
    );
  });
});

describe('roster', () => {
  test('removing a name with a response asks for confirmation and says the response goes with it', () => {
    scene(
      { update, view },
      given(manageModel()),
      click(role('button', { name: 'Remove' })),
      expect(text(/Removing the name deletes its response for good/)).toExist(),
      click(role('button', { name: 'Remove the name and its response' })),
      Command.resolve(RemoveName, ManageMessage.FailedAction()),
      expect(text('That did not go through. Try again.')).toExist(),
    );
  });
});

describe('reading a response', () => {
  test('shows the rows, the time zone and both times, and asks before deleting', () => {
    scene(
      { update, view },
      given(
        manageModel({
          response: Option.some({
            _tag: 'Shown',
            entry: roster[0],
            response: Option.some(response),
            confirmingDelete: false,
          }),
        }),
      ),
      expect(text('18:00 – 20:30 · Always')).toExist(),
      expect(text('21:00 – 22:00 · Usually')).toExist(),
      expect(text('Europe/Lisbon')).toExist(),
      expect(text('2026-11-15 04:38 UTC')).toExist(),
      expect(text('2026-11-16 09:05 UTC')).toExist(),
      click(role('button', { name: 'Delete this response' })),
      expect(text(/Delete this response for good/)).toExist(),
    );
  });
});

describe('deleting the poll', () => {
  test('asks first, with a warning that both links stop working', () => {
    scene(
      { update, view },
      given(manageModel()),
      click(role('button', { name: 'Delete the poll' })),
      expect(text(/Both links will report no such poll/)).toExist(),
      expect(role('button', { name: 'Delete the poll for good' })).toExist(),
    );
  });

  test('once deleted the page says so', () => {
    scene(
      { update, view },
      given({
        ...manageModel(),
        page: {
          ...(manageModel().page as object),
          manage: { code: 'abc234', key: 's3cret', load: { _tag: 'Deleted' } },
        },
      } as Model),
      expect(text(/The poll was deleted/)).toExist(),
    );
  });
});

describe('players after closing', () => {
  test('a closed poll tells the player and offers no names', () => {
    scene(
      { update, view },
      given({
        language: 'en',
        origin,
        page: {
          _tag: 'Poll',
          code: 'abc234',
          lookup: {
            _tag: 'Found',
            allianceName: 'Dawn',
            roster,
            responseCount: 1,
            closed: true,
            search: '',
            pin: '1234',
            step: { _tag: 'Picking', saved: false },
            results: { _tag: 'Loading' },
          },
        },
      }),
      expect(text(/This poll is closed/)).toExist(),
      expectAll(all.selector('li')).toHaveCount(0),
    );
  });
});
