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

import { Message, type Model, SaveLanguage, update, view } from './main';
import { found, home, screens, seed } from './screens.fixture';

const inLanguage = (model: Model, language: Model['language']): Model => ({ ...model, language });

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
