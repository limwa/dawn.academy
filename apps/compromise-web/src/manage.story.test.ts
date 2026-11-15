import type { ManagedSlotRule } from '@dawn.academy/compromise/Api';
import { Option } from 'effect';
import { Command, given, message, model, story } from 'foldkit/story';
import { describe, expect, test } from 'vitest';

import {
  AddName,
  DeleteManagedPoll,
  DeleteManagedResponse,
  FetchManagedPoll,
  utcClock,
  init,
  LoadManagedResponse,
  Message,
  type Model,
  RemoveName,
  RenameName,
  SaveSettings,
  SaveSlotRules,
  SetClosed,
  update,
} from './Manage';
import { Message as SlotRulesEditorMessage } from './SlotRulesEditor';

const poll = {
  allianceName: 'Dawn',
  pin: '1234',
  closed: false,
  roster: [
    { id: 'a', name: 'Ana', responded: true },
    { id: 'b', name: 'Ben', responded: false },
  ],
  responseCount: 1,
  deletesAt: Date.UTC(2027, 4, 12),
  slotRules: [] as ReadonlyArray<ManagedSlotRule>,
};

const loading: Model = init('abc234', 's3cret').model;
const ready = (overrides: Partial<typeof poll> = {}): Model => {
  const { model: afterLoad } = update(
    loading,
    Message.SucceededFetchManagedPoll({ ...poll, ...overrides }),
  );
  return afterLoad;
};

const readyOf = (current: Model) => {
  if (current.load._tag !== 'Ready') throw new Error('not ready');
  return current.load.ready;
};

describe('opening the management page', () => {
  test('reads the poll with the key, and shows nothing until it arrives', () => {
    expect(init('abc234', 's3cret').model.load._tag).toBe('Loading');
    expect(init('abc234', 's3cret').commands).toMatchObject([{ name: 'FetchManagedPoll' }]);
    expect(JSON.stringify(init('abc234', 's3cret').commands)).toContain('s3cret');
    story(
      update,
      given(loading),
      message(Message.SucceededFetchManagedPoll(poll)),
      model((current) => {
        expect(readyOf(current)).toMatchObject({
          allianceName: 'Dawn',
          pin: '1234',
          settings: { allianceName: 'Dawn', pin: '1234' },
        });
      }),
    );
  });

  test.each(['WrongKey', 'NoSuchPoll', 'Unavailable'] as const)(
    'a refusal for %s ends the page there',
    (reason) => {
      story(
        update,
        given(loading),
        message(Message.FailedFetchManagedPoll({ reason })),
        Command.expectNone(),
        model((current) => expect(current.load).toEqual({ _tag: 'Failed', reason })),
      );
    },
  );
});

describe('settings', () => {
  test('saving sends the typed name and PIN with the key, then reads the poll again', () => {
    story(
      update,
      given(ready()),
      message(Message.UpdatedAllianceName({ value: 'Dusk' })),
      message(Message.UpdatedPin({ value: '987654' })),
      message(Message.SubmittedSettings()),
      Command.resolve(SaveSettings, Message.SucceededSaveSettings()),
      Command.resolve(
        FetchManagedPoll,
        Message.SucceededFetchManagedPoll({ ...poll, allianceName: 'Dusk', pin: '987654' }),
      ),
      model((current) => {
        expect(readyOf(current)).toMatchObject({
          allianceName: 'Dusk',
          pin: '987654',
          settings: { status: { _tag: 'Saved' } },
        });
      }),
    );
  });

  test('the command carries the code, the key and what was typed', () => {
    story(
      update,
      given(ready()),
      message(Message.UpdatedAllianceName({ value: 'Dusk' })),
      message(Message.SubmittedSettings()),
      Command.resolve(
        SaveSettings({ code: 'abc234', key: 's3cret', allianceName: 'Dusk', pin: '1234' }),
        Message.FailedSaveSettings(),
      ),
      model((current) => expect(readyOf(current).settings.status._tag).toBe('Failed')),
    );
  });

  test('a refusal keeps what was typed and names the problems', () => {
    story(
      update,
      given(ready()),
      message(Message.UpdatedPin({ value: '12' })),
      message(Message.SubmittedSettings()),
      Command.resolve(
        SaveSettings,
        Message.RejectedSaveSettings({ problems: [{ _tag: 'InvalidPin', min: 4, max: 8 }] }),
      ),
      model((current) => {
        expect(readyOf(current).settings).toMatchObject({
          pin: '12',
          status: { _tag: 'Rejected', problems: [{ _tag: 'InvalidPin' }] },
        });
        expect(readyOf(current).pin).toBe('1234');
      }),
    );
  });

  test('a second submit while saving sends nothing', () => {
    const first = update(ready(), Message.SubmittedSettings());
    expect(first.commands).toHaveLength(1);
    const second = update(first.model, Message.SubmittedSettings());
    expect(second.commands).toBeUndefined();
  });
});

