import { describe, expect, test } from 'vitest';

import { deletesAt, expiryMillis } from './Expiry.ts';

describe('when a poll deletes itself', () => {
  test('180 days after the last activity', () => {
    expect(expiryMillis).toBe(180 * 24 * 60 * 60 * 1000);
    expect(deletesAt(Date.UTC(2026, 0, 1))).toBe(Date.UTC(2026, 5, 30));
  });
});
