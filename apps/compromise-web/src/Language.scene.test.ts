import {
  all,
  change,
  Command,
  expect,
  expectAll,
  given,
  label,
  role,
  scene,
  selector,
  text,
} from 'foldkit/scene';
import { describe, test } from 'vitest';

import { blankForm, formFromStored } from './Form';
import { Message, type Model, SaveLanguage, update, view } from './main';
import { playerResultsModel, resultsModel } from './results.fixture';

const origin = 'https://compromise.dawn.academy';
const NOW = Date.UTC(2026, 6, 1, 12, 0);

const inLanguage = (model: Model, language: Model['language']): Model => ({ ...model, language });

const home: Model = {
  language: 'en',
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

const lookup = (state: object): Model => ({
  language: 'en',
  origin,
  page: { _tag: 'Poll', code: 'abc234', lookup: state as never },
});

const found = (step: object): Model =>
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

const seed = formFromStored(
  {
    rows: [{ from: '18:00', to: '20:30', level: 'always' }],
    timeZone: 'Europe/Lisbon',
  },
  'Europe/Lisbon',
  NOW,
);

const screens: ReadonlyArray<readonly [string, Model]> = [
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
  ['not found', { language: 'en', origin, page: { _tag: 'NotFound', path: '/x' } }],
];

describe('the language switcher', () => {
  test.each(screens)('is on the %s screen', (_name, model) => {
    scene({ update, view }, given(model), expect(label('Language')).toExist());
  });

  test('switches the whole screen and saves the choice', () => {
    scene(
      { update, view },
      given(home),
      expect(role('heading', { name: 'Create a poll' })).toExist(),
      change(label('Language'), 'ru'),
      Command.resolve(SaveLanguage, Message.CompletedSaveLanguage()),
      expect(role('heading', { name: 'Создать опрос' })).toExist(),
      expect(label('Язык')).toExist(),
    );
  });

  test('names every language in its own words', () => {
    scene(
      { update, view },
      given(home),
      expectAll(all.selector('#language option')).toHaveCount(8),
      expect(text('العربية')).toExist(),
      expect(text('Українська')).toExist(),
      expect(text('简体中文')).toExist(),
    );
  });
});

describe('right-to-left', () => {
  test('a time range in the sentence of what the player counts for stays left to right', () => {
    scene(
      { update, view },
      given(
        inLanguage(
          found({
            _tag: 'Responding',
            entry: { id: 'a', name: 'Ana', responded: false },
            form: seed,
          }),
          'ar',
        ),
      ),
      expect(selector('bdi[dir="ltr"]')).toExist(),
      expect(text('18:00 – 20:00')).toExist(),
    );
  });

  test('a player name stays its own isolated element in Arabic', () => {
    scene(
      { update, view },
      given(inLanguage(found({ _tag: 'Picking', saved: false }), 'ar')),
      expect(selector('bdi')).toExist(),
    );
  });
});
