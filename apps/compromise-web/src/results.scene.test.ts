import { click, expect, given, role, scene, text } from 'foldkit/scene';
import { describe, test } from 'vitest';

import { type Model, update, view } from './main';
import { init as initManage } from './Manage';
import { resultsModel, sampleResults } from './results.fixture';

const withAdded = (overrides: Partial<(typeof sampleResults)['selection'] & object>) => ({
  ...sampleResults,
  selection: { ...sampleResults.selection!, ...overrides },
});

describe('the results screen of the poll creator', () => {
  test('shows the two schedule cards with their start times and the players counted there', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(role('heading', { name: 'Best Bear Hunt schedules' })).toExist(),
      expect(text('BT1')).toExist(),
      expect(text('10:00')).toExist(),
      expect(text('20:00')).toExist(),
      expect(text('2 players only at this hunt')).toExist(),
      expect(text('1 player only at this hunt')).toExist(),
      expect(text('Times in UTC')).toExist(),
    );
  });

  test('counts a flexible player in the attendance and on neither card', () => {
    scene(
      { update, view },
      given(
        resultsModel(
          withAdded({
            options: [
              {
                ...sampleResults.selection!.options[0]!,
                attendance: 1,
                counts: { bt1Only: 0, bt2Only: 0, flexible: 1, neither: 0 },
              },
            ],
          }),
        ),
      ),
      expect(text(/1 player can join either hunt/)).toExist(),
      expect(text(/more can join/)).not.toExist(),
      expect(text('0 players only at this hunt')).toExist(),
    );
  });

  test('says when neighbouring start times are equally good', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(text('Any start from 10:00 – 10:20 is equally good')).toExist(),
    );
  });

  test('shows the totals, the responses out of the roster and the validity date', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(text('2.5')).toExist(),
      expect(text('4 of 5 players responded')).toExist(),
      expect(text('These schedules are valid until October 25, 2026')).toExist(),
    );
  });

  test('shows no validity date when nobody’s clocks change', () => {
    scene(
      { update, view },
      given(resultsModel({ ...sampleResults, validUntil: null })),
      expect(text(/valid until/)).not.toExist(),
    );
  });

  test('says there is no result yet while nobody has responded, and lists the roster', () => {
    scene(
      { update, view },
      given(
        resultsModel({
          ...sampleResults,
          responseCount: 0,
          noResponse: ['Ana', 'Ben', 'Cy', 'Dee', 'Eve'],
          selection: null,
          validUntil: null,
        }),
      ),
      expect(text('No result yet. Nobody has responded.')).toExist(),
      expect(text('No response yet · 5')).toExist(),
      expect(text('Ana')).toExist(),
    );
  });

  test('flags a hunt that adds nobody', () => {
    const [best, ...rest] = sampleResults.selection!.options;
    scene(
      { update, view },
      given(
        resultsModel(
          withAdded({
            options: [{ ...best!, addsNobody: { bt1: false, bt2: true } }, ...rest],
          }),
        ),
      ),
      expect(
        text(
          'BT2 adds nobody: no one is available only then, so the other hunt already reaches everyone counted.',
        ),
      ).toExist(),
    );
  });

  test('repeats the note of a selected schedule beside it, in the viewer’s time', () => {
    const [best, ...rest] = sampleResults.selection!.options;
    const noted = withAdded({
      options: [
        {
          ...best!,
          notes: { bt1: null, bt2: { direction: 'later', time: 22 * 12 } },
        },
        ...rest,
      ],
    });
    scene(
      { update, view },
      given(resultsModel(noted)),
      expect(text('BT2: On some days, this hunt starts later, at 22:00.')).toExist(),
      click(role('button', { name: 'Show my time' })),
      // The test viewer is in Asia/Kolkata, UTC+5:30.
      expect(text('BT2: On some days, this hunt starts later, at 03:30.')).toExist(),
    );
  });

  test('shows no note when the schedule has none', () => {
    scene({ update, view }, given(resultsModel()), expect(text(/On some days/)).not.toExist());
  });

  test('says why there is no schedule when every slot is disabled, though players responded', () => {
    scene(
      { update, view },
      given(resultsModel({ ...sampleResults, selection: null })),
      expect(text('Every slot is disabled, so no schedule can be selected.')).toExist(),
      expect(text('No result yet. Nobody has responded.')).not.toExist(),
    );
  });

  test('does not flag a hunt that adds somebody', () => {
    scene({ update, view }, given(resultsModel()), expect(text(/adds nobody/)).not.toExist());
  });

  test('draws the chart, labelled, and says what the bands are', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(role('heading', { name: 'Attendance across the day' })).toExist(),
      expect(
        role('img', {
          name: 'How many players are free for a hunt starting at each time of the day',
        }),
      ).toExist(),
      expect(
        text(
          'Players free for a hunt starting at each time. The shaded bands are the 30 minutes of BT1 and BT2.',
        ),
      ).toExist(),
    );
  });

  test('lists the four groups with counts, and the names in each marked Always or Usually', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(role('heading', { name: 'Who can come' })).toExist(),
      expect(text('BT1 only')).toExist(),
      expect(text('BT2 only')).toExist(),
      expect(text('Either hunt')).toExist(),
      expect(text('Neither')).toExist(),
      expect(text('Ana')).toExist(),
      expect(text('Ben')).toExist(),
      expect(text('Cy')).toExist(),
      expect(text('Dee')).toExist(),
      expect(text('Usually')).toExist(),
    );
  });

  test('puts the people with no response at the very bottom', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(text('No response yet · 1')).toExist(),
      expect(text('Eve')).toExist(),
    );
  });

  test('lists the best pair and the alternatives, and selecting one re-points the screen', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(role('heading', { name: 'Other options' })).toExist(),
      expect(role('button', { name: /11:00 and 21:00/ })).toExist(),
      click(role('button', { name: /11:00 and 21:00/ })),
      expect(role('heading', { name: 'Alternative schedules' })).toExist(),
      expect(role('button', { name: '← Back to the best schedules' })).toExist(),
      click(role('button', { name: '← Back to the best schedules' })),
      expect(role('heading', { name: 'Best Bear Hunt schedules' })).toExist(),
      expect(role('button', { name: '← Back to the best schedules' })).not.toExist(),
    );
  });

  test('switches to the viewer’s own time and back, without moving anything', () => {
    scene(
      { update, view },
      given(resultsModel()),
      expect(text('10:00')).toExist(),
      click(role('button', { name: 'Show my time' })),
      expect(text('Times in Asia/Kolkata')).toExist(),
      expect(text('15:30')).toExist(),
      expect(text('your time')).toExist(),
      click(role('button', { name: 'Show UTC' })),
      expect(text('10:00')).toExist(),
    );
  });

  test('says so when the management key is not right', () => {
    const refused: Model = {
      language: 'en',
      clock: 'h23',
      origin: 'https://compromise.dawn.academy',
      page: {
        _tag: 'Manage',
        code: 'abc234',
        key: 'nope',
        manage: initManage('abc234', 'nope').model,
        results: { _tag: 'Refused' },
      },
    };
    scene(
      { update, view },
      given(refused),
      expect(text('This management link is not right. Check that you copied all of it.')).toExist(),
    );
  });
});
