import type { SlotRuleInput } from '@dawn.academy/compromise/SlotRules';
import { describe, expect, test } from 'vitest';

import { inputOfSlot, Message, slotOfInput, update } from './SlotRulesEditor';

const disable: SlotRuleInput = { _tag: 'Disable', from: 216, to: 228 };
const note: SlotRuleInput = {
  _tag: 'Note',
  from: 216,
  to: 228,
  direction: 'later',
  time: 240,
};

describe('slot rule editor', () => {
  test('adds a rule: one disabled slot at 18:00 UTC to start from', () => {
    expect(update([], Message.ClickedAddRule())).toEqual([{ _tag: 'Disable', from: 216, to: 216 }]);
  });

  test('adds no sixteenth rule', () => {
    const fifteen = Array.from({ length: 15 }, () => disable);
    expect(update(fifteen, Message.ClickedAddRule())).toBe(fifteen);
  });

  test('removes the rule asked for', () => {
    expect(update([disable, note], Message.ClickedRemoveRule({ index: 0 }))).toEqual([note]);
  });

  test('turns a disabling rule into a note starting just after its range, and back', () => {
    const asNote = update([disable], Message.ChangedRuleKind({ index: 0, kind: 'earlier' }));
    expect(asNote).toEqual([{ _tag: 'Note', from: 216, to: 228, direction: 'earlier', time: 229 }]);
    expect(update(asNote, Message.ChangedRuleKind({ index: 0, kind: 'disable' }))).toEqual([
      disable,
    ]);
  });

  test('changing a note from earlier to later keeps its time', () => {
    expect(update([note], Message.ChangedRuleKind({ index: 0, kind: 'earlier' }))).toEqual([
      { ...note, direction: 'earlier' },
    ]);
  });

  test('reads times from the inputs to 5 minutes, in UTC', () => {
    expect(
      update([disable], Message.ChangedRuleFrom({ index: 0, value: '17:30' }))[0],
    ).toMatchObject({ from: 210 });
    expect(update([disable], Message.ChangedRuleTo({ index: 0, value: '00:00' }))[0]).toMatchObject(
      { to: 0 },
    );
    expect(
      update([note], Message.ChangedRuleNoteTime({ index: 0, value: '23:55' }))[0],
    ).toMatchObject({ time: 287 });
  });

  test('ignores an empty time input and a time on a rule that has none', () => {
    expect(update([disable], Message.ChangedRuleFrom({ index: 0, value: '' }))).toEqual([disable]);
    expect(update([disable], Message.ChangedRuleNoteTime({ index: 0, value: '10:00' }))).toEqual([
      disable,
    ]);
  });

  test('a time input and a slot convert both ways', () => {
    expect(inputOfSlot(216)).toBe('18:00');
    expect(slotOfInput('18:00')).toMatchObject({ _tag: 'Some', value: 216 });
    expect(slotOfInput('18:02')).toMatchObject({ _tag: 'Some', value: 216 });
  });
});
