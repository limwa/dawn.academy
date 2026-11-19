import { Option } from 'effect';
import { Command, given, message, model, story } from 'foldkit/story';
import type { Url } from 'foldkit/url';
import { describe, expect, test } from 'vitest';

import {
  CreatePoll,
  FetchPoll,
  FetchResults,
  ForgetPin,
  Message,
  type Model,
  ReadStoredPin,
  SavePin,
  update,
} from './main';
import { FetchManagedPoll, Message as ManageMessage } from './Manage';
import { resultsModel, sampleResults } from './results.fixture';
import { Message as SlotRulesEditorMessage } from './SlotRulesEditor';

const homeModel: Model = {
  language: 'en',
  clock: 'h23',
  origin: 'https://compromise.dawn.academy',
  page: {
    _tag: 'Home',
    allianceName: '',
    roster: '',
    pin: '',
    slotRules: [],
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

  test('rules added at creation are sent with the poll', () => {
    story(
      update,
      given(homeModel),
      ...fillIn,
      message(Message.GotSlotRulesMessage({ message: SlotRulesEditorMessage.ClickedAddRule() })),
      message(Message.SubmittedCreatePoll()),
      Command.resolve(
        CreatePoll({
          allianceName: 'Dawn',
          roster: 'Ana\nBen',
          pin: '1234',
          slotRules: [{ _tag: 'Disable', from: 216, to: 216 }],
        }),
        Message.SucceededCreatePoll({ code: 'abc234', managementKey: 'secret' }),
      ),
    );
  });

  test('a note whose time is inside its range is rejected in the browser, naming the rule', () => {
    story(
      update,
      given({
        ...homeModel,
        page: {
          _tag: 'Home',
          allianceName: '',
          roster: '',
          pin: '',
          slotRules: [{ _tag: 'Note', from: 216, to: 228, direction: 'later', time: 220 }],
          creation: { _tag: 'Editing' },
        },
      } satisfies Model),
      ...fillIn,
      message(Message.SubmittedCreatePoll()),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          creation: { _tag: 'Rejected', problems: [{ _tag: 'NoteTimeInsideRange', position: 0 }] },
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

  test('too many polls from this visitor says to try again later, and the form stays as typed', () => {
    story(
      update,
      given(homeModel),
      ...fillIn,
      message(Message.SubmittedCreatePoll()),
      Command.resolve(CreatePoll, Message.RejectedCreatePollTooMany()),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          allianceName: 'Dawn',
          creation: { _tag: 'TooManyAttempts' },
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

const found = Message.SucceededFetchPoll({
  slotRules: [],
  allianceName: 'Dawn',
  roster: [{ id: 'a', name: 'Ana', responded: false }],
  responseCount: 0,
  closed: false,
});

const openPoll = (code = 'abc234') => message(Message.ChangedUrl({ url: urlTo(`/poll/${code}`) }));

describe('opening a poll link', () => {
  test('looks for a PIN this browser remembers, and asks the server for nothing yet', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.expectExact(ReadStoredPin),
      model((current) => {
        expect(current.page).toMatchObject({
          _tag: 'Poll',
          code: 'abc234',
          lookup: { _tag: 'CheckingStoredPin' },
        });
      }),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
    );
  });

  test('a remembered PIN goes straight in and keeps the roster to search', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(
        ReadStoredPin,
        Message.CompletedReadStoredPin({ maybePin: Option.some('1234') }),
      ),
      Command.expectHas(FetchPoll),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'Opening', pin: '1234' } });
      }),
      Command.resolve(FetchPoll, found),
      Command.expectNone(),
      message(Message.UpdatedSearch({ value: 'An' })),
      model((current) => {
        expect(current.page).toMatchObject({
          lookup: {
            _tag: 'Found',
            allianceName: 'Dawn',
            search: 'An',
            responseCount: 0,
            closed: false,
            pin: '1234',
          },
        });
      }),
    );
  });

  test('with no remembered PIN it asks for one and shows nothing about the poll', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          lookup: { _tag: 'AskingPin', pin: '', notice: 'None' },
        });
      }),
    );
  });

  test('a PIN that is typed is sent, and remembered once the poll accepts it', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
      message(Message.UpdatedPinAttempt({ value: '1234' })),
      message(Message.SubmittedPin()),
      Command.expectHas(FetchPoll),
      Command.resolve(FetchPoll, found),
      Command.expectExact(SavePin),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'Found', pin: '1234' } });
      }),
      Command.resolve(SavePin, Message.CompletedSavePin()),
    );
  });

  test('submitting nothing sends nothing', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
      message(Message.SubmittedPin()),
      Command.expectNone(),
    );
  });

  test('a wrong PIN says so, keeps the prompt, and remembers nothing', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
      message(Message.UpdatedPinAttempt({ value: '9999' })),
      message(Message.SubmittedPin()),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'WrongPin' })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          lookup: { _tag: 'AskingPin', pin: '9999', notice: 'Wrong' },
        });
      }),
    );
  });

  test('too many attempts keeps the prompt, with its own notice, and remembers nothing', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
      message(Message.UpdatedPinAttempt({ value: '1234' })),
      message(Message.SubmittedPin()),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'TooManyAttempts' })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          lookup: { _tag: 'AskingPin', pin: '1234', notice: 'TooMany' },
        });
      }),
    );
  });

  test('too many attempts does not forget a remembered PIN: it may be the right one', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(
        ReadStoredPin,
        Message.CompletedReadStoredPin({ maybePin: Option.some('1234') }),
      ),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'TooManyAttempts' })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({
          lookup: { _tag: 'AskingPin', pin: '', notice: 'TooMany' },
        });
      }),
    );
  });

  test('a remembered PIN the poll no longer accepts is forgotten and the prompt returns', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(
        ReadStoredPin,
        Message.CompletedReadStoredPin({ maybePin: Option.some('1234') }),
      ),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'WrongPin' })),
      Command.expectExact(ForgetPin),
      Command.resolve(ForgetPin, Message.CompletedForgetPin()),
      model((current) => {
        expect(current.page).toMatchObject({
          lookup: { _tag: 'AskingPin', pin: '', notice: 'Changed' },
        });
      }),
    );
  });

  test('a poll that has gone ends up as no such poll', () => {
    story(
      update,
      given(homeModel),
      openPoll('zzzzzz'),
      Command.resolve(
        ReadStoredPin,
        Message.CompletedReadStoredPin({ maybePin: Option.some('1234') }),
      ),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'NoSuchPoll' })),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'NoSuchPoll' } });
      }),
    );
  });

  test('a code nobody created ends up as no such poll after any PIN is typed, not as a wrong PIN', () => {
    story(
      update,
      given(homeModel),
      openPoll('zzzzzz'),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
      message(Message.UpdatedPinAttempt({ value: '0000' })),
      message(Message.SubmittedPin()),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'NoSuchPoll' })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'NoSuchPoll' } });
      }),
    );
  });

  test('a server that cannot be reached is not mistaken for a wrong PIN', () => {
    story(
      update,
      given(homeModel),
      openPoll(),
      Command.resolve(
        ReadStoredPin,
        Message.CompletedReadStoredPin({ maybePin: Option.some('1234') }),
      ),
      Command.resolve(FetchPoll, Message.FailedFetchPoll({ reason: 'Unavailable' })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'Unavailable' } });
      }),
    );
  });

  test('a management URL carries the code and the key, and the page starts out loading', () => {
    story(
      update,
      given(homeModel),
      message(Message.ChangedUrl({ url: urlTo('/poll/abc234/manage', Option.some('key=s3cret')) })),
      Command.resolve(
        FetchManagedPoll,
        ManageMessage.FailedFetchManagedPoll({ reason: 'WrongKey' }),
      ),
      Command.resolve(FetchResults, Message.FailedFetchResults({ reason: 'Unavailable' })),
      model((current) => {
        expect(current.page).toMatchObject({
          _tag: 'Manage',
          code: 'abc234',
          key: 's3cret',
          manage: { code: 'abc234', key: 's3cret', load: { _tag: 'Failed', reason: 'WrongKey' } },
        });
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

describe('the privacy page', () => {
  test.each(['/privacy', '/privacy/'])(
    '%s opens it, with no PIN and nothing asked of the server',
    (path) => {
      story(
        update,
        given(homeModel),
        message(Message.ChangedUrl({ url: urlTo(path) })),
        Command.expectNone(),
        model((current) => {
          expect(current.page).toMatchObject({ _tag: 'Privacy' });
        }),
      );
    },
  );

  test('keeps the language the player chose', () => {
    story(
      update,
      given({ ...homeModel, language: 'ar' }),
      message(Message.ChangedUrl({ url: urlTo('/privacy') })),
      model((current) => {
        expect(current.language).toBe('ar');
      }),
    );
  });
});

describe('results on the management page', () => {
  const open = () =>
    message(Message.ChangedUrl({ url: urlTo('/poll/abc234/manage', Option.some('key=s3cret')) }));

  test('opening the management link loads the results with the key', () => {
    story(
      update,
      given(homeModel),
      open(),
      Command.expectHas(FetchResults({ code: 'abc234', key: 's3cret' })),
      Command.resolve(
        FetchManagedPoll,
        ManageMessage.FailedFetchManagedPoll({ reason: 'WrongKey' }),
      ),
      Command.resolve(
        FetchResults,
        Message.SucceededFetchResults({
          results: sampleResults,
          deviceTimeZone: 'Asia/Kolkata',
          deviceOffset: 330,
        }),
      ),
      model((current) => {
        expect(current.page).toMatchObject({
          _tag: 'Manage',
          results: { _tag: 'Loaded', selected: 0, showLocal: false },
        });
      }),
    );
  });

  test('a wrong key, an unknown poll and a failed load each say so', () => {
    for (const [reason, tag] of [
      ['WrongKey', 'Refused'],
      ['NoSuchPoll', 'NoSuchPoll'],
      ['Unavailable', 'Unavailable'],
    ] as const) {
      story(
        update,
        given(homeModel),
        open(),
        Command.resolve(
          FetchManagedPoll,
          ManageMessage.FailedFetchManagedPoll({ reason: 'WrongKey' }),
        ),
        Command.resolve(FetchResults, Message.FailedFetchResults({ reason })),
        model((current) => {
          expect(current.page).toMatchObject({ results: { _tag: tag } });
        }),
      );
    }
  });

  test('selecting another option re-points the screen, and the link back returns to the best', () => {
    story(
      update,
      given(resultsModel()),
      message(Message.ClickedResultsOption({ index: 1 })),
      Command.expectNone(),
      model((current) => {
        expect(current.page).toMatchObject({ results: { selected: 1 } });
      }),
      message(Message.ClickedBackToBestResults()),
      model((current) => {
        expect(current.page).toMatchObject({ results: { selected: 0 } });
      }),
    );
  });

  test('an option that is not on the list is ignored', () => {
    story(
      update,
      given(resultsModel()),
      message(Message.ClickedResultsOption({ index: 7 })),
      model((current) => {
        expect(current.page).toMatchObject({ results: { selected: 0 } });
      }),
    );
  });

  test('the local time toggle changes the labels only, not the option on screen', () => {
    story(
      update,
      given(resultsModel()),
      message(Message.ClickedResultsOption({ index: 1 })),
      message(Message.ClickedToggleResultsLocal()),
      model((current) => {
        expect(current.page).toMatchObject({ results: { selected: 1, showLocal: true } });
      }),
      message(Message.ClickedToggleResultsLocal()),
      model((current) => {
        expect(current.page).toMatchObject({ results: { selected: 1, showLocal: false } });
      }),
    );
  });
});
