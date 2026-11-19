import type { SlotRuleInput } from '@dawn.academy/compromise/SlotRules';
import {
  all,
  Command,
  change,
  click,
  expect,
  expectAll,
  given,
  label,
  role,
  scene,
  selector,
  submit,
  text,
} from 'foldkit/scene';
import { describe, test } from 'vitest';

import { blankForm } from './Form';
import { FetchPoll, Message, type Model, ReadDevice, SubmitResponse, update, view } from './main';

const NOW = Date.UTC(2026, 6, 1, 12, 0); // Lisbon is UTC+1 on this day
const roster = [
  { id: 'a', name: 'Ana', responded: false },
  { id: 'b', name: 'Ben', responded: true },
] as const;

const pollModel = (
  step: object = { _tag: 'Picking', saved: false },
  slotRules: ReadonlyArray<SlotRuleInput> = [],
): Model => ({
  language: 'en',
  clock: 'h23',
  origin: 'https://compromise.dawn.academy',
  page: {
    _tag: 'Poll',
    code: 'abc234',
    lookup: {
      _tag: 'Found',
      allianceName: 'Dawn',
      roster,
      responseCount: 1,
      closed: false,
      slotRules,
      search: '',
      pin: '1234',
      step,
      results: { _tag: 'Loading' },
    } as never,
  },
});

const responding = (form = blankForm('Europe/Lisbon', NOW)): Model =>
  pollModel({ _tag: 'Responding', entry: roster[0], form });

const seed = {
  ...blankForm('Europe/Lisbon', NOW),
  rows: [
    { from: '18:00', to: '20:30', availability: 'always' },
    { from: '20:30', to: '22:30', availability: 'usually' },
  ] as const,
};

/** The two selects of a time field show this time on the 24-hour clock. */
const showsTime = (name: string, hour: string, minute: string) => [
  expect(label(`${name} · Hour`)).toHaveValue(hour),
  expect(label(`${name} · Minute`)).toHaveValue(minute),
];

describe('the roster picker', () => {
  test('marks the names that responded, with the count', () => {
    scene(
      { update, view },
      given(pollModel()),
      expect(text('1 responded')).toExist(),
      expectAll(all.text('Responded')).toHaveCount(1),
    );
  });

  test('picking a name with no response opens the question', () => {
    scene(
      { update, view },
      given(pollModel()),
      click(role('button', { name: /Ana/ })),
      Command.resolve(
        ReadDevice,
        Message.CompletedReadDevice({ entryId: 'a', deviceTimeZone: 'Europe/Lisbon', now: NOW }),
      ),
      expect(text('When are you free to play?')).toExist(),
    );
  });

  test('a name that responded warns, with both choices, and replacing it opens an empty form', () => {
    scene(
      { update, view },
      given(pollModel()),
      click(role('button', { name: /Ben/ })),
      expect(text(/This name already has a response\. Nobody can see it here/)).toExist(),
      expect(role('button', { name: 'Pick another name' })).toExist(),
      click(role('button', { name: 'Replace it with a new response' })),
      Command.resolve(
        ReadDevice,
        Message.CompletedReadDevice({ entryId: 'b', deviceTimeZone: 'Europe/Lisbon', now: NOW }),
      ),
      expect(text('When are you free to play?')).toExist(),
      expect(text(/Nothing added yet/)).toExist(),
    );
  });

  test('says so right after a response was saved', () => {
    scene(
      { update, view },
      given(pollModel({ _tag: 'Picking', saved: true })),
      expect(text('Your response was saved.')).toExist(),
    );
  });
});

