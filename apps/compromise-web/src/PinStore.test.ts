import { Effect } from 'effect';
import { beforeEach, describe, expect, test } from 'vitest';

import { forgetPin, readPin, savePin } from './PinStore';

const run = <A>(effect: Effect.Effect<A>) => Effect.runPromise(effect);

beforeEach(() => {
  localStorage.clear();
});

describe('the PIN the browser remembers', () => {
  test('is remembered per poll', async () => {
    await run(savePin('abc234', '1234'));
    expect(await run(readPin('abc234'))).toBe('1234');
    expect(await run(readPin('xyz789'))).toBeUndefined();
  });

  test('can be forgotten, leaving other polls alone', async () => {
    await run(savePin('abc234', '1234'));
    await run(savePin('xyz789', '5678'));
    await run(forgetPin('abc234'));
    expect(await run(readPin('abc234'))).toBeUndefined();
    expect(await run(readPin('xyz789'))).toBe('5678');
  });

  test('a browser that refuses storage is the same as one that remembers nothing', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('storage is blocked');
      },
    });
    try {
      await run(savePin('abc234', '1234'));
      expect(await run(readPin('abc234'))).toBeUndefined();
      await run(forgetPin('abc234'));
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
    }
  });
});
