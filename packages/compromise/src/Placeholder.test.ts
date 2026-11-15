import { describe, expect, it } from 'vitest';

import { describeLibrary } from './Placeholder.js';

describe('Placeholder', () => {
  it('names the library it belongs to', () => {
    expect(describeLibrary()).toBe('@dawn.academy/compromise');
  });
});
