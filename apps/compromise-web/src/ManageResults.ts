import { ManagementResults, PlayerResultsBody } from '@dawn.academy/compromise/Api';
import { SLOT_MINUTES, SLOTS_PER_DAY } from '@dawn.academy/compromise/Availability';
import type {
  GroupMember,
  PairSummary,
  PairView,
  ScheduleNote,
  Selected,
  SlotRange,
} from '@dawn.academy/compromise/Results';
import { Array, Schema } from 'effect';
import type { Html, HtmlBuilder } from 'foldkit/html';
import { defineTaggedUnion } from 'foldkit/schema';

import type { Messages } from './Catalogue';
import {
  clockDirection,
  clockHour,
  clockTime,
  clockTimeParts,
  type TimeStyle,
  twentyFourHour,
} from './Clock';
import { zoneLabel } from './Form';
import { formatUtcDate } from './Shared';

/**
 * The results screen, for the poll creator and for players once the poll is closed. The server
 * computes everything (see `Results` in the shared library); this file only shows it. Selecting
 * another option, and switching between UTC and the viewer's own time, happen here, in the
 * browser: the page holds every option from the one request.
 *
 * The poll creator's results hold the names in each of the four groups. A player's hold counts
 * only: the server never sends them names, so this file has none to show, and shows a count
 * where the poll creator gets a list of names.
 */

/** How the results stand on the management page. */
export const ResultsState = defineTaggedUnion({
  Loading: {},
  Loaded: {
    results: Schema.Union([ManagementResults, PlayerResultsBody]),
    /** Which of the options is on screen: 0 is the best pair. */
    selected: Schema.Number,
    /**
     * Whether times show in the viewer's own time. The poll creator starts in UTC and a player in
     * their own time: nothing moves when this flips.
     */
    showLocal: Schema.Boolean,
    /** The viewer's zone, and its offset from UTC in minutes on the day of the results. */
    deviceTimeZone: Schema.String,
    deviceOffset: Schema.Number,
  },
  /** The management key is not the poll's. */
  Refused: {},
  NoSuchPoll: {},
  Unavailable: {},
});
export type ResultsState = typeof ResultsState.Type;

/** The messages the view can send. The page that owns the state supplies them. */
export interface ResultsEvents<Message> {
  readonly selectOption: (index: number) => Message;
  readonly backToBest: Message;
  readonly toggleLocal: Message;
}

/**
 * How the results show times: in UTC on the 24-hour clock, or in the viewer's own time, shifted by
 * `offset` minutes, on the clock they read.
 */
interface ShownTimes {
  readonly offset: number;
  readonly style: TimeStyle;
}

/** The time of a slot's start as the screen shows it. */
const slotMinutes = (slot: number, shown: ShownTimes): number => slot * SLOT_MINUTES + shown.offset;

const slotTime = (slot: number, shown: ShownTimes): string =>
  clockTime(slotMinutes(slot, shown), shown.style);

/** Expected attendance is a multiple of 0.5: whole numbers show without a decimal. */
const formatCount = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

const huntStyle = {
  1: { border: 'border-t-blue-500', band: 'bg-blue-500', text: 'text-blue-700' },
  2: { border: 'border-t-fuchsia-500', band: 'bg-fuchsia-500', text: 'text-fuchsia-700' },
} as const;

const playerName = <Message>(name: string, h: HtmlBuilder<Message>): Html => h.bdi([], [name]);

const dot = <Message>(availability: 'always' | 'usually', h: HtmlBuilder<Message>): Html =>
  h.span([
    h.Class(
      `inline-block size-3 rounded-full ${availability === 'always' ? 'bg-green-600' : 'bg-amber-400'}`,
    ),
    h.AriaHidden(true),
  ]);

