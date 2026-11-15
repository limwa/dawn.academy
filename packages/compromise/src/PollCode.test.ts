import * as Effect from 'effect/Effect';
import * as Random from 'effect/Random';
import * as Schema from 'effect/Schema';
import { describe, expect, test } from 'vitest';

import { NoFreePollCode, PollCode, claimFreshPollCode, generatePollCode } from './PollCode.js';

const generateMany = (count: number) =>
  Effect.runSync(
    Effect.all(
      Array.from({ length: count }, () => generatePollCode),
      { concurrency: 1 },
    ).pipe(Random.withSeed('poll-codes')),
  );

describe('generatePollCode', () => {
  test('is 6 characters from lowercase letters and digits, without 0, o, 1, l and i', () => {
    for (const code of generateMany(500)) {
      expect(code).toMatch(/^[a-hj-km-np-z2-9]{6}$/);
    }
  });

  test('eventually uses every allowed character', () => {
    const seen = new Set(generateMany(2000).join(''));
    expect([...seen].toSorted().join('')).toBe('23456789abcdefghjkmnpqrstuvwxyz');
  });

  test('does not always produce the same code', () => {
    expect(new Set(generateMany(50)).size).toBeGreaterThan(40);
  });
});

describe('PollCode', () => {
  const decode = Schema.decodeUnknownSync(PollCode);

  test('accepts a well-formed code', () => {
    expect(decode('abc234')).toBe('abc234');
  });

  test.each([
    'abc23',
    'abc2345',
    'ABC234',
    'abc230',
    'abco34',
    'abc134',
    'abcl34',
    'abci34',
    'ab-234',
  ])('rejects %s', (code) => {
    expect(() => decode(code)).toThrow();
  });
});

describe('claimFreshPollCode', () => {
  test('retries with a new code when the code is already in use', async () => {
    const tried: Array<string> = [];
    const claimed = await Effect.runPromise(
      claimFreshPollCode((code) =>
        Effect.sync(() => {
          tried.push(code);
          return tried.length === 3;
        }),
      ).pipe(Random.withSeed('collisions')),
    );

    expect(tried).toHaveLength(3);
    expect(new Set(tried).size).toBe(3);
    expect(claimed).toBe(tried[2]);
  });

  test('gives up with NoFreePollCode after the allowed attempts', async () => {
    let attempts = 0;
    const error = await Effect.runPromise(
      claimFreshPollCode(
        () =>
          Effect.sync(() => {
            attempts += 1;
            return false;
          }),
        4,
      ).pipe(Effect.flip),
    );

    expect(attempts).toBe(4);
    expect(error).toBeInstanceOf(NoFreePollCode);
  });
});