describe('closing and reopening', () => {
  test('closing sends the request and the poll is read again', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedSetClosed({ closed: true })),
      Command.resolve(SetClosed, Message.SucceededSetClosed()),
      Command.resolve(
        FetchManagedPoll,
        Message.SucceededFetchManagedPoll({ ...poll, closed: true }),
      ),
      model((current) => expect(readyOf(current).closed).toBe(true)),
    );
  });

  test('a close that did not go through says so', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedSetClosed({ closed: true })),
      Command.resolve(SetClosed, Message.FailedSetClosed()),
      model((current) => {
        expect(readyOf(current).lastAction._tag).toBe('Failed');
        expect(readyOf(current).closed).toBe(false);
      }),
    );
  });
});

describe('roster', () => {
  test('adding a name sends it, empties the field and reads the poll again', () => {
    story(
      update,
      given(ready()),
      message(Message.UpdatedNewName({ value: 'Cleo' })),
      message(Message.SubmittedNewName()),
      Command.resolve(AddName, Message.SucceededAddName()),
      Command.resolve(
        FetchManagedPoll,
        Message.SucceededFetchManagedPoll({
          ...poll,
          roster: [...poll.roster, { id: 'c', name: 'Cleo', responded: false }],
        }),
      ),
      model((current) => {
        expect(readyOf(current).roster.map((entry) => entry.name)).toEqual(['Ana', 'Ben', 'Cleo']);
        expect(readyOf(current).newName.value).toBe('');
      }),
    );
  });

  test('a refused name stays typed, with the problems', () => {
    story(
      update,
      given(ready()),
      message(Message.UpdatedNewName({ value: 'Ana' })),
      message(Message.SubmittedNewName()),
      Command.resolve(
        AddName,
        Message.RejectedAddName({ problems: [{ _tag: 'DuplicateNames', names: ['Ana'] }] }),
      ),
      model((current) => {
        expect(readyOf(current).newName.value).toBe('Ana');
        expect(readyOf(current).newName.status).toMatchObject({ _tag: 'Rejected' });
      }),
    );
  });

  test('renaming starts from the current name, and a success leaves the editing', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedRename({ id: 'a' })),
      model((current) => {
        expect(Option.getOrNull(readyOf(current).maybeRenaming)).toMatchObject({
          id: 'a',
          value: 'Ana',
        });
      }),
      message(Message.UpdatedRenameValue({ value: 'Anabel' })),
      message(Message.SubmittedRename()),
      Command.resolve(RenameName, Message.SucceededRenameName()),
      Command.resolve(
        FetchManagedPoll,
        Message.SucceededFetchManagedPoll({
          ...poll,
          roster: [
            { id: 'a', name: 'Anabel', responded: true },
            { id: 'b', name: 'Ben', responded: false },
          ],
        }),
      ),
      model((current) => {
        expect(Option.isNone(readyOf(current).maybeRenaming)).toBe(true);
        expect(readyOf(current).roster[0]).toEqual({ id: 'a', name: 'Anabel', responded: true });
      }),
    );
  });

  test('removing a name with no response needs no confirmation', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedRemoveName({ id: 'b' })),
      Command.expectHas(RemoveName),
      Command.resolve(RemoveName, Message.SucceededRemoveName()),
      Command.resolve(
        FetchManagedPoll,
        Message.SucceededFetchManagedPoll({ ...poll, roster: [poll.roster[0]!] }),
      ),
      model((current) => expect(readyOf(current).roster).toHaveLength(1)),
    );
  });

  test('removing a name with a response asks first, and sends nothing until confirmed', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedRemoveName({ id: 'a' })),
      Command.expectNone(),
      model((current) => {
        expect(Option.getOrNull(readyOf(current).maybeRemovalToConfirm)).toBe('a');
      }),
      message(Message.ClickedConfirmRemoveName()),
      Command.resolve(
        RemoveName({ code: 'abc234', key: 's3cret', id: 'a' }),
        Message.FailedRemoveName(),
      ),
      model((current) => expect(Option.isNone(readyOf(current).maybeRemovalToConfirm)).toBe(true)),
    );
  });

  test('cancelling the confirmation removes nothing', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedRemoveName({ id: 'a' })),
      message(Message.ClickedCancelRemoveName()),
      Command.expectNone(),
      model((current) => expect(Option.isNone(readyOf(current).maybeRemovalToConfirm)).toBe(true)),
    );
  });
});