describe('the availability input', () => {
  test('asks the question and offers to add a time', () => {
    scene(
      { update, view },
      given(responding()),
      expect(text('When are you free to play?')).toExist(),
      expect(
        text('Nothing added yet. Until you add a time, you count as Never all day.'),
      ).toExist(),
      expect(text('You count as Never all day.')).toExist(),
      expect(role('button', { name: '+ Add a time' })).toExist(),
    );
  });

  test('adds a row whose times are on the 24-hour clock, in 5-minute steps, for a player who reads 24-hour', () => {
    scene(
      { update, view },
      given(responding()),
      click(role('button', { name: '+ Add a time' })),
      expectAll(all.selector('select[aria-label="From, time 1 · Hour"] option')).toHaveCount(24),
      expectAll(all.selector('select[aria-label="From, time 1 · Minute"] option')).toHaveCount(12),
      expect(selector('option[value="23"]')).toExist(),
      expect(text('PM')).not.toExist(),
      ...showsTime('From, time 1', '18', '00'),
      ...showsTime('To, time 1', '20', '00'),
    );
  });

  test('choosing an hour or a minute changes the time and keeps the other half', () => {
    scene(
      { update, view },
      given(responding(seed)),
      change(label('To, time 2 · Hour'), '02'),
      ...showsTime('To, time 2', '02', '30'),
      change(label('To, time 2 · Minute'), '45'),
      ...showsTime('To, time 2', '02', '45'),
      expect(text('Runs past midnight.')).toExist(),
    );
  });

  test('the availability labels carry their meaning', () => {
    scene(
      { update, view },
      given(responding(seed)),
      expect(text('every hunt')).toExist(),
      expect(text('at least 3 of 4')).toExist(),
    );
  });

  test('a To time before From is a row that runs past midnight', () => {
    scene(
      { update, view },
      given(responding(seed)),
      change(label('To, time 2 · Hour'), '02'),
      change(label('To, time 2 · Minute'), '00'),
      expect(text('Runs past midnight.')).toExist(),
      // The row is still found after its time changed: it kept its place.
      expect(label('To, time 2 · Hour')).toExist(),
    );
  });

  test('a row too short to fit a hunt says so', () => {
    scene(
      { update, view },
      given(
        responding({
          ...blankForm('Europe/Lisbon', NOW),
          rows: [{ from: '10:00', to: '10:20', availability: 'always' }],
        }),
      ),
      expect(text('Too short to fit a 30-minute hunt.')).toExist(),
    );
  });

  test('states what the player counts for, in one sentence', () => {
    scene(
      { update, view },
      given(responding(seed)),
      expect(text('You count for hunts starting:')).toExist(),
      expect(text('18:00 – 20:00 (Always) · 20:05 – 22:00 (Usually)')).toExist(),
      expect(role('img', { name: 'Your whole day, from midnight on your clock' })).toExist(),
    );
  });

  test('a response of 24 rows offers no more', () => {
    const rows = Array.from({ length: 24 }, (_, i) => ({
      from: `${String(i).padStart(2, '0')}:00`,
      to: `${String(i).padStart(2, '0')}:30`,
      availability: 'always' as const,
    }));
    scene(
      { update, view },
      given(responding({ ...blankForm('UTC', NOW), rows })),
      expect(text('A response can have at most 24 times.')).toExist(),
      expect(role('button', { name: '+ Add a time' })).not.toExist(),
    );
  });
});

describe('time zone and UTC', () => {
  test('the header states the zone and lets the player change it', () => {
    scene(
      { update, view },
      given(responding()),
      expect(text('Times in Europe/Lisbon')).toExist(),
      expect(label('Time zone')).toExist(),
      change(label('Time zone'), 'Asia/Tokyo'),
      expect(text('Times in Asia/Tokyo')).toExist(),
    );
  });

  test('one button shows every time in UTC and back, leaving rows where they are', () => {
    scene(
      { update, view },
      given(responding(seed)),
      ...showsTime('From, time 1', '18', '00'),
      click(role('button', { name: 'Show UTC' })),
      expect(text('Times in UTC')).toExist(),
      ...showsTime('From, time 1', '17', '00'),
      expect(text('17:00 – 19:00 (Always) · 19:05 – 21:00 (Usually)')).toExist(),
      click(role('button', { name: 'Show my time' })),
      ...showsTime('From, time 1', '18', '00'),
    );
  });
});

describe('submitting', () => {
  test('asks the player to confirm the time zone first', () => {
    scene(
      { update, view },
      given(responding(seed)),
      expect(label('My time zone is Europe/Lisbon')).toExist(),
      submit(selector('form')),
      expect(text('Confirm your time zone before submitting.')).toExist(),
    );
  });

  test('sends the response once the zone is confirmed', () => {
    scene(
      { update, view },
      given(responding(seed)),
      click(label('My time zone is Europe/Lisbon')),
      submit(selector('form')),
      expect(text('Saving…')).toExist(),
      Command.resolve(SubmitResponse, Message.SucceededSubmitResponse()),
      Command.resolve(
        FetchPoll,
        Message.SucceededFetchPoll({
          slotRules: [],
          allianceName: 'Dawn',
          roster: [
            { id: 'a', name: 'Ana', responded: true },
            { id: 'b', name: 'Ben', responded: true },
          ],
          responseCount: 2,
          closed: false,
        }),
      ),
      expect(text('Your response was saved.')).toExist(),
      expect(text('2 responded')).toExist(),
    );
  });

  test('every row has two times, each an hour and a minute', () => {
    scene(
      { update, view },
      given(responding({ ...seed, showUtc: true })),
      expectAll(all.role('group', { name: 'From, time 1' })).toHaveCount(1),
      expect(label('From, time 1 · Hour')).toExist(),
      expect(label('From, time 1 · Minute')).toExist(),
      expect(label('To, time 1 · Hour')).toExist(),
      expect(label('To, time 1 · Minute')).toExist(),
    );
  });
});

