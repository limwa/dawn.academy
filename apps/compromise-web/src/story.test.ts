import { Option } from 'effect';
import { Command, given, message, model, story } from 'foldkit/story';
import type { Url } from 'foldkit/url';
import { describe, expect, test } from 'vitest';

import { CreatePoll, FetchPoll, Message, type Model, update } from './main';

const homeModel: Model = {
  language: 'en',
  origin: 'https://compromise.dawn.academy',
  page: {
    _tag: 'Home',
    allianceName: '',
    roster: '',
    pin: '',
    creation: { _tag: 'Editing' },
  },
};

const urlTo = (pathname: string, search: Option.Option<string> = Option.none()): Url => ({
  protocol: 'https:',
  host: 'compromise.dawn.academy',
  port: Option.none(),
  pathname,
  search,
  hash: Option.none(),
});

const fillIn = [
  message(Message.UpdatedAllianceName({ value: 'Dawn' })),
  message(Message.UpdatedRoster({ value: 'Ana\nBen' })),
  message(Message.UpdatedPin({ value: '1234' })),
] as const;

describe('creating a poll', () => {
  test('typing keeps the alliance name, roster and PIN in the model', () => {
    story(
      update,
      given(homeModel),
      ...fillIn,
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          _tag: 'Home',
          allianceName: 'Dawn',
          roster: 'Ana\nBen',
          pin: '1234',
        });
      }),
    );
  });

  test('a poll that breaks the rules is rejected in the browser, naming the duplicates', () => {
    story(
      update,
      given(homeModel),
      message(Message.UpdatedAllianceName({ value: 'Dawn' })),
      message(Message.UpdatedRoster({ value: 'Ana\nAna' })),
      message(Message.UpdatedPin({ value: '12' })),
      message(Message.SubmittedCreatePoll()),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          creation: {
            _tag: 'Rejected',
            problems: [
              { _tag: 'DuplicateNames', names: ['Ana'] },
              { _tag: 'InvalidPin', min: 4, max: 8 },
            ],
          },
        });
      }),
    );
  });

  test('a valid poll is sent as typed and then shows both links', () => {
    story(
      update,
      given(homeModel),
      ...fillIn,
      message(Message.SubmittedCreatePoll()),
      Command.expectHas(CreatePoll),
      model((current) => {
        expect(current.page).toMatchObject({ creation: { _tag: 'Creating' } });
      }),
      Command.resolve(
        CreatePoll,
        Message.SucceededCreatePoll({ code: 'abc234', managementKey: 'secret' }),
      ),
      model((current) => {
        expect(current.page).toMatchObject({
          creation: { _tag: 'Created', code: 'abc234', managementKey: 'secret' },
        });
      }),
    );
  });

  test('the server can refuse what the browser accepted', () => {
    story(
      update,
      given(homeModel),
      ...fillIn,
      message(Message.SubmittedCreatePoll()),
      Command.resolve(
        CreatePoll,
        Message.RejectedCreatePoll({ problems: [{ _tag: 'EmptyRoster' }] }),
      ),
      model((current) => {
        expect(current.page).toMatchObject({
          creation: { _tag: 'Rejected', problems: [{ _tag: 'EmptyRoster' }] },
        });
      }),
    );
  });

  test('a failed creation can be retried', () => {
    story(
      update,
      given(homeModel),
      ...fillIn,
      message(Message.SubmittedCreatePoll()),
      Command.resolve(CreatePoll, Message.FailedCreatePoll()),
      model((current) => {
        expect(current.page).toMatchObject({ creation: { _tag: 'Failed' } });
      }),
      message(Message.SubmittedCreatePoll()),
      Command.expectHas(CreatePoll),
      Command.resolve(
        CreatePoll,
        Message.SucceededCreatePoll({ code: 'abc234', managementKey: 'secret' }),
      ),
    );
  });
});

describe('opening a poll link', () => {
  test('a poll URL loads the poll by its code and keeps the roster to search', () => {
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
      Command.resolve(
        FetchPoll,
        Message.SucceededFetchPoll({
          allianceName: 'Dawn',
          roster: [{ id: 'a', name: 'Ana', responded: false }],
          responseCount: 0,
        }),
      ),
      message(Message.UpdatedSearch({ value: 'An' })),
      model((current) => {
        expect(current.page).toMatchObject({
          lookup: { _tag: 'Found', allianceName: 'Dawn', search: 'An', responseCount: 0 },
        });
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

  test('a management URL carries the code and the key', () => {
    story(
      update,
      given(homeModel),
      message(Message.ChangedUrl({ url: urlTo('/poll/abc234/manage', Option.some('key=s3cret')) })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({ _tag: 'Manage', code: 'abc234', key: 's3cret' });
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
