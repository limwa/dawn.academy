import { blankForm } from './Form';
import type { Model } from './main';
import { playerResultsModel, resultsModel } from './results.fixture';

const origin = 'https://compromise.dawn.academy';
const NOW = Date.UTC(2026, 6, 1, 12, 0);

export const home: Model = {
  language: 'en',
  clock: 'h23',
  origin,
  page: {
    _tag: 'Home',
    allianceName: '',
    roster: '',
    pin: '',
    slotRules: [],
    creation: { _tag: 'Editing' },
  },
};

export const lookup = (state: object): Model => ({
  language: 'en',
  clock: 'h23',
  origin,
  page: { _tag: 'Poll', code: 'abc234', lookup: state as never },
});

export const found = (step: object): Model =>
  lookup({
    _tag: 'Found',
    allianceName: 'Dawn',
    roster: [{ id: 'a', name: 'Ana', responded: false }],
    responseCount: 0,
    closed: false,
    slotRules: [],
    search: '',
    pin: '1234',
    step,
    results: { _tag: 'Loading' },
  });

export const seed = {
  ...blankForm('Europe/Lisbon', NOW),
  rows: [{ from: '18:00', to: '20:30', availability: 'always' }] as const,
};

/** Every screen the app has, each in English. */
export const screens: ReadonlyArray<readonly [string, Model]> = [
  ['create', home],
  [
    'created links',
    {
      ...home,
      page: {
        ...(home.page as object),
        creation: { _tag: 'Created', code: 'abc234', managementKey: 'k' },
      } as never,
    },
  ],
  ['PIN prompt', lookup({ _tag: 'AskingPin', pin: '', notice: 'None' })],
  ['roster picker', found({ _tag: 'Picking', saved: false })],
  [
    'input',
    found({
      _tag: 'Responding',
      entry: { id: 'a', name: 'Ana', responded: false },
      form: blankForm('Europe/Lisbon', NOW),
    }),
  ],
  ['closed results', playerResultsModel()],
  ['management', resultsModel()],
  ['not found', { language: 'en', clock: 'h23', origin, page: { _tag: 'NotFound', path: '/x' } }],
  ['privacy', { language: 'en', clock: 'h23', origin, page: { _tag: 'Privacy' } }],
];
