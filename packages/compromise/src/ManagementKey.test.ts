import { describe, expect, test } from 'vitest';

import { generateManagementKey, hashManagementKey } from './ManagementKey.js';

describe('management key', () => {
  test('is long, URL-safe and different every time', async () => {
    const keys = await Promise.all(Array.from({ length: 20 }, () => generateManagementKey()));
    for (const key of keys) {
      expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
    expect(new Set(keys).size).toBe(20);
  });

  test('hashes to a stable hex digest that is not the key itself', async () => {
    // SHA-256 of "abc", a published test vector.
    expect(await hashManagementKey('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  test('different keys hash differently', async () => {
    expect(await hashManagementKey('a')).not.toBe(await hashManagementKey('b'));
  });
});
