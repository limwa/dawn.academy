import { click, expect, given, role, scene, text } from 'foldkit/scene';
import { describe, test } from 'vitest';

import { type Model, update, view } from './main';
import { playerResultsModel, samplePlayerResults } from './results.fixture';

/** The same model, with the results of the found poll replaced. */
const withResults = (model: Model, results: object): Model => {
  if (model.page._tag !== 'Poll' || model.page.lookup._tag !== 'Found') throw new Error();
  return {
    ...model,
    page: { ...model.page, lookup: { ...model.page.lookup, results } as never },
  };
};

describe('the results screen of a player, once the poll is closed', () => {
  test('says the poll is closed, and shows the schedule cards in the player’s own time', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      expect(text('This poll is closed. It no longer takes new responses or changes.')).toExist(),
      expect(role('heading', { name: 'Best Bear Hunt schedules' })).toExist(),
      expect(text('Times in Asia/Kolkata')).toExist(),
      // 10:00 and 20:00 UTC, at +05:30.
      expect(text('15:30')).toExist(),
      expect(text('01:30')).toExist(),
      expect(text('your time')).toExist(),
      expect(role('button', { name: 'Show UTC' })).toExist(),
    );
  });

  test('switches to UTC and back, and nothing moves', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      click(role('button', { name: 'Show UTC' })),
      expect(text('Times in UTC')).toExist(),
      expect(text('10:00')).toExist(),
      expect(text('20:00')).toExist(),
      click(role('button', { name: 'Show my time' })),
      expect(text('15:30')).toExist(),
    );
  });

  test('shows counts for the four groups and offers no names to open', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      expect(role('heading', { name: 'Who can come' })).toExist(),
      expect(text('BT1 only')).toExist(),
      expect(text('BT2 only')).toExist(),
      expect(text('Either hunt')).toExist(),
      expect(text('Neither')).toExist(),
      expect(text('Ana')).not.toExist(),
      expect(text('Ben')).not.toExist(),
      expect(text('Cy')).not.toExist(),
      expect(text('Dee')).not.toExist(),
      expect(text('Usually')).not.toExist(),
    );
  });

  test('still names the players who have not responded', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      expect(text('No response yet · 1')).toExist(),
      expect(text('Eve')).toExist(),
    );
  });

  test('shows the totals, the responses and the validity date as the poll creator sees them', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      expect(text('2.5')).toExist(),
      expect(text('4 of 5 players responded')).toExist(),
      expect(text('These schedules are valid until October 25, 2026')).toExist(),
    );
  });

  test('draws the chart', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      expect(role('heading', { name: 'Attendance across the day' })).toExist(),
      expect(
        role('img', {
          name: 'How many players are free for a hunt starting at each time of the day',
        }),
      ).toExist(),
    );
  });

  test('lists other options, and selecting one re-points the screen', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      expect(role('heading', { name: 'Other options' })).toExist(),
      click(role('button', { name: /16:30 and 02:30/ })),
      expect(role('heading', { name: 'Alternative schedules' })).toExist(),
      click(role('button', { name: '← Back to the best schedules' })),
      expect(role('heading', { name: 'Best Bear Hunt schedules' })).toExist(),
    );
  });

  test('says there is no result yet while nobody has responded', () => {
    scene(
      { update, view },
      given(
        playerResultsModel({
          ...samplePlayerResults,
          responseCount: 0,
          noResponse: ['Ana', 'Eve'],
          selection: null,
          validUntil: null,
        }),
      ),
      expect(text('No result yet. Nobody has responded.')).toExist(),
      expect(text('No response yet · 2')).toExist(),
    );
  });

  test('shows a loading line while the results come, and a message when they cannot', () => {
    const loading = playerResultsModel();
    scene(
      { update, view },
      given(withResults(loading, { _tag: 'Loading' })),
      expect(text('Loading…')).toExist(),
      expect(text(/Best Bear Hunt/)).not.toExist(),
    );
    scene(
      { update, view },
      given(withResults(loading, { _tag: 'Unavailable' })),
      expect(text('Could not load the results. Try again later.')).toExist(),
    );
  });

  test('offers no roster picker or search', () => {
    scene(
      { update, view },
      given(playerResultsModel()),
      expect(text('Search names')).not.toExist(),
    );
  });
});
