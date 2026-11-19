import { Command, given, message, model, story } from 'foldkit/story';
import { describe, expect, test } from 'vitest';

import { FetchPlayerResults, ForgetPin, Message, type Model, SavePin, update } from './main';
import { playerResultsModel, samplePlayerResults } from './results.fixture';

const roster = [
  { id: 'a', name: 'Ana', responded: true },
  { id: 'e', name: 'Eve', responded: false },
] as const;

const poll = (closed: boolean) =>
  Message.SucceededFetchPoll({
    allianceName: 'Dawn',
    roster,
    responseCount: 1,
    closed,
    slotRules: [],
  });

const loaded = Message.SucceededFetchPlayerResults({
  results: samplePlayerResults,
  deviceTimeZone: 'Asia/Kolkata',
  deviceOffset: 330,
});

/** A player who has just typed a PIN on the poll link. */
const openingModel = (remembered: boolean): Model => ({
  language: 'en',
  clock: 'h23',
  origin: 'https://compromise.dawn.academy',
  page: {
    _tag: 'Poll',
    code: 'abc234',
    lookup: { _tag: 'Opening', pin: '1234', remembered },
  },
});

const lookupOf = (current: Model) => {
  if (current.page._tag !== 'Poll' || current.page.lookup._tag !== 'Found') {
    throw new Error('not on a found poll');
  }
  return current.page.lookup;
};

describe('the poll link of a closed poll', () => {
  test('asks for the results after the PIN is accepted, and remembers the PIN', () => {
    story(
      update,
      given(openingModel(false)),
      message(poll(true)),
      Command.expectHas(SavePin),
      Command.expectHas(FetchPlayerResults),
      model((current) => {
        expect(lookupOf(current).closed).toBe(true);
        expect(lookupOf(current).results._tag).toBe('Loading');
      }),
      Command.resolve(SavePin, Message.CompletedSavePin()),
      Command.resolve(FetchPlayerResults, loaded),
    );
  });

  test('asks for the results with the remembered PIN too', () => {
    story(
      update,
      given(openingModel(true)),
      message(poll(true)),
      Command.expectExact(FetchPlayerResults),
      Command.resolve(FetchPlayerResults, loaded),
    );
  });

  test('shows the results in the player’s local time first', () => {
    story(
      update,
      given(openingModel(true)),
      message(poll(true)),
      Command.resolve(FetchPlayerResults, loaded),
      model((current) => {
        expect(lookupOf(current).results).toMatchObject({
          _tag: 'Loaded',
          selected: 0,
          showLocal: true,
          deviceTimeZone: 'Asia/Kolkata',
          deviceOffset: 330,
        });
      }),
    );
  });

  test('asks for no results while the poll is open', () => {
    story(
      update,
      given(openingModel(true)),
      message(poll(false)),
      Command.expectNone(),
      model((current) => {
        expect(lookupOf(current).closed).toBe(false);
      }),
    );
  });

  test('a refresh of a closed poll fetches the results again and keeps the ones on screen', () => {
    story(
      update,
      given(playerResultsModel()),
      message(poll(true)),
      Command.expectExact(FetchPlayerResults),
      model((current) => {
        expect(lookupOf(current).results._tag).toBe('Loaded');
      }),
      Command.resolve(FetchPlayerResults, loaded),
    );
  });

  test('reopening the poll returns the player to the roster picker', () => {
    story(
      update,
      given(playerResultsModel()),
      message(poll(false)),
      Command.expectNone(),
      model((current) => {
        expect(lookupOf(current).closed).toBe(false);
        expect(lookupOf(current).step._tag).toBe('Picking');
      }),
    );
  });

  test('results asked for a poll that was reopened meanwhile go back to the picker', () => {
    story(
      update,
      given(openingModel(true)),
      message(poll(true)),
      Command.resolve(
        FetchPlayerResults,
        Message.FailedFetchPlayerResults({ reason: 'StillOpen' }),
      ),
      Command.expectNone(),
      model((current) => {
        expect(lookupOf(current).closed).toBe(false);
      }),
    );
  });

  test('a PIN that was changed meanwhile is forgotten and the prompt returns', () => {
    story(
      update,
      given(openingModel(true)),
      message(poll(true)),
      Command.resolve(FetchPlayerResults, Message.FailedFetchPlayerResults({ reason: 'WrongPin' })),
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
      given(openingModel(true)),
      message(poll(true)),
      Command.resolve(
        FetchPlayerResults,
        Message.FailedFetchPlayerResults({ reason: 'NoSuchPoll' }),
      ),
      model((current) => {
        expect(current.page).toMatchObject({ lookup: { _tag: 'NoSuchPoll' } });
      }),
    );
  });

  test('says so when the results cannot be loaded', () => {
    story(
      update,
      given(openingModel(true)),
      message(poll(true)),
      Command.resolve(
        FetchPlayerResults,
        Message.FailedFetchPlayerResults({ reason: 'Unavailable' }),
      ),
      model((current) => {
        expect(lookupOf(current).results._tag).toBe('Unavailable');
        expect(lookupOf(current).closed).toBe(true);
      }),
    );
  });

  test('switching to UTC, and picking another option, work as for the poll creator', () => {
    story(
      update,
      given(playerResultsModel()),
      message(Message.ClickedToggleResultsLocal()),
      model((current) => {
        expect(lookupOf(current).results).toMatchObject({ showLocal: false });
      }),
      message(Message.ClickedResultsOption({ index: 1 })),
      model((current) => {
        expect(lookupOf(current).results).toMatchObject({ selected: 1 });
      }),
      message(Message.ClickedBackToBestResults()),
      model((current) => {
        expect(lookupOf(current).results).toMatchObject({ selected: 0 });
      }),
    );
  });
});