describe('slot rules under the rows', () => {
  const at = (hours: number, minutes = 0): number => (hours * 60 + minutes) / 5;
  // The seed rows, in Lisbon in summer (UTC+1): 17:00 to 19:30 UTC always, 19:30 to 21:30 UTC usually.
  const disabled: SlotRuleInput = { _tag: 'Disable', from: at(17), to: at(17, 30) };
  const later: SlotRuleInput = {
    _tag: 'Note',
    from: at(20),
    to: at(20, 30),
    direction: 'later',
    time: at(22),
  };
  const earlier: SlotRuleInput = {
    _tag: 'Note',
    from: at(17, 30),
    to: at(18),
    direction: 'earlier',
    time: at(16, 30),
  };
  const withRules = (rules: ReadonlyArray<SlotRuleInput>, form = seed) =>
    pollModel({ _tag: 'Responding', entry: roster[0], form }, rules);

  test('says nothing when no rule meets the rows', () => {
    scene(
      { update, view },
      given(withRules([])),
      expect(text(/Your answer is kept/)).not.toExist(),
      expect(text(/On some days/)).not.toExist(),
    );
  });

  test('a disabled slot says the answer is kept but not being considered right now', () => {
    scene(
      { update, view },
      given(withRules([disabled])),
      expect(text('Your answer is kept, but it is not being considered right now.')).toExist(),
    );
  });

  test('each line names the start times of the hunts it is about, on the clock shown', () => {
    scene(
      { update, view },
      given(withRules([disabled, earlier])),
      // 17:00 to 17:30 UTC and 17:35 to 18:00 UTC are an hour later in Lisbon in summer.
      expect(text('Hunts starting 18:00 – 18:30:')).toExist(),
      expect(text('Hunts starting 18:35 – 19:00:')).toExist(),
      click(role('button', { name: 'Show UTC' })),
      expect(text('Hunts starting 17:00 – 17:30:')).toExist(),
    );
  });

  test('a note states its time in the player’s local time', () => {
    scene(
      { update, view },
      given(withRules([later])),
      // 22:00 UTC is 23:00 in Lisbon in summer.
      expect(text('On some days, this hunt starts later, at 23:00.')).toExist(),
    );
    scene(
      { update, view },
      given(withRules([earlier])),
      // 16:30 UTC is 17:30 in Lisbon.
      expect(text('On some days, this hunt starts earlier, at 17:30.')).toExist(),
    );
  });

  test('the UTC button shows the note’s time in UTC, and back', () => {
    scene(
      { update, view },
      given(withRules([later])),
      click(role('button', { name: 'Show UTC' })),
      expect(text('On some days, this hunt starts later, at 22:00.')).toExist(),
      click(role('button', { name: 'Show my time' })),
      expect(text('On some days, this hunt starts later, at 23:00.')).toExist(),
    );
  });

  test('the same rule lands on a different local time in winter', () => {
    const winterNow = Date.UTC(2026, 0, 15, 12, 0); // Lisbon is UTC+0
    const winter = { ...blankForm('Europe/Lisbon', winterNow), rows: seed.rows };
    scene(
      { update, view },
      given(withRules([later], winter)),
      expect(text('On some days, this hunt starts later, at 22:00.')).toExist(),
      expect(text('On some days, this hunt starts later, at 23:00.')).not.toExist(),
    );
  });

  test('the same local row meets a rule in summer and not in winter', () => {
    const winterNow = Date.UTC(2026, 0, 15, 12, 0);
    const winter = { ...blankForm('Europe/Lisbon', winterNow), rows: seed.rows };
    // 17:00 to 17:30 UTC is 18:00 to 18:30 in Lisbon in summer, but 17:00 to 17:30 in winter,
    // before the first row of the seed starts.
    scene(
      { update, view },
      given(withRules([disabled], winter)),
      expect(text('Your answer is kept, but it is not being considered right now.')).not.toExist(),
    );
    scene(
      { update, view },
      given(withRules([disabled])),
      expect(text('Your answer is kept, but it is not being considered right now.')).toExist(),
    );
  });
});

describe('slot rules under rows that meet', () => {
  test('a hunt that runs from one row into the next shows its rule under the row it starts in', () => {
    // In UTC, 20:10 to 20:40 fits in neither row alone, but the player counts for it, at Usually.
    const form = {
      ...blankForm('UTC', NOW),
      rows: [
        { from: '18:00', to: '20:30', availability: 'always' },
        { from: '20:30', to: '22:30', availability: 'usually' },
      ] as const,
    };
    scene(
      { update, view },
      given(
        pollModel({ _tag: 'Responding', entry: roster[0], form }, [
          { _tag: 'Disable', from: 242, to: 244 },
        ]),
      ),
      expect(text('Your answer is kept, but it is not being considered right now.')).toExist(),
    );
  });
});