const huntCard = <Message>(
  hunt: 1 | 2,
  slot: number,
  count: number,
  range: SlotRange,
  shown: ShownTimes,
  showLocal: boolean,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  const tied = range.from !== range.to;
  return h.div(
    [h.Class(`flex flex-1 flex-col gap-1 border border-t-4 p-3 ${huntStyle[hunt].border}`)],
    [
      h.p([h.Class(`text-sm font-bold ${huntStyle[hunt].text}`)], [t.huntName(hunt)]),
      h.p(
        [h.Class('text-3xl font-bold'), h.Dir(clockDirection(shown.style))],
        // NOTE: The AM or PM marker is set smaller, so that 11:55 PM fits half a phone's width.
        Array.map(clockTimeParts(slotMinutes(slot, shown), shown.style), ({ text, isPeriod }) =>
          isPeriod ? h.span([h.Class('text-lg')], [text]) : text,
        ),
      ),
      h.p([h.Class('text-xs')], [showLocal ? t.yourTime : t.utcLabel]),
      h.p([h.Class('text-sm')], [t.onlyAtThisHunt(count)]),
      ...(!tied
        ? []
        : [
            h.p(
              [h.Class('text-xs')],
              [t.tiedStarts(slotTime(range.from, shown), slotTime(range.to, shown))],
            ),
          ]),
    ],
  );
};

/** The slot note of a schedule, as a line that says which hunt it is about. */
const noteLine = (
  hunt: 1 | 2,
  note: ScheduleNote | null,
  shown: ShownTimes,
  t: Messages,
): ReadonlyArray<string> =>
  note === null
    ? []
    : [
        t.huntNote(
          t.huntName(hunt),
          (note.direction === 'earlier' ? t.noteEarlier : t.noteLater)(slotTime(note.time, shown)),
        ),
      ];

const flags = <Message>(
  option: PairSummary,
  shown: ShownTimes,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  const notes = [
    ...noteLine(1, option.notes.bt1, shown, t),
    ...noteLine(2, option.notes.bt2, shown, t),
    ...(option.addsNobody.bt1 ? [t.addsNobody(t.huntName(1))] : []),
    ...(option.addsNobody.bt2 ? [t.addsNobody(t.huntName(2))] : []),
  ];
  return h.div(
    [h.Class('flex flex-col gap-2')],
    Array.map(notes, (note) =>
      h.keyed('p')(
        note,
        [h.Role('note'), h.Class('border-s-4 border-amber-400 bg-amber-50 p-2 text-sm')],
        [note],
      ),
    ),
  );
};

/** The 30 minutes of a hunt starting at `slot`, as bands that stop at midnight and carry on after it. */
const bands = (slot: number): ReadonlyArray<{ left: number; width: number }> => {
  const hunt = 30 / SLOT_MINUTES;
  const first = Math.min(hunt, SLOTS_PER_DAY - slot);
  return [
    { left: slot, width: first },
    ...(first < hunt ? [{ left: 0, width: hunt - first }] : []),
  ];
};

const percent = (cells: number): string => `${(cells / SLOTS_PER_DAY) * 100}%`;

