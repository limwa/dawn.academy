import { all, expect, expectAll, given, role, scene, selector, text } from 'foldkit/scene';
import { describe, test } from 'vitest';

import { languages } from './Language';
import { type Model, update, view } from './main';
import { found, home, lookup, screens } from './screens.fixture';

const privacy: Model = {
  language: 'en',
  clock: 'h23',
  origin: home.origin,
  page: { _tag: 'Privacy' },
};
const inLanguage = (model: Model, language: Model['language']): Model => ({ ...model, language });

describe('the link to the privacy page', () => {
  test.each(screens)('is on the %s screen, whatever the PIN state', (_name, model) => {
    scene(
      { update, view },
      given(model),
      expect(role('link', { name: 'Privacy' })).toExist(),
      expect(selector('a[href="/privacy"]')).toExist(),
    );
  });

  test('is on the PIN prompt and the creation screen without a PIN', () => {
    scene(
      { update, view },
      given(lookup({ _tag: 'AskingPin', pin: '', notice: 'None' })),
      expect(selector('a[href="/privacy"]')).toExist(),
    );
    scene({ update, view }, given(home), expect(selector('a[href="/privacy"]')).toExist());
  });

  test.each(languages)('is on the roster picker in %s', (language) => {
    scene(
      { update, view },
      given(inLanguage(found({ _tag: 'Picking', saved: false }), language)),
      expect(selector('a[href="/privacy"]')).toExist(),
    );
  });
});

describe('the privacy page', () => {
  test('says what is stored', () => {
    scene(
      { update, view },
      given(privacy),
      expect(role('heading', { level: 1, name: 'Privacy' })).toExist(),
      expect(role('heading', { name: 'What is stored' })).toExist(),
      expect(text(/availability/)).toExist(),
      expect(text(/time zone/)).toExist(),
      expect(text(/alliance name/)).toExist(),
    );
  });

  test('says who can see it', () => {
    scene(
      { update, view },
      given(privacy),
      expect(role('heading', { name: 'Who can see it' })).toExist(),
      expect(text(/poll creator/)).toExist(),
      expect(text(/PIN/)).toExist(),
    );
  });

  test('says when it is deleted, in days', () => {
    scene(
      { update, view },
      given(privacy),
      expect(role('heading', { name: 'When it is deleted' })).toExist(),
      expect(text(/180 days/)).toExist(),
    );
  });

  test('says how to get something removed, with a mailto link that stays left to right', () => {
    scene(
      { update, view },
      given(privacy),
      expect(role('heading', { name: 'Getting something removed' })).toExist(),
      expect(selector('a[href="mailto:privacy@dawn.academy"][dir="ltr"]')).toExist(),
    );
  });

  test('says there is no analytics or tracking, that addresses are not stored and what the browser keeps', () => {
    scene(
      { update, view },
      given(privacy),
      expect(role('heading', { name: 'What it does not do' })).toExist(),
      expect(text(/no analytics/i)).toExist(),
      expect(text(/never stored/)).toExist(),
      expect(text(/only your choices of language and of 12- or 24-hour clock/)).toExist(),
    );
  });

  test.each(languages)('is there in %s, with every section and the address', (language) => {
    scene(
      { update, view },
      given(inLanguage(privacy, language)),
      expectAll(all.selector('main h1')).toHaveCount(1),
      expectAll(all.selector('main h2')).toHaveCount(5),
      expect(selector('a[href="mailto:privacy@dawn.academy"]')).toExist(),
    );
  });
});
