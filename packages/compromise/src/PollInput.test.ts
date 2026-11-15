import { describe, expect, test } from 'vitest';

import {
  validatePollInput,
  validateRosterName,
  validateSettings,
  type PollInput,
} from './PollInput.js';

const valid: PollInput = { allianceName: 'Dawn', roster: 'Ana\nBen', pin: '1234' };

const problemsOf = (input: Partial<PollInput>) => {
  const result = validatePollInput({ ...valid, ...input });
  return result._tag === 'Invalid' ? result.problems : [];
};

describe('validatePollInput', () => {
  test('accepts a well-formed poll and returns the cleaned input', () => {
    expect(validatePollInput(valid)).toEqual({
      _tag: 'Valid',
      value: { allianceName: 'Dawn', names: ['Ana', 'Ben'], pin: '1234', slotRules: [] },
    });
  });

  test('drops blank roster lines and trims the names', () => {
    const result = validatePollInput({ ...valid, roster: '\n  Ana  \r\n\r\n\t\nBen\r\n' });
    expect(result).toMatchObject({ _tag: 'Valid', value: { names: ['Ana', 'Ben'] } });
  });

  test('keeps the pasted order', () => {
    const result = validatePollInput({ ...valid, roster: 'Zed\nAna\nMia' });
    expect(result).toMatchObject({ value: { names: ['Zed', 'Ana', 'Mia'] } });
  });

  test('rejects exact duplicate names and names each of them once', () => {
    expect(problemsOf({ roster: 'Ana\nBen\nAna\nBen\nAna\nCy' })).toEqual([
      { _tag: 'DuplicateNames', names: ['Ana', 'Ben'] },
    ]);
  });

  test('names that differ only by case are not duplicates', () => {
    expect(validatePollInput({ ...valid, roster: 'Ana\nana' })._tag).toBe('Valid');
  });

  test('rejects more than 100 names', () => {
    const many = Array.from({ length: 101 }, (_, index) => `Player ${index}`).join('\n');
    expect(problemsOf({ roster: many })).toEqual([{ _tag: 'TooManyNames', count: 101, max: 100 }]);
  });

  test('accepts exactly 100 names', () => {
    const many = Array.from({ length: 100 }, (_, index) => `Player ${index}`).join('\n');
    expect(validatePollInput({ ...valid, roster: many })._tag).toBe('Valid');
  });

  test('rejects a name over 40 characters', () => {
    const long = 'x'.repeat(41);
    expect(problemsOf({ roster: `Ana\n${long}` })).toEqual([
      { _tag: 'NameTooLong', name: long, max: 40 },
    ]);
  });

  test('counts characters, not UTF-16 code units, against the name limit', () => {
    expect(validatePollInput({ ...valid, roster: '😀'.repeat(40) })._tag).toBe('Valid');
  });

  test('rejects an empty roster', () => {
    expect(problemsOf({ roster: ' \n\n ' })).toEqual([{ _tag: 'EmptyRoster' }]);
  });

  test('rejects a blank alliance name and one over 60 characters', () => {
    expect(problemsOf({ allianceName: '   ' })).toEqual([{ _tag: 'InvalidAllianceName', max: 60 }]);
    expect(problemsOf({ allianceName: 'a'.repeat(61) })).toEqual([
      { _tag: 'InvalidAllianceName', max: 60 },
    ]);
    expect(validatePollInput({ ...valid, allianceName: 'a'.repeat(60) })._tag).toBe('Valid');
  });

  test.each(['123', '123456789', '12a4', '', '12 34', '１２３４'])('rejects the PIN %j', (pin) => {
    expect(problemsOf({ pin })).toEqual([{ _tag: 'InvalidPin', min: 4, max: 8 }]);
  });

  test.each(['1234', '12345678', '0000'])('accepts the PIN %j', (pin) => {
    expect(validatePollInput({ ...valid, pin })._tag).toBe('Valid');
  });

  test('reports every problem at once', () => {
    expect(
      problemsOf({ allianceName: '', roster: 'Ana\nAna', pin: '1' }).map((p) => p._tag),
    ).toEqual(['InvalidAllianceName', 'DuplicateNames', 'InvalidPin']);
  });
});

describe('validateSettings', () => {
  test('trims the alliance name and keeps the PIN as typed', () => {
    expect(validateSettings({ allianceName: '  Dawn  ', pin: '4321' })).toEqual({
      _tag: 'Valid',
      value: { allianceName: 'Dawn', pin: '4321' },
    });
  });

  test('applies the creation rules to the alliance name and the PIN, and reports both', () => {
    const result = validateSettings({ allianceName: ' ', pin: '12' });
    expect(result).toEqual({
      _tag: 'Invalid',
      problems: [
        { _tag: 'InvalidAllianceName', max: 60 },
        { _tag: 'InvalidPin', min: 4, max: 8 },
      ],
    });
  });
});

describe('validateRosterName', () => {
  const others = ['Ana', 'Ben'];

  test('accepts a new name, trimmed', () => {
    expect(validateRosterName(others, '  Cleo ')).toEqual({ _tag: 'Valid', name: 'Cleo' });
  });

  test('rejects a blank name', () => {
    expect(validateRosterName(others, '   ')).toEqual({
      _tag: 'Invalid',
      problems: [{ _tag: 'EmptyName' }],
    });
  });

  test('rejects an exact duplicate of another name, but not one that differs by case', () => {
    expect(validateRosterName(others, 'Ana')).toEqual({
      _tag: 'Invalid',
      problems: [{ _tag: 'DuplicateNames', names: ['Ana'] }],
    });
    expect(validateRosterName(others, 'ana')._tag).toBe('Valid');
  });

  test('rejects a name over 40 characters', () => {
    const name = 'x'.repeat(41);
    expect(validateRosterName(others, name)).toEqual({
      _tag: 'Invalid',
      problems: [{ _tag: 'NameTooLong', name, max: 40 }],
    });
  });

  test('rejects a name that would make a 101st', () => {
    const full = Array.from({ length: 100 }, (_, index) => `Player ${index}`);
    expect(validateRosterName(full, 'One more')).toEqual({
      _tag: 'Invalid',
      problems: [{ _tag: 'TooManyNames', count: 101, max: 100 }],
    });
    expect(validateRosterName(full.slice(1), 'One more')._tag).toBe('Valid');
  });
});