const chartView = <Message>(
  selection: Pick<Selected, 'slots' | 'disabled'>,
  option: PairSummary,
  shown: ShownTimes,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html => {
  const tallest = Math.max(1, ...selection.slots.map(({ always, usually }) => always + usually));
  const slotCells = Array.map(selection.slots, (cell, slot) => ({ slot, ...cell }));
  const hunts = [
    { hunt: 1, slot: option.bt1 },
    { hunt: 2, slot: option.bt2 },
  ] as const;
  return h.div(
    // NOTE: The chart runs left to right in every language, and so do the times along it, unless
    // a right-to-left language writes them with its own AM or PM marker.
    [h.Class('flex flex-col gap-1'), h.Dir('ltr')],
    [
      h.div(
        [h.Class('relative h-5 text-xs font-bold')],
        Array.map(hunts, ({ hunt, slot }) =>
          h.keyed('span')(
            String(hunt),
            [
              h.Class(`absolute ${huntStyle[hunt].text}`),
              h.Style({ left: `${Math.min((slot / SLOTS_PER_DAY) * 100, 88)}%` }),
            ],
            [t.huntName(hunt)],
          ),
        ),
      ),
      h.div(
        [h.Role('img'), h.AriaLabel(t.chartLabel), h.Class('relative h-32 border-b')],
        [
          h.div(
            [
              h.Class('grid h-full'),
              h.Style({ gridTemplateColumns: `repeat(${SLOTS_PER_DAY}, minmax(0, 1fr))` }),
            ],
            Array.map(slotCells, ({ slot, always, usually }) =>
              h.keyed('div')(
                String(slot),
                [h.Class('flex flex-col-reverse')],
                [
                  h.div([
                    h.Class('bg-green-600'),
                    h.Style({ height: `${(always / tallest) * 100}%` }),
                  ]),
                  h.div([
                    h.Class('bg-amber-400'),
                    h.Style({ height: `${(usually / tallest) * 100}%` }),
                  ]),
                ],
              ),
            ),
          ),
          ...Array.flatMap(selection.disabled, (slot) => [
            h.keyed('div')(`off-${slot}`, [
              h.Class('pointer-events-none absolute inset-y-0 bg-red-500 opacity-35'),
              h.Style({ left: percent(slot), width: percent(1) }),
            ]),
          ]),
          ...Array.flatMap(hunts, ({ hunt, slot }) =>
            Array.map(bands(slot), ({ left, width }) =>
              h.keyed('div')(`band-${hunt}-${left}`, [
                h.Class(
                  `pointer-events-none absolute inset-y-0 opacity-35 ${huntStyle[hunt].band}`,
                ),
                h.Style({ left: percent(left), width: percent(width) }),
              ]),
            ),
          ),
        ],
      ),
      h.div(
        [h.Class('flex justify-between text-xs')],
        Array.map([0, 72, 144, 216, 288], (cell) =>
          h.keyed('span')(
            String(cell),
            [h.Dir(clockDirection(shown.style))],
            [clockHour(slotMinutes(cell, shown), shown.style)],
          ),
        ),
      ),
      h.p(
        [h.Class('text-xs')],
        [
          `${t.chartCaption}${Array.isReadonlyArrayNonEmpty(selection.disabled) ? ` ${t.chartDisabledCaption}` : ''}`,
        ],
      ),
    ],
  );
};

const memberList = <Message>(
  members: ReadonlyArray<GroupMember>,
  t: Messages,
  h: HtmlBuilder<Message>,
): Html =>
  h.ul(
    [h.Class('flex flex-wrap gap-2')],
    Array.map(members, ({ name, availability }) =>
      h.keyed('li')(
        name,
        [h.Class('flex items-center gap-1 rounded-full border px-2 py-1 text-sm')],
        [
          dot(availability, h),
          playerName(name, h),
          h.span(
            [h.Class('text-xs')],
            [availability === 'always' ? t.availabilityAlways : t.availabilityUsually],
          ),
        ],
      ),
    ),
  );

const nameList = <Message>(names: ReadonlyArray<string>, h: HtmlBuilder<Message>): Html =>
  h.ul(
    [h.Class('flex flex-wrap gap-2')],
    Array.map(names, (name) =>
      h.keyed('li')(
        name,
        [h.Class('rounded-full border px-2 py-1 text-sm')],
        [playerName(name, h)],
      ),
    ),
  );

const groupRow = <Message>(
  key: string,
  label: string,
  count: number,
  body: Html,
  h: HtmlBuilder<Message>,
): Html =>
  h.keyed('details')(
    key,
    [h.Class('border p-2')],
    [
      h.summary(
        [h.Class('flex cursor-pointer justify-between gap-2')],
        [h.strong([], [label]), h.span([], [String(count)])],
      ),
      h.div([h.Class('pt-2')], [body]),
    ],
  );

/** A group a player sees: its label and how many are in it, with nothing to open. */
const countRow = <Message>(
  key: string,
  label: string,
  count: number,
  h: HtmlBuilder<Message>,
): Html =>
  h.keyed('div')(
    key,
    [h.Class('flex justify-between gap-2 border p-2')],
    [h.strong([], [label]), h.span([], [String(count)])],
  );

/** Whether an option carries the names of its groups: the poll creator's does, a player's cannot. */
const hasNames = (option: PairSummary): option is PairView => 'groups' in option;

const groupsView = <Message>(option: PairSummary, t: Messages, h: HtmlBuilder<Message>): Html =>
  hasNames(option)
    ? h.div(
        [h.Class('flex flex-col gap-2')],
        [
          h.div(
            [h.Class('flex flex-wrap gap-3 text-xs')],
            [
              h.span(
                [h.Class('flex items-center gap-1')],
                [dot('always', h), t.availabilityAlways],
              ),
              h.span(
                [h.Class('flex items-center gap-1')],
                [dot('usually', h), t.usuallyCountsHalf],
              ),
            ],
          ),
          groupRow(
            'bt1',
            t.groupOnly(t.huntName(1)),
            option.counts.bt1Only,
            memberList(option.groups.bt1Only, t, h),
            h,
          ),
          groupRow(
            'bt2',
            t.groupOnly(t.huntName(2)),
            option.counts.bt2Only,
            memberList(option.groups.bt2Only, t, h),
            h,
          ),
          groupRow(
            'either',
            t.groupEither,
            option.counts.flexible,
            memberList(option.groups.flexible, t, h),
            h,
          ),
          groupRow(
            'neither',
            t.groupNeither,
            option.counts.neither,
            nameList(option.groups.neither, h),
            h,
          ),
        ],
      )
    : h.div(
        [h.Class('flex flex-col gap-2')],
        [
          countRow('bt1', t.groupOnly(t.huntName(1)), option.counts.bt1Only, h),
          countRow('bt2', t.groupOnly(t.huntName(2)), option.counts.bt2Only, h),
          countRow('either', t.groupEither, option.counts.flexible, h),
          countRow('neither', t.groupNeither, option.counts.neither, h),
        ],
      );

const optionsView = <Message>(
  options: ReadonlyArray<PairSummary>,
  selected: number,
  shown: ShownTimes,
  t: Messages,
  h: HtmlBuilder<Message>,
  events: ResultsEvents<Message>,
): Html =>
  h.ul(
    [h.Class('flex flex-col gap-2')],
    Array.map(options, (option, index) =>
      h.keyed('li')(
        `${option.bt1}-${option.bt2}`,
        [],
        [
          h.button(
            [
              h.Type('button'),
              h.AriaPressed(index === selected ? 'true' : 'false'),
              h.Class(
                `flex w-full items-center justify-between gap-2 p-2 text-start ${index === selected ? 'border-2 border-black' : 'border'}`,
              ),
              h.OnClick(events.selectOption(index)),
            ],
            [
              h.strong(
                [h.Dir(clockDirection(shown.style))],
                [t.optionPair(slotTime(option.bt1, shown), slotTime(option.bt2, shown))],
              ),
              h.span(
                [h.Class('text-sm')],
                [
                  `${formatCount(option.attendance)} · ${
                    index === 0 ? t.optionBest : t.optionBelow(formatCount(option.belowBest))
                  }`,
                ],
              ),
            ],
          ),
        ],
      ),
    ),
  );

const loadedView = <Message>(
  state: ResultsState & { _tag: 'Loaded' },
  style: TimeStyle,
  t: Messages,
  h: HtmlBuilder<Message>,
  events: ResultsEvents<Message>,
): Html => {
  const { results, selected, showLocal, deviceTimeZone, deviceOffset } = state;
  const shown: ShownTimes = showLocal
    ? { offset: deviceOffset, style }
    : { offset: 0, style: twentyFourHour(style) };
  const header = h.div(
    [h.Class('flex flex-col gap-2 border-b pb-3')],
    [
      h.p([h.Class('font-semibold'), h.Dir('auto')], [results.allianceName]),
      h.div(
        [h.Class('flex items-center justify-between gap-2')],
        [
          h.p([], [t.timesIn(showLocal ? zoneLabel(deviceTimeZone) : t.utcLabel)]),
          h.button(
            [h.Type('button'), h.Class('border px-3 py-1'), h.OnClick(events.toggleLocal)],
            [showLocal ? t.showUtc : t.showMyTime],
          ),
        ],
      ),
    ],
  );
  const responded = h.p(
    [h.Class('text-sm')],
    [t.respondedOfRoster(results.responseCount, results.rosterSize)],
  );
  const noResponse = Array.isReadonlyArrayEmpty(results.noResponse)
    ? []
    : [
        h.section(
          [h.Class('flex flex-col gap-2')],
          [
            h.h2(
              [h.Class('text-sm font-bold uppercase')],
              [t.noResponseHeading(results.noResponse.length)],
            ),
            nameList(results.noResponse, h),
          ],
        ),
      ];

  const { selection } = results;
  const option = selection?.options[selected] ?? selection?.options[0];
  if (selection === null || option === undefined) {
    return h.div(
      [h.Class('flex flex-col gap-4')],
      [
        header,
        // NOTE: With every slot disabled there is no schedule to select, though players did respond.
        h.p([], [results.responseCount === 0 ? t.noResultYet : t.noValidPair]),
        responded,
        ...noResponse,
      ],
    );
  }

  const isBest = selection.options[0] === option;
  const validUntil =
    results.validUntil === null
      ? []
      : [
          h.p(
            [h.Class('text-sm')],
            [t.validUntil(formatUtcDate(Date.parse(results.validUntil), style.language))],
          ),
        ];

  return h.div(
    [h.Class('flex flex-col gap-4')],
    [
      header,
      ...(isBest
        ? []
        : [
            h.button(
              [h.Type('button'), h.Class('self-start underline'), h.OnClick(events.backToBest)],
              [t.backToBest],
            ),
          ]),
      h.h2(
        [h.Class('text-sm font-bold uppercase')],
        [isBest ? t.bestHeading : t.alternativeHeading],
      ),
      h.div(
        [h.Class('flex gap-3')],
        [
          huntCard(1, option.bt1, option.counts.bt1Only, option.ties.bt1, shown, showLocal, t, h),
          huntCard(2, option.bt2, option.counts.bt2Only, option.ties.bt2, shown, showLocal, t, h),
        ],
      ),
      h.div(
        [h.Class('flex flex-col gap-1')],
        [
          h.p(
            [],
            [
              h.strong([h.Class('text-2xl')], [formatCount(option.attendance)]),
              ` ${t.expectedAttendance} · ${t.canJoinEither(option.counts.flexible)}`,
            ],
          ),
          responded,
          ...validUntil,
        ],
      ),
      flags(option, shown, t, h),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-sm font-bold uppercase')], [t.chartHeading]),
          chartView(selection, option, shown, t, h),
        ],
      ),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-sm font-bold uppercase')], [t.whoCanComeHeading]),
          groupsView(option, t, h),
        ],
      ),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-sm font-bold uppercase')], [t.otherOptionsHeading]),
          optionsView(selection.options, selected, shown, t, h, events),
        ],
      ),
      ...noResponse,
    ],
  );
};

/** The results screen, in whatever state the load is in. */
export const resultsView = <Message>(
  state: ResultsState,
  style: TimeStyle,
  t: Messages,
  h: HtmlBuilder<Message>,
  events: ResultsEvents<Message>,
): Html =>
  ResultsState.match(state, {
    Loading: () => h.p([], [t.loading]),
    Loaded: (loaded) => loadedView(loaded, style, t, h, events),
    Refused: () => h.p([h.Role('alert')], [t.manageKeyRefused]),
    NoSuchPoll: () => h.p([h.Role('alert')], [t.noSuchPoll]),
    Unavailable: () => h.p([h.Role('alert')], [t.resultsUnavailable]),
  });
