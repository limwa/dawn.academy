import * as Effect from 'effect/Effect';
import * as Random from 'effect/Random';
import * as Schema from 'effect/Schema';
import { describe, expect, test } from 'vitest';

import { PollCode, generatePollCode } from './PollCode.js';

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

  test.each(['abc23', 'abc2345', 'ABC234', 'abc230', 'abco34', 'abc134', 'abcl34', 'abci34', 'ab-234'])(
    'rejects %s',
    (code) => {
      expect(() => decode(code)).toThrow();
    },
  );
});
