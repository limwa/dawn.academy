import { describe, expect, test } from 'vitest';

import {
  chooseLanguage,
  directionOf,
  htmlLangOf,
  languages,
  pluralCategories,
  pluralize,
} from './Language';

describe('the languages the app is written in', () => {
  test('are the eight of the spec, English first', () => {
    expect(languages).toEqual(['en', 'es', 'id', 'zh', 'ar', 'fr', 'ru', 'uk']);
  });

  test('only Arabic runs right to left', () => {
    expect(languages.filter((language) => directionOf(language) === 'Rtl')).toEqual(['ar']);
  });

  test('Chinese is announced as Simplified', () => {
    expect(htmlLangOf('zh')).toBe('zh-Hans');
    expect(htmlLangOf('uk')).toBe('uk');
  });
});

describe('choosing the language to start in', () => {
  test('a saved choice beats the phone', () => {
    expect(chooseLanguage('fr', ['ru-RU', 'en'])).toBe('fr');
  });

  test('ignores a saved choice the app does not know', () => {
    expect(chooseLanguage('klingon', ['es-MX'])).toBe('es');
  });

  test('takes the first phone language the app is written in', () => {
    expect(chooseLanguage(undefined, ['de-DE', 'uk-UA', 'en'])).toBe('uk');
  });

  test('matches a regional variant on its language', () => {
    expect(chooseLanguage(undefined, ['ar-EG'])).toBe('ar');
    expect(chooseLanguage(undefined, ['pt-BR', 'id-ID'])).toBe('id');
  });

  test('every Chinese variant reads Simplified Chinese', () => {
    expect(chooseLanguage(undefined, ['zh-Hans-CN'])).toBe('zh');
    expect(chooseLanguage(undefined, ['zh-TW'])).toBe('zh');
  });

  test('falls back to English', () => {
    expect(chooseLanguage(undefined, [])).toBe('en');
    expect(chooseLanguage(undefined, ['de', 'ja'])).toBe('en');
  });
});

describe('plural forms', () => {
  test.each(languages)('%s asks for exactly the forms the platform says it has', (language) => {
    const platform = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
    expect([...pluralCategories[language]].sort()).toEqual([...platform].sort());
  });

  test('Arabic has six forms, Russian and Ukrainian four', () => {
    expect(pluralCategories.ar).toHaveLength(6);
    expect(pluralCategories.ru).toHaveLength(4);
    expect(pluralCategories.uk).toHaveLength(4);
  });

  test('picks the form of the language for a count', () => {
    const forms = { one: 'one', few: 'few', many: 'many', other: 'other' };
    expect(pluralize('ru', 1, forms)).toBe('one');
    expect(pluralize('ru', 3, forms)).toBe('few');
    expect(pluralize('ru', 11, forms)).toBe('many');
    expect(pluralize('ru', 21, forms)).toBe('one');
  });

  test('Arabic uses its zero, two and few forms', () => {
    const forms = { zero: '0', one: '1', two: '2', few: 'few', many: 'many', other: 'other' };
    expect(pluralize('ar', 0, forms)).toBe('0');
    expect(pluralize('ar', 2, forms)).toBe('2');
    expect(pluralize('ar', 7, forms)).toBe('few');
    expect(pluralize('ar', 40, forms)).toBe('many');
    expect(pluralize('ar', 100, forms)).toBe('other');
  });
});
