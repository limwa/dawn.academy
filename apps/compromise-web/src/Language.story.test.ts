import { Option } from 'effect';
import { type HtmlBuilder, inertHtml } from 'foldkit/html';
import { Command, given, message, model, story } from 'foldkit/story';
import type { Url } from 'foldkit/url';
import { describe, expect, test } from 'vitest';

import { catalogues } from './Catalogue';
import { directionOf, languages } from './Language';
import { init, Message, type Model, ReadStoredPin, SaveLanguage, update, view } from './main';

const homeUrl: Url = {
  protocol: 'https:',
  host: 'compromise.dawn.academy',
  port: Option.none(),
  pathname: '/',
  search: Option.none(),
  hash: Option.none(),
};

const pollUrl: Url = { ...homeUrl, pathname: '/poll/abc234' };

const homeIn = (language: Model['language']): Model =>
  init({ language, clock: 'h23' }, homeUrl).model;

describe('starting the app', () => {
  test('opens in the language it is told to start in', () => {
    expect(homeIn('ru').language).toBe('ru');
    expect(init({ language: 'zh', clock: 'h23' }, pollUrl).model.language).toBe('zh');
  });
});

describe('choosing a language', () => {
  test('switches every text at once and saves the choice on the device', () => {
    story(
      update,
      given(homeIn('en')),
      message(Message.SelectedLanguage({ language: 'ar' })),
      Command.expectExact(SaveLanguage),
      Command.resolve(SaveLanguage, Message.CompletedSaveLanguage()),
      model((current) => {
        expect(current.language).toBe('ar');
      }),
    );
  });

  test('keeps the language when the page changes', () => {
    story(
      update,
      given(homeIn('uk')),
      message(Message.ChangedUrl({ url: pollUrl })),
      Command.resolve(ReadStoredPin, Message.CompletedReadStoredPin({ maybePin: Option.none() })),
      model((current) => {
        expect(current.language).toBe('uk');
      }),
    );
  });
});

describe('the page', () => {
  test.each(languages)('declares %s and the direction of %s from the Model', (language) => {
    const document = view(homeIn(language), inertHtml as unknown as HtmlBuilder<Message>);
    expect(document.lang).toBe(language === 'zh' ? 'zh-Hans' : language);
    expect(document.dir).toBe(directionOf(language));
    expect(document.dir).toBe(language === 'ar' ? 'Rtl' : 'Ltr');
    expect(document.title).toBe(catalogues[language].pageTitle);
  });
});
