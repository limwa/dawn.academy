import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { saveLanguage, startingLanguage } from './LanguageStore';

const run = <A>(effect: Effect.Effect<A>) => Effect.runPromise(effect);

const phoneSpeaks = (...tags: ReadonlyArray<string>) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(tags);
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the language the app starts in', () => {
  test('is the phone’s language when nothing was chosen before', async () => {
    phoneSpeaks('uk-UA', 'en-GB');
    expect(await run(startingLanguage)).toEqual({ language: 'uk' });
  });

  test('falls back to English when the phone speaks nothing the app does', async () => {
    phoneSpeaks('ja-JP');
    expect(await run(startingLanguage)).toEqual({ language: 'en' });
  });

  test('is the choice remembered on this device, over the phone', async () => {
    phoneSpeaks('uk-UA');
    await run(saveLanguage('ar'));
    expect(await run(startingLanguage)).toEqual({ language: 'ar' });
  });

  test('ignores a remembered language the app does not have', async () => {
    phoneSpeaks('fr-CA');
    localStorage.setItem('compromise.language', JSON.stringify('tlh'));
    expect(await run(startingLanguage)).toEqual({ language: 'fr' });
  });

  test('a browser that refuses storage still starts in the phone’s language', async () => {
    phoneSpeaks('id-ID');
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('storage is blocked');
      },
    });
    try {
      await run(saveLanguage('ru'));
      expect(await run(startingLanguage)).toEqual({ language: 'id' });
    } finally {
      if (original) {
        Object.defineProperty(globalThis, 'localStorage', original);
      }
    }
  });
});
