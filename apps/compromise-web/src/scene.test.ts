import {
  all,
  expectAll,
  Command,
  expect,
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

import { CreatePoll, FetchPoll, Message, type Model, SavePin, update, view } from './main';

const origin = 'https://compromise.dawn.academy';

const homeModel: Model = {
  language: 'en',
  clock: 'h23',
  origin,
  page: {
    _tag: 'Home',
    allianceName: '',
    roster: '',
    pin: '',
    slotRules: [],
    creation: { _tag: 'Editing' },
  },
};

const pollModel = (search = ''): Model => ({
  language: 'en',
  clock: 'h23',
  origin,
  page: {
    _tag: 'Poll',
    code: 'abc234',
    lookup: {
      _tag: 'Found',
      allianceName: 'Dawn',
      roster: [
        { id: 'a', name: 'Ana', responded: false },
        { id: 'b', name: 'Bianca', responded: false },
        { id: 'c', name: 'Ünal', responded: false },
        { id: 'd', name: 'ünal', responded: false },
        { id: 'e', name: 'محمد', responded: false },
      ],
      responseCount: 0,
      closed: false,
      slotRules: [],
      search,
      pin: '1234',
      step: { _tag: 'Picking', saved: false },
      results: { _tag: 'Loading' },
    },
  },
});

describe('home', () => {
  test('asks for an alliance name, a roster and a PIN, in UTC', () => {
    scene(
      { update, view },
      given(homeModel),
      expect(role('heading', { name: 'Create a poll' })).toExist(),
      expect(text('Everything on this screen is in UTC.')).toExist(),
      expect(label('Alliance name')).toExist(),
      expect(label('Roster')).toExist(),
      expect(label('PIN')).toExist(),
      expect(role('button', { name: 'Create poll' })).toExist(),
    );
  });

  test('shows both links and the warning once the poll is created', () => {
    scene(
      { update, view },
      given({
        ...homeModel,
        page: {
          _tag: 'Home',
          allianceName: 'Dawn',
          roster: 'Ana',
          pin: '1234',
          creation: { _tag: 'Created', code: 'abc234', managementKey: 's3cret' },
        },
      }),
      expect(role('link', { name: `${origin}/poll/abc234` })).toExist(),
      expect(role('link', { name: `${origin}/poll/abc234/manage?key=s3cret` })).toExist(),
      expect(
        text('Save the management link now. If you lose it, the poll can no longer be managed.'),
      ).toExist(),
    );
  });

  test('typing and submitting creates the poll and shows its links', () => {
    scene(
      { update, view },
      given(homeModel),
      type(label('Alliance name'), 'Dawn'),
      type(label('Roster'), 'Ana\nBen'),
      type(label('PIN'), '1234'),
      submit(selector('form')),
      expect(text('Creating poll…')).toExist(),
      Command.resolve(
        CreatePoll,
        Message.SucceededCreatePoll({ code: 'abc234', managementKey: 's3cret' }),
      ),
      expect(role('link', { name: `${origin}/poll/abc234` })).toExist(),
    );
  });

  test('says to try again in a few minutes when this visitor has created too many polls', () => {
    scene(
      { update, view },
      given(homeModel),
      type(label('Alliance name'), 'Dawn'),
      type(label('Roster'), 'Ana\nBen'),
      type(label('PIN'), '1234'),
      submit(selector('form')),
      Command.resolve(CreatePoll, Message.RejectedCreatePollTooMany()),
      expect(text('Too many attempts, try again in a few minutes.')).toExist(),
    );
  });

  test('names the duplicate names, each in its own element, and creates nothing', () => {
    scene(
      { update, view },
      given(homeModel),
      type(label('Alliance name'), 'Dawn'),
      type(label('Roster'), 'Ana\nBen\nAna'),
      type(label('PIN'), '1234'),
      submit(selector('form')),
      expect(text('These names appear more than once. Every name must be unique:')).toExist(),
      expect(selector('bdi')).toHaveText('Ana'),
    );
  });
});

const askingModel = (notice: 'None' | 'Wrong' | 'Changed' | 'TooMany', pin = ''): Model => ({
  language: 'en',
  clock: 'h23',
  origin,
  page: { _tag: 'Poll', code: 'abc234', lookup: { _tag: 'AskingPin', pin, notice } },
});

describe('PIN prompt', () => {
  test('shows only the prompt: no alliance name and no roster', () => {
    scene(
      { update, view },
      given(askingModel('None')),
      expect(role('heading', { name: 'Enter the PIN' })).toExist(),
      expect(label('PIN')).toExist(),
      expect(role('button', { name: 'Open poll' })).toExist(),
      expectAll(all.selector('bdi')).toHaveCount(0),
      expectAll(all.selector('li')).toHaveCount(0),
      expect(text('Dawn')).not.toExist(),
      expect(text('Wrong PIN')).not.toExist(),
    );
  });

  test('says plainly when the PIN is wrong, and still shows nothing about the poll', () => {
    scene(
      { update, view },
      given(askingModel('Wrong', '9999')),
      expect(text('That PIN is not right. Check it and try again.')).toExist(),
      expectAll(all.selector('bdi')).toHaveCount(0),
      expect(label('PIN')).toHaveValue('9999'),
    );
  });

  test('says to try again in a few minutes after too many attempts, and still shows nothing about the poll', () => {
    scene(
      { update, view },
      given(askingModel('TooMany', '1234')),
      expect(text('Too many attempts, try again in a few minutes.')).toExist(),
      expect(text('That PIN is not right. Check it and try again.')).not.toExist(),
      expectAll(all.selector('bdi')).toHaveCount(0),
    );
  });

  test('says the PIN has changed when a remembered PIN stopped working', () => {
    scene(
      { update, view },
      given(askingModel('Changed')),
      expect(text('The PIN has changed. Enter the new PIN.')).toExist(),
    );
  });

  test('typing a PIN and submitting asks the server with it', () => {
    scene(
      { update, view },
      given(askingModel('None')),
      type(label('PIN'), '1234'),
      submit(selector('form')),
      expect(text('Loading…')).toExist(),
      Command.resolve(
        FetchPoll,
        Message.SucceededFetchPoll({
          slotRules: [],
          allianceName: 'Dawn',
          roster: [{ id: 'a', name: 'Ana', responded: false }],
          responseCount: 0,
          closed: false,
        }),
      ),
      Command.resolve(SavePin, Message.CompletedSavePin()),
      expect(role('heading', { name: 'Dawn' })).toExist(),
      expect(text('Ana')).toExist(),
    );
  });
});

describe('poll page', () => {
  test('shows the alliance name, the roster and how many have responded', () => {
    scene(
      { update, view },
      given(pollModel()),
      expect(role('heading', { name: 'Dawn' })).toExist(),
      expect(text('5 names on the roster')).toExist(),
      expect(text('0 responded')).toExist(),
      expect(text('Ana')).toExist(),
      expect(text('محمد')).toExist(),
    );
  });

  test('every name is its own isolated element', () => {
    scene({ update, view }, given(pollModel()), expectAll(all.selector('li bdi')).toHaveCount(5));
  });

  test('the search field takes its direction from what is typed', () => {
    scene(
      { update, view },
      given(pollModel()),
      expect(label('Search names')).toHaveAttr('dir', 'auto'),
    );
  });

  test('searching shows only the names containing exactly what was typed', () => {
    scene(
      { update, view },
      given(pollModel()),
      type(label('Search names'), 'an'),
      expect(text('Bianca')).toExist(),
      expect(text('Ana')).not.toExist(),
    );
  });

  test('matching does not fold case or convert between alphabets', () => {
    scene(
      { update, view },
      given(pollModel()),
      type(label('Search names'), 'ünal'),
      expectAll(all.selector('li bdi')).toHaveCount(1),
      expect(text('ünal')).toExist(),
    );
  });

  test('a name in another alphabet is found by that alphabet only', () => {
    scene(
      { update, view },
      given(pollModel()),
      type(label('Search names'), 'مح'),
      expectAll(all.selector('li bdi')).toHaveCount(1),
    );
  });

  test('says when nothing matches', () => {
    scene({ update, view }, given(pollModel('zzz')), expect(text('No names match.')).toExist());
  });

  test('says there is no such poll', () => {
    scene(
      { update, view },
      given({
        ...homeModel,
        page: { _tag: 'Poll', code: 'zzzzzz', lookup: { _tag: 'NoSuchPoll' } },
      }),
      expect(text('No such poll')).toExist(),
    );
  });
});
