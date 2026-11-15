import { Option } from 'effect';
import { Command, given, message, model, story } from 'foldkit/story';
import type { Url } from 'foldkit/url';
import { describe, expect, test } from 'vitest';

import { CreatePoll, FetchPoll, Message, type Model, update } from './main';

const homeModel: Model = {
  page: { _tag: 'Home', allianceName: '', creation: { _tag: 'Editing' } },
};

const urlTo = (pathname: string): Url => ({
  protocol: 'https:',
  host: 'compromise.dawn.academy',
  port: Option.none(),
  pathname,
  search: Option.none(),
  hash: Option.none(),
});

describe('creating a poll', () => {
  test('typing an alliance name keeps it in the model', () => {
    story(
      update,
      given(homeModel),
      message(Message.UpdatedAllianceName({ value: 'Dawn' })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({ _tag: 'Home', allianceName: 'Dawn' });
      }),
    );
  });

  test('submitting a blank alliance name creates nothing', () => {
    story(
      update,
      given(homeModel),
      message(Message.UpdatedAllianceName({ value: '   ' })),
      message(Message.SubmittedCreatePoll()),
      Command.expectNone(),
    );
  });

  test('submitting an alliance name creates the poll and then shows its link', () => {
    story(
      update,
      given(homeModel),
      message(Message.UpdatedAllianceName({ value: 'Dawn' })),
      message(Message.SubmittedCreatePoll()),
      Command.expectHas(CreatePoll),
      model((current) => {
        expect(current.page).toMatchObject({ creation: { _tag: 'Creating' } });
      }),
      Command.resolve(CreatePoll, Message.SucceededCreatePoll({ code: 'abc234' })),
      model((current) => {
        expect(current.page).toMatchObject({ creation: { _tag: 'Created', code: 'abc234' } });
      }),
    );
  });

  test('a failed creation can be retried', () => {
    story(
      update,
      given(homeModel),
      message(Message.UpdatedAllianceName({ value: 'Dawn' })),
      message(Message.SubmittedCreatePoll()),
      Command.resolve(CreatePoll, Message.FailedCreatePoll()),
      model((current) => {
        expect(current.page).toMatchObject({ creation: { _tag: 'Failed' } });
      }),
      message(Message.SubmittedCreatePoll()),
      Command.expectHas(CreatePoll),
      Command.resolve(CreatePoll, Message.SucceededCreatePoll({ code: 'abc234' })),
    );
  });
});

describe('opening a poll link', () => {
  test('a poll URL loads the poll by its code', () => {
    story(
      update,
      given(homeModel),
      message(Message.ChangedUrl({ url: urlTo('/poll/abc234') })),
      Command.expectHas(FetchPoll),
      model((current) => {
        expect(current.page).toMatchObject({
          _tag: 'Poll',
          code: 'abc234',
          lookup: { _tag: 'Loading' },
        });
      }),
      Command.resolve(FetchPoll, Message.SucceededFetchPoll({ allianceName: 'Dawn' })),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'Found', allianceName: 'Dawn' } });
      }),
    );
  });

  test('a code nobody created ends up as no such poll', () => {
    story(
      update,
      given(homeModel),
      message(Message.ChangedUrl({ url: urlTo('/poll/zzzzzz') })),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'NoSuchPoll' })),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'NoSuchPoll' } });
      }),
    );
  });

  test('an unknown path is not found', () => {
    story(
      update,
      given(homeModel),
      message(Message.ChangedUrl({ url: urlTo('/nowhere') })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({ _tag: 'NotFound', path: '/nowhere' });
      }),
    );
  });
});
