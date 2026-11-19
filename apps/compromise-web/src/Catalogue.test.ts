import { describe, expect, test } from 'vitest';

import { catalogues } from './Catalogue';
import { languages } from './Language';
import type { Messages } from './Messages';

type Entry = readonly [string, string | ((...args: ReadonlyArray<never>) => string)];

const entriesOf = (messages: Messages): ReadonlyArray<Entry> => Object.entries(messages);

/** Every text a language can produce for a key, whatever the counts and values passed in. */
const renderings = (value: Entry[1]): ReadonlyArray<string> =>
  typeof value === 'string'
    ? [value]
    : Array.from({ length: 130 }, (_, count) =>
        (value as (...args: ReadonlyArray<number>) => string)(
          ...Array.from({ length: value.length }, () => count),
        ),
      );

const english = catalogues.en;

/** What a language may leave the way English has it. */
const sameEverywhere = ['pageTitle', 'utcLabel', 'pinLabel', 'currentPinLabel', 'minuteLabel'];

describe.each(languages)('the %s catalogue', (language) => {
  const messages = catalogues[language];

  test('has every key English has, and no others', () => {
    expect(Object.keys(messages).sort()).toEqual(Object.keys(english).sort());
  });

  test('never leaves a message empty, at any count', () => {
    entriesOf(messages).forEach(([key, value]) => {
      renderings(value).forEach((text) => {
        expect(text, key).toBeTypeOf('string');
        expect(text.trim(), key).not.toBe('');
      });
    });
  });

  test('uses Western digits and no other numerals', () => {
    entriesOf(messages).forEach(([key, value]) => {
      renderings(value).forEach((text) => {
        expect(text, key).not.toMatch(/[٠-٩۰-۹０-９]/u);
      });
    });
  });

  test('keeps BT1 and BT2 as the game names them', () => {
    expect(messages.huntName(1)).toBe('BT1');
    expect(messages.huntName(2)).toBe('BT2');
  });

  test('puts the count, the position and the time it is given into the sentence', () => {
    expect(messages.noteEarlier('18:05')).toContain('18:05');
    expect(messages.noteLater('04:35')).toContain('04:35');
    expect(messages.rowFrom(7)).toContain('7');
    expect(messages.removeSlotRule(12)).toContain('12');
    expect(messages.invalidPin(4, 8)).toContain('4');
    expect(messages.invalidPin(4, 8)).toContain('8');
  });

  test('says how many players there are in a form of its own language', () => {
    [0, 1, 2, 3, 5, 11, 21, 22, 100].forEach((count) => {
      const saidInWords = language === 'ar' && count < 3;
      if (!saidInWords) {
        expect(messages.onlyAtThisHunt(count)).toContain(String(count));
        expect(messages.rosterSize(count)).toContain(String(count));
      }
      expect(messages.noResponseHeading(count)).toContain(String(count));
    });
  });

  test('has a name for the language switcher', () => {
    expect(messages.languageLabel.trim()).not.toBe('');
  });

  if (language !== 'en') {
    test('is written in its own words, not copied from English', () => {
      const copied = entriesOf(messages)
        .filter(([key, value]) => typeof value === 'string' && value === (english as never)[key])
        .map(([key]) => key)
        .filter((key) => !sameEverywhere.includes(key));
      expect(copied).toEqual([]);
    });
  }
});

describe('the plural forms', () => {
  test('Russian counts 1, 2, 5 and 21 differently', () => {
    const { onlyAtThisHunt } = catalogues.ru;
    expect(new Set([1, 2, 5, 21, 22, 11].map(onlyAtThisHunt)).size).toBe(6);
    expect(onlyAtThisHunt(21).replace('21', '')).toBe(onlyAtThisHunt(1).replace('1', ''));
    expect(onlyAtThisHunt(22).replace('22', '')).toBe(onlyAtThisHunt(2).replace('2', ''));
    expect(onlyAtThisHunt(11).replace('11', '')).toBe(onlyAtThisHunt(5).replace('5', ''));
  });

  test('Ukrainian counts 1, 2, 5 and 21 differently', () => {
    const { onlyAtThisHunt } = catalogues.uk;
    expect(onlyAtThisHunt(21).replace('21', '')).toBe(onlyAtThisHunt(1).replace('1', ''));
    expect(onlyAtThisHunt(2).replace('2', '')).not.toBe(onlyAtThisHunt(5).replace('5', ''));
  });

  test('Arabic has a form for each of zero, one, two, few, many and other', () => {
    const { onlyAtThisHunt } = catalogues.ar;
    const forms = [0, 1, 2, 3, 11, 100].map((count) =>
      onlyAtThisHunt(count).replace(String(count), ''),
    );
    expect(new Set(forms).size).toBe(6);
    expect(onlyAtThisHunt(3)).toBe('3 لاعبين في هذا الصيد فقط');
    expect(onlyAtThisHunt(11)).toBe('11 لاعبًا في هذا الصيد فقط');
    expect(onlyAtThisHunt(100)).toBe('100 لاعب في هذا الصيد فقط');
  });

  test('English and French keep one and many apart', () => {
    expect(catalogues.en.onlyAtThisHunt(1)).not.toBe(
      catalogues.en.onlyAtThisHunt(2).replace('2', '1'),
    );
    expect(catalogues.fr.onlyAtThisHunt(1).replace('1', '')).not.toBe(
      catalogues.fr.onlyAtThisHunt(2).replace('2', ''),
    );
  });

  test('Indonesian and Chinese do not decline', () => {
    expect(catalogues.id.onlyAtThisHunt(1).replace('1', '')).toBe(
      catalogues.id.onlyAtThisHunt(5).replace('5', ''),
    );
    expect(catalogues.zh.onlyAtThisHunt(1).replace('1', '')).toBe(
      catalogues.zh.onlyAtThisHunt(5).replace('5', ''),
    );
  });
});

describe('Arabic sentences', () => {
  // NOTE: A time sits in first-strong isolates (U+2068 … U+2069): left to right while it is digits
  // only, right to left once it carries the Arabic AM or PM marker.
  const timeIsolate = /⁨[^⁦-⁩]*⁩/u;

  test('isolate a time inside a note', () => {
    expect(catalogues.ar.noteEarlier('18:05')).toMatch(timeIsolate);
    expect(catalogues.ar.noteLater('18:05')).toContain('⁨18:05⁩');
    expect(catalogues.ar.noteLater('6:05 م')).toContain('⁨6:05 م⁩');
  });

  test('isolate a range of times as one, ends in time order', () => {
    expect(catalogues.ar.tiedStarts('18:00', '18:20')).toContain('⁨18:00 – 18:20⁩');
  });

  test('keep BT2 from tearing away from its colon when a note follows it', () => {
    const line = catalogues.ar.huntNote('BT2', catalogues.ar.noteEarlier('18:05'));
    expect(line.startsWith('⁦BT2⁩:')).toBe(true);
  });

  test('isolate each time of an option pair', () => {
    expect(catalogues.ar.optionPair('10:00', '20:00')).toContain('⁨10:00⁩');
    expect(catalogues.ar.optionPair('10:00', '20:00')).toContain('⁨20:00⁩');
  });

  test('other languages add no invisible marks', () => {
    languages
      .filter((language) => language !== 'ar')
      .forEach((language) => {
        expect(catalogues[language].noteEarlier('18:05')).not.toMatch(/[⁦-⁩‎‏]/u);
      });
  });
});