describe('reading a response', () => {
  const response = {
    rows: [{ from: '18:00', to: '20:00', availability: 'always' as const }],
    timeZone: 'Europe/Lisbon',
    firstSubmittedAt: Date.UTC(2026, 10, 15, 4, 38),
    lastChangedAt: Date.UTC(2026, 10, 16, 9, 5),
  };

  test('opens a response by name and shows what the server returns', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedOpenResponse({ id: 'a' })),
      Command.resolve(
        LoadManagedResponse,
        Message.SucceededLoadManagedResponse({ id: 'a', maybeResponse: Option.some(response) }),
      ),
      model((current) => {
        expect(Option.getOrNull(readyOf(current).maybeOpenResponse)).toMatchObject({
          _tag: 'Shown',
          entry: { id: 'a' },
          maybeResponse: Option.some(response),
        });
      }),
    );
  });

  test('deleting asks first, then deletes the response and reads the poll again', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedOpenResponse({ id: 'a' })),
      Command.resolve(
        LoadManagedResponse,
        Message.SucceededLoadManagedResponse({ id: 'a', maybeResponse: Option.some(response) }),
      ),
      message(Message.ClickedDeleteResponse()),
      Command.expectNone(),
      message(Message.ClickedConfirmDeleteResponse()),
      Command.resolve(DeleteManagedResponse, Message.SucceededDeleteManagedResponse()),
      Command.resolve(
        FetchManagedPoll,
        Message.SucceededFetchManagedPoll({
          ...poll,
          responseCount: 0,
          roster: [
            { id: 'a', name: 'Ana', responded: false },
            { id: 'b', name: 'Ben', responded: false },
          ],
        }),
      ),
      model((current) => {
        expect(Option.isNone(readyOf(current).maybeOpenResponse)).toBe(true);
        expect(readyOf(current).responseCount).toBe(0);
      }),
    );
  });

  test('times show to the minute on the UTC clock', () => {
    expect(utcClock(response.firstSubmittedAt)).toBe('04:38');
  });
});

describe('deleting the poll', () => {
  test('asks first and sends nothing until confirmed; afterwards the page says it is gone', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedDeletePoll()),
      Command.expectNone(),
      message(Message.ClickedConfirmDeletePoll()),
      Command.resolve(DeleteManagedPoll, Message.SucceededDeleteManagedPoll()),
      model((current) => expect(current.load._tag).toBe('Deleted')),
    );
  });

  test('confirming without having asked deletes nothing', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedConfirmDeletePoll()),
      Command.expectNone(),
    );
  });

  test('cancelling keeps the poll', () => {
    story(
      update,
      given(ready()),
      message(Message.ClickedDeletePoll()),
      message(Message.ClickedCancelDeletePoll()),
      message(Message.ClickedConfirmDeletePoll()),
      Command.expectNone(),
      model((current) => expect(current.load._tag).toBe('Ready')),
    );
  });
});

