import type { ManagementResults, PlayerResultsBody } from '@dawn.academy/compromise/Api';
import { forPlayers, type PairView } from '@dawn.academy/compromise/Results';

import type { Model } from './main';
import { init as initManage } from './Manage';

const slot = (hours: number, minutes = 0): number => (hours * 60 + minutes) / 5;

const option = (overrides: Partial<PairView> = {}): PairView => ({
  bt1: slot(10),
  bt2: slot(20),
  attendance: 2.5,
  always: 2,
  belowBest: 0,
  ties: {
    bt1: { from: slot(10), to: slot(10, 20) },
    bt2: { from: slot(20), to: slot(20) },
  },
  counts: { bt1Only: 2, bt2Only: 1, flexible: 0, neither: 1 },
  addsNobody: { bt1: false, bt2: false },
  notes: { bt1: null, bt2: null },
  groups: {
    bt1Only: [
      { name: 'Ana', availability: 'always' },
      { name: 'Ben', availability: 'usually' },
    ],
    bt2Only: [{ name: 'Cy', availability: 'always' }],
    flexible: [],
    neither: ['Dee'],
  },
  ...overrides,
});

/** Results for a poll of five names, one of whom has not responded. */
export const sampleResults: ManagementResults = {
  allianceName: 'Dawn',
  date: '2026-07-01',
  rosterSize: 5,
  responseCount: 4,
  validUntil: '2026-10-25T01:00:00.000Z',
  noResponse: ['Eve'],
  selection: {
    slots: Array.from({ length: 288 }, (_, i) => ({
      always: i >= slot(10) && i <= slot(11, 30) ? 2 : 0,
      usually: i >= slot(10) && i <= slot(11, 30) ? 1 : 0,
    })),
    disabled: [],
    options: [option(), option({ bt1: slot(11), bt2: slot(21), attendance: 2, belowBest: 0.5 })],
  },
};

export const resultsModel = (results: ManagementResults = sampleResults): Model => ({
  language: 'en',
  clock: 'h23',
  origin: 'https://compromise.dawn.academy',
  page: {
    _tag: 'Manage',
    code: 'abc234',
    key: 's3cret',
    manage: initManage('abc234', 's3cret').model,
    results: {
      _tag: 'Loaded',
      results,
      selected: 0,
      showLocal: false,
      deviceTimeZone: 'Asia/Kolkata',
      deviceOffset: 330,
    },
  },
});

/** What the server sends players: `sampleResults` without the names of those who responded. */
export const samplePlayerResults: PlayerResultsBody = {
  allianceName: sampleResults.allianceName,
  ...forPlayers(sampleResults),
};

/** A closed poll a player has entered the PIN of, with the results loaded: local time first. */
export const playerResultsModel = (
  results: PlayerResultsBody = samplePlayerResults,
  overrides: { showLocal?: boolean } = {},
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
      roster: [
        { id: 'a', name: 'Ana', responded: true },
        { id: 'e', name: 'Eve', responded: false },
      ],
      responseCount: 4,
      closed: true,
      slotRules: [],
      search: '',
      pin: '1234',
      step: { _tag: 'Picking', saved: false },
      results: {
        _tag: 'Loaded',
        results,
        selected: 0,
        showLocal: overrides.showLocal ?? true,
        deviceTimeZone: 'Asia/Kolkata',
        deviceOffset: 330,
      },
    },
  },
});
