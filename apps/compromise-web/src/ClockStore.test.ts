import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { saveClock, startingClock } from './ClockStore';

const run = <A>(effect: Effect.Effect<A>) => Effect.runPromise(effect);

const browserSpeaks = (...tags: ReadonlyArray<string>) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(tags);
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the clock the app starts on', () => {
  test('is the browser language’s when nothing was chosen before', async () => {
    browserSpeaks('en-US');
    expect(await run(startingClock)).toBe('h12');
    browserSpeaks('en-GB');
    expect(await run(startingClock)).toBe('h23');
  });

  test('is the choice remembered on this device, over the browser', async () => {
    browserSpeaks('en-US');
    await run(saveClock('h23'));
    expect(await run(startingClock)).toBe('h23');
  });

  test('ignores a remembered value that is no clock', async () => {
    browserSpeaks('en-US');
    localStorage.setItem('compromise.clock', JSON.stringify('h99'));
    expect(await run(startingClock)).toBe('h12');
  });

  test('a browser that refuses storage still starts on its language’s clock', async () => {
    browserSpeaks('es-MX');
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('storage is blocked');
      },
    });
    try {
      await run(saveClock('h23'));
      expect(await run(startingClock)).toBe('h12');
    } finally {
      if (original) {
        Object.defineProperty(globalThis, 'localStorage', original);
      }
    }
  });
});
