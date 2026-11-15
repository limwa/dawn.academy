import {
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

const homeModel: Model = {
  page: { _tag: 'Home', allianceName: '', creation: { _tag: 'Editing' } },
};

describe('home', () => {
  test('asks for an alliance name and offers to create the poll', () => {
    scene(
      { update, view },
      given(homeModel),
      expect(role('heading', { name: 'Create a poll' })).toExist(),
      expect(label('Alliance name')).toExist(),
      expect(role('button', { name: 'Create poll' })).toExist(),
    );
  });

  test('shows the poll link once the poll is created', () => {
    scene(
      { update, view },
      given({
        page: { _tag: 'Home', allianceName: 'Dawn', creation: { _tag: 'Created', code: 'abc234' } },
      }),
      expect(text('/poll/abc234')).toExist(),
      expect(role('link', { name: '/poll/abc234' })).toExist(),
    );
  });

  test('typing and submitting creates the poll and shows its link', () => {
    scene(
      { update, view },
      given(homeModel),
      type(label('Alliance name'), 'Dawn'),
      submit(selector('form')),
      expect(text('Creating poll…')).toExist(),
      Command.resolve(CreatePoll, Message.SucceededCreatePoll({ code: 'abc234' })),
      expect(role('link', { name: '/poll/abc234' })).toExist(),
    );
  });
});

describe('poll page', () => {
  test('shows the alliance name', () => {
    scene(
      { update, view },
      given({
        page: { _tag: 'Poll', code: 'abc234', lookup: { _tag: 'Found', allianceName: 'Dawn' } },
      }),
      expect(role('heading', { name: 'Dawn' })).toExist(),
    );
  });

  test('says there is no such poll', () => {
    scene(
      { update, view },
      given({
        page: { _tag: 'Poll', code: 'zzzzzz', lookup: { _tag: 'NoSuchPoll' } },
      }),
      expect(text('No such poll')).toExist(),
    );
  });
});
