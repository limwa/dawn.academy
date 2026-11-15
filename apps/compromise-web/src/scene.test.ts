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

import { CreatePoll, Message, type Model, update, view } from './main';

const origin = 'https://compromise.dawn.academy';

const homeModel: Model = {
  language: 'en',
  origin,
  page: { _tag: 'Home', allianceName: '', roster: '', pin: '', creation: { _tag: 'Editing' } },
};

const pollModel = (search = ''): Model => ({
  language: 'en',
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
      search,
      step: { _tag: 'Picking', saved: false },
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