describe('on the 12-hour clock', () => {
  const onTwelveHours = (model: Model): Model => ({ ...model, clock: 'h12' });

  /** The three selects of a time field show this time on the 12-hour clock. */
  const showsTwelveHourTime = (name: string, hour: string, minute: string, period: string) => [
    expect(label(`${name} · Hour`)).toHaveValue(hour),
    expect(label(`${name} · Minute`)).toHaveValue(minute),
    expect(label(`${name} · AM or PM`)).toHaveValue(period),
  ];

  test('a time field has an hour from 12 to 11, the minutes, and AM or PM to choose', () => {
    scene(
      { update, view },
      given(onTwelveHours(responding())),
      click(role('button', { name: '+ Add a time' })),
      expectAll(all.selector('select[aria-label="From, time 1 · Hour"] option')).toHaveCount(12),
      expectAll(all.selector('select[aria-label="From, time 1 · Minute"] option')).toHaveCount(12),
      expectAll(all.selector('select[aria-label="From, time 1 · AM or PM"] option')).toHaveCount(2),
      ...showsTwelveHourTime('From, time 1', '6', '00', 'pm'),
      ...showsTwelveHourTime('To, time 1', '8', '00', 'pm'),
    );
  });

  test('changing the hour keeps PM, and AM has to be chosen on purpose', () => {
    scene(
      { update, view },
      given(onTwelveHours(responding(seed))),
      change(label('To, time 2 · Hour'), '9'),
      ...showsTwelveHourTime('To, time 2', '9', '30', 'pm'),
      expect(text(/^6:00\sPM – 8:00\sPM \(Always\) · 8:05\sPM – 9:00\sPM \(Usually\)$/u)).toExist(),
      expect(text('Runs past midnight.')).not.toExist(),
      change(label('To, time 2 · AM or PM'), 'am'),
      ...showsTwelveHourTime('To, time 2', '9', '30', 'am'),
      expect(text('Runs past midnight.')).toExist(),
    );
  });

  test('12 AM is midnight and 12 PM is noon', () => {
    scene(
      { update, view },
      given(onTwelveHours(responding(seed))),
      change(label('From, time 1 · Hour'), '12'),
      ...showsTwelveHourTime('From, time 1', '12', '00', 'pm'),
      expect(text(/^12:00\sPM – 8:00\sPM \(Always\)/u)).toExist(),
      change(label('From, time 1 · AM or PM'), 'am'),
      ...showsTwelveHourTime('From, time 1', '12', '00', 'am'),
      expect(text(/^12:00\sAM – 8:00\sPM \(Always\)/u)).toExist(),
    );
  });

  test('the marks along the day are on the 12-hour clock', () => {
    scene(
      { update, view },
      given(onTwelveHours(responding(seed))),
      expect(text(/^6\sAM$/u)).toExist(),
      expect(text(/^6\sPM$/u)).toExist(),
      expectAll(all.text(/^12\sAM$/u)).toHaveCount(2),
    );
  });

  test('UTC is on the 24-hour clock, and the player’s own time comes back on theirs', () => {
    scene(
      { update, view },
      given(onTwelveHours(responding(seed))),
      click(role('button', { name: 'Show UTC' })),
      ...showsTime('From, time 1', '17', '00'),
      expect(label('From, time 1 · AM or PM')).not.toExist(),
      expect(text('17:00 – 19:00 (Always) · 19:05 – 21:00 (Usually)')).toExist(),
      expectAll(all.text('23:00')).toHaveCount(2),
      click(role('button', { name: 'Show my time' })),
      ...showsTwelveHourTime('From, time 1', '6', '00', 'pm'),
    );
  });

  test('a slot note states its time on the player’s clock, and in UTC on the 24-hour one', () => {
    const later: SlotRuleInput = {
      _tag: 'Note',
      from: (20 * 60) / 5,
      to: (20 * 60 + 30) / 5,
      direction: 'later',
      time: (22 * 60) / 5,
    };
    scene(
      { update, view },
      given(
        onTwelveHours(pollModel({ _tag: 'Responding', entry: roster[0], form: seed }, [later])),
      ),
      // 22:00 UTC is 11 PM in Lisbon in summer.
      expect(text(/On some days, this hunt starts later, at 11:00\sPM\./u)).toExist(),
      click(role('button', { name: 'Show UTC' })),
      expect(text(/On some days, this hunt starts later, at 22:00\./u)).toExist(),
    );
  });
});
