import { describe, expect, test } from 'vitest';

import {
  chooseClock,
  clockDirection,
  clockHour,
  clockTime,
  clockTimeParts,
  periodNames,
  periodOnTheLeft,
  type TimeStyle,
} from './Clock';
import { languages } from './Language';

const at = (hours: number, minutes = 0): number => hours * 60 + minutes;
const twelve = (language: TimeStyle['language']): TimeStyle => ({ clock: 'h12', language });
const twentyFour = (language: TimeStyle['language']): TimeStyle => ({ clock: 'h23', language });

describe('the clock a player starts on', () => {
  test('follows the region of the browser’s first language', () => {
    expect(chooseClock(undefined, ['en-US'])).toBe('h12');
    expect(chooseClock(undefined, ['en-GB'])).toBe('h23');
    expect(chooseClock(undefined, ['es-MX'])).toBe('h12');
    expect(chooseClock(undefined, ['es-ES'])).toBe('h23');
    expect(chooseClock(undefined, ['ar-EG'])).toBe('h12');
    expect(chooseClock(undefined, ['ar-MA'])).toBe('h23');
    expect(chooseClock(undefined, ['zh-TW'])).toBe('h12');
    expect(chooseClock(undefined, ['zh-CN'])).toBe('h23');
    expect(chooseClock(undefined, ['pt-PT', 'en-US'])).toBe('h23');
  });

  test('reads a bare language as its usual region does, which is why the region matters', () => {
    expect(chooseClock(undefined, ['en'])).toBe('h12');
  });

  test('honours a clock the browser states outright', () => {
    expect(chooseClock(undefined, ['en-US-u-hc-h23'])).toBe('h23');
  });

  test('is 24-hour when the browser names no language it knows', () => {
    expect(chooseClock(undefined, [])).toBe('h23');
    expect(chooseClock(undefined, ['not a tag!'])).toBe('h23');
  });

  test('is the choice saved on this device, over the browser', () => {
    expect(chooseClock('h23', ['en-US'])).toBe('h23');
    expect(chooseClock('h12', ['en-GB'])).toBe('h12');
  });

  test('ignores a saved value that is no clock', () => {
    expect(chooseClock('h99', ['en-US'])).toBe('h12');
  });
});

describe('a time of day', () => {
  test.each(languages)('is HH:MM on the 24-hour clock in %s, as it always was', (language) => {
    expect(clockTime(at(21, 5), twentyFour(language))).toBe('21:05');
    expect(clockTime(at(0), twentyFour(language))).toBe('00:00');
    expect(clockHour(at(18), twentyFour(language))).toBe('18:00');
  });

  test('is written by each language on the 12-hour clock, with Western digits', () => {
    expect(clockTime(at(21, 5), twelve('en'))).toMatch(/^9:05\sPM$/u);
    expect(clockTime(at(21, 5), twelve('es'))).toMatch(/^9:05\sp\.\sm\.$/u);
    expect(clockTime(at(21, 5), twelve('zh'))).toBe('下午9:05');
    expect(clockTime(at(21, 5), twelve('ar'))).toMatch(/^9:05\sم$/u);
  });

  test('has 12 AM for midnight and 12 PM for noon', () => {
    expect(clockTime(at(0), twelve('en'))).toMatch(/^12:00\sAM$/u);
    expect(clockTime(at(12), twelve('en'))).toMatch(/^12:00\sPM$/u);
  });

  test('wraps around the clock', () => {
    expect(clockTime(at(24, 30), twelve('en'))).toMatch(/^12:30\sAM$/u);
    expect(clockTime(at(-1, 0), twelve('en'))).toMatch(/^11:00\sPM$/u);
  });

  test('marks a whole hour along the day without its minutes, and keeps them off the hour', () => {
    expect(clockHour(at(18), twelve('en'))).toMatch(/^6\sPM$/u);
    expect(clockHour(at(5, 30), twelve('en'))).toMatch(/^5:30\sAM$/u);
  });

  test('comes apart into the AM or PM marker and the rest', () => {
    const parts = clockTimeParts(at(21, 5), twelve('en'));
    expect(parts.map(({ text }) => text).join('')).toBe(clockTime(at(21, 5), twelve('en')));
    expect(parts.filter(({ isPeriod }) => isPeriod).map(({ text }) => text)).toEqual(['PM']);
    expect(clockTimeParts(at(21, 5), twentyFour('en'))).toEqual([
      { text: '21:05', isPeriod: false },
    ]);
  });
});

describe('AM and PM', () => {
  test('are named in each language', () => {
    expect(periodNames('en')).toEqual({ am: 'AM', pm: 'PM' });
    expect(periodNames('zh')).toEqual({ am: '上午', pm: '下午' });
    expect(periodNames('ar')).toEqual({ am: 'ص', pm: 'م' });
    languages.forEach((language) => {
      const { am, pm } = periodNames(language);
      expect(am.trim(), language).not.toBe('');
      expect(pm.trim(), language).not.toBe('');
      expect(am, language).not.toBe(pm);
    });
  });

  test('sit where each language reads them, in a left-to-right row of selects', () => {
    expect(periodOnTheLeft('en')).toBe(false);
    expect(periodOnTheLeft('zh')).toBe(true);
    expect(periodOnTheLeft('ar')).toBe(true);
  });
});

describe('the direction of a time', () => {
  test('is left to right, except on the 12-hour clock of a right-to-left language', () => {
    expect(clockDirection(twentyFour('ar'))).toBe('ltr');
    expect(clockDirection(twelve('en'))).toBe('ltr');
    expect(clockDirection(twelve('ar'))).toBe('rtl');
  });
});
