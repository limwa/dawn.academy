import { describe, expect, test } from 'vitest';

import { languages } from './Language';
import { formatUtcDate } from './Shared';

const day = Date.UTC(2026, 9, 25, 1, 0);

describe('a date in UTC', () => {
  test.each(languages)(
    'is written in %s with Western digits and the Gregorian calendar',
    (language) => {
      const text = formatUtcDate(day, language);
      expect(text).toContain('2026');
      expect(text).toContain('25');
      expect(text).not.toMatch(/[٠-٩۰-۹０-９]/u);
    },
  );

  test('uses the words of the language for the month', () => {
    expect(formatUtcDate(day, 'en')).toBe('October 25, 2026');
    expect(formatUtcDate(day, 'es')).toContain('octubre');
    expect(formatUtcDate(day, 'ar')).toContain('أكتوبر');
    expect(formatUtcDate(day, 'ru')).toContain('октября');
  });

  test('is the UTC day, whatever zone the device is in', () => {
    expect(formatUtcDate(Date.UTC(2026, 9, 25, 23, 59), 'en')).toBe('October 25, 2026');
  });
});