describe('the date the poll deletes itself', () => {
  test('is what the server says, and a re-read moves it', () => {
    const later = Date.UTC(2027, 5, 1);
    story(
      update,
      given(ready()),
      model((current) => {
        expect(readyOf(current).deletesAt).toBe(poll.deletesAt);
      }),
      message(Message.SucceededFetchManagedPoll({ ...poll, deletesAt: later })),
      model((current) => {
        expect(readyOf(current).deletesAt).toBe(later);
      }),
    );
  });
});

describe('slot rules', () => {
  const disableRule = { _tag: 'Disable', from: 216, to: 228, addedAt: 1_000 } as const;
  const noteRule = {
    _tag: 'Note',
    from: 100,
    to: 110,
    direction: 'later',
    time: 120,
    addedAt: 2_000,
  } as const;

  test('opens with the rules the server holds', () => {
    const current = ready({ slotRules: [{ rule: disableRule, answeredBefore: 0 }] });
    expect(readyOf(current).rules).toEqual([{ _tag: 'Disable', from: 216, to: 228 }]);
  });

  test('editing the list sends nothing until the poll creator saves', () => {
    story(
      update,
      given(ready()),
      message(Message.GotRulesMessage({ message: SlotRulesEditorMessage.ClickedAddRule() })),
      Command.expectNone(),
      model((current) => {
        expect(readyOf(current).rules).toEqual([{ _tag: 'Disable', from: 216, to: 216 }]);
      }),
    );
  });

  test('saving sends the rules without times, with the key, and keeps what the server returns', () => {
    story(
      update,
      given(ready()),
      message(Message.GotRulesMessage({ message: SlotRulesEditorMessage.ClickedAddRule() })),
      message(Message.SubmittedRules()),
      Command.resolve(
        SaveSlotRules({
          code: 'abc234',
          key: 's3cret',
          slotRules: [{ _tag: 'Disable', from: 216, to: 216 }],
        }),
        Message.SucceededSaveSlotRules({
          slotRules: [
            { rule: { _tag: 'Disable', from: 216, to: 216, addedAt: 5_000 }, answeredBefore: 0 },
          ],
        }),
      ),
      model((current) => {
        expect(readyOf(current)).toMatchObject({
          rulesStatus: { _tag: 'Saved' },
          savedRules: [{ rule: { addedAt: 5_000 } }],
        });
      }),
    );
  });

  test('a refused list stays as typed, with the problems', () => {
    story(
      update,
      given(ready()),
      message(Message.GotRulesMessage({ message: SlotRulesEditorMessage.ClickedAddRule() })),
      message(Message.SubmittedRules()),
      Command.resolve(
        SaveSlotRules,
        Message.RejectedSaveSlotRules({ problems: [{ _tag: 'NoteTimeInsideRange', position: 0 }] }),
      ),
      model((current) => {
        expect(readyOf(current).rulesStatus).toEqual({
          _tag: 'Rejected',
          problems: [{ _tag: 'NoteTimeInsideRange', position: 0 }],
        });
        expect(readyOf(current).rules).toHaveLength(1);
      }),
    );
  });

  test('a second save while saving sends nothing', () => {
    const first = update(ready(), Message.SubmittedRules());
    expect(first.commands).toHaveLength(1);
    expect(update(first.model, Message.SubmittedRules()).commands ?? []).toEqual([]);
  });

  test('a refresh keeps the rules being edited and updates the saved ones', () => {
    story(
      update,
      given(ready()),
      message(Message.GotRulesMessage({ message: SlotRulesEditorMessage.ClickedAddRule() })),
      message(
        Message.SucceededFetchManagedPoll({
          ...poll,
          slotRules: [{ rule: noteRule, answeredBefore: 1 }],
        }),
      ),
      model((current) => {
        expect(readyOf(current).rules).toHaveLength(1);
        expect(readyOf(current).savedRules).toEqual([{ rule: noteRule, answeredBefore: 1 }]);
      }),
    );
  });
});
