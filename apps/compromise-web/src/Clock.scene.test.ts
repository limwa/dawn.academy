import {
  all,
  change,
  click,
  Command,
  expect,
  first,
  given,
  label,
  role,
  scene,
  selector,
  text,
} from 'foldkit/scene';
import { describe, test } from 'vitest';

import { Message, type Model, SaveClock, SaveLanguage, update, view } from './main';
import { playerResultsModel } from './results.fixture';
import { found, screens, seed } from './screens.fixture';

const responding = (model: Partial<Pick<Model, 'language' | 'clock'>> = {}): Model => ({
  ...found({ _tag: 'Responding', entry: { id: 'a', name: 'Ana', responded: false }, form: seed }),
  ...model,
});

describe('the 12/24-hour toggle', () => {
  test.each(screens)('is on the %s screen', (_name, model) => {
    scene(
      { update, view },
      given(model),
      expect(role('group', { name: 'Time format' })).toExist(),
      expect(role('button', { name: '24h' })).toHaveAttr('aria-pressed', 'true'),
      expect(role('button', { name: '12h' })).toHaveAttr('aria-pressed', 'false'),
    );
  });

  test('switches the player’s times to the 12-hour clock, keeps them, and saves the choice', () => {
    scene(
      { update, view },
      given(responding()),
      expect(label('From, time 1 · Hour')).toHaveValue('18'),
      click(role('button', { name: '12h' })),
      Command.expectExact(SaveClock({ clock: 'h12' })),
      Command.resolve(SaveClock, Message.CompletedSaveClock()),
      expect(role('button', { name: '12h' })).toHaveAttr('aria-pressed', 'true'),
      expect(label('From, time 1 · Hour')).toHaveValue('6'),
      expect(label('From, time 1 · AM or PM')).toHaveValue('pm'),
      click(role('button', { name: '24h' })),
      Command.resolve(SaveClock, Message.CompletedSaveClock()),
      expect(label('From, time 1 · Hour')).toHaveValue('18'),
      expect(label('From, time 1 · AM or PM')).not.toExist(),
    );
  });

  test('stays where it was when the language changes', () => {
    scene(
      { update, view },
      given(responding({ clock: 'h12' })),
      change(label('Language'), 'es'),
      Command.resolve(SaveLanguage, Message.CompletedSaveLanguage()),
      Command.expectNone(),
      expect(role('button', { name: '12 h' })).toHaveAttr('aria-pressed', 'true'),
      expect(label('Desde, tramo 1 · a. m. o p. m.')).toHaveValue('pm'),
    );
  });
});

describe('the results on the 12-hour clock', () => {
  const onTwelveHours = (model: Model): Model => ({ ...model, clock: 'h12' });

  test('show the player’s own time on it, with AM or PM set apart', () => {
    scene(
      { update, view },
      given(onTwelveHours(playerResultsModel())),
      // 10:00 and 20:00 UTC, at +05:30.
      expect(text(/^3:30\sPM$/u)).toExist(),
      expect(text(/^1:30\sAM$/u)).toExist(),
      expect(selector('p.text-3xl span.text-lg')).toExist(),
      expect(text(/^3:30\sPM and 1:30\sAM$/u)).toExist(),
      expect(text(/^5:30\sAM$/u)).toExist(),
    );
  });

  test('show UTC on the 24-hour clock', () => {
    scene(
      { update, view },
      given(onTwelveHours(playerResultsModel())),
      click(role('button', { name: 'Show UTC' })),
      expect(text('10:00')).toExist(),
      expect(text('20:00')).toExist(),
      expect(text(/PM/u)).not.toExist(),
    );
  });
});

describe('Arabic on the 12-hour clock', () => {
  test('names AM and PM in Arabic, and sets the AM or PM select on the left', () => {
    scene(
      { update, view },
      given(responding({ language: 'ar', clock: 'h12' })),
      expect(label('من، الفترة 1 · ص أو م')).toHaveValue('pm'),
      expect(first(all.selector('div[dir="ltr"] select'))).toHaveId('from-0-period'),
      expect(text('م')).toExist(),
      expect(text('ص')).toExist(),
    );
  });

  test('runs a range of times right to left with its marker, and 24-hour ones left to right', () => {
    scene(
      { update, view },
      given(responding({ language: 'ar', clock: 'h12' })),
      expect(selector('bdi[dir="rtl"]')).toExist(),
    );
    scene(
      { update, view },
      given(responding({ language: 'ar', clock: 'h23' })),
      expect(selector('bdi[dir="ltr"]')).toExist(),
    );
  });
});
