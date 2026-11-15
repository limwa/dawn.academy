import { formatTime, SLOT_MINUTES, SLOTS_PER_DAY } from '@dawn.academy/compromise/Availability';
import {
  MAX_SLOT_RULES,
  type SlotRuleInput,
  validateSlotRules,
} from '@dawn.academy/compromise/SlotRules';
import { Array, Option, Schema } from 'effect';
import type { Html, HtmlBuilder } from 'foldkit/html';
import { defineMessageUnion } from 'foldkit/message';
import { modifyFields } from 'foldkit/struct';

import type { Messages } from './Catalogue';
import { fieldStyle, problemView } from './Shared';
import { minutesOfInput, timeField } from './TimeField';

/**
 * The editor of a list of slot rules, shared by the creation screen and the management page. It
 * owns no state of its own: the page holds the list, passes it to `update` with each Message the
 * editor sent, and keeps what comes back. Everything here is in UTC, with no toggle.
 */

/** What a rule does: it disables its slots, or carries a note that moves the hunt earlier or later. */
export const RuleKind = Schema.Literals(['disable', 'earlier', 'later']);
export type RuleKind = typeof RuleKind.Type;

export const Message = defineMessageUnion({
  ClickedAddRule: {},
  ClickedRemoveRule: { index: Schema.Number },
  ChangedRuleKind: { index: Schema.Number, kind: RuleKind },
  ChangedRuleFrom: { index: Schema.Number, value: Schema.String },
  ChangedRuleTo: { index: Schema.Number, value: Schema.String },
  ChangedRuleNoteTime: { index: Schema.Number, value: Schema.String },
});
export type Message = typeof Message.Type;

/** A new rule starts as one disabled slot at 18:00 UTC: something to change. */
const newRule: SlotRuleInput = { _tag: 'Disable', from: 216, to: 216 };

/** The slot a time input reports, or nothing when it holds no time. Times are to 5 minutes. */
export const slotOfInput = (value: string): Option.Option<number> =>
  Option.map(minutesOfInput(value), (minutes) => (minutes / SLOT_MINUTES) % SLOTS_PER_DAY);

/** The `HH:MM` of a slot, for a time input. */
export const inputOfSlot = (slot: number): string => formatTime(slot * SLOT_MINUTES);

export const kindOf = (rule: SlotRuleInput): RuleKind =>
  rule._tag === 'Disable' ? 'disable' : rule.direction;

const withRule = (
  rules: ReadonlyArray<SlotRuleInput>,
  index: number,
  f: (rule: SlotRuleInput) => SlotRuleInput,
): ReadonlyArray<SlotRuleInput> => rules.map((rule, at) => (at === index ? f(rule) : rule));

/** The slot just after `slot`, where a new note starts out valid. */
const slotAfter = (slot: number): number => (slot + 1) % SLOTS_PER_DAY;

const asKind = (rule: SlotRuleInput, kind: RuleKind): SlotRuleInput =>
  kind === 'disable'
    ? { _tag: 'Disable', from: rule.from, to: rule.to }
    : {
        _tag: 'Note',
        from: rule.from,
        to: rule.to,
        direction: kind,
        time: rule._tag === 'Note' ? rule.time : slotAfter(rule.to),
      };

const asSlot = (rule: SlotRuleInput, field: 'from' | 'to' | 'time', slot: number): SlotRuleInput =>
  field === 'time'
    ? rule._tag === 'Note'
      ? modifyFields(rule, { time: () => slot })
      : rule
    : field === 'from'
      ? modifyFields(rule, { from: () => slot })
      : modifyFields(rule, { to: () => slot });

const setSlot =
  (field: 'from' | 'to' | 'time') =>
  (rules: ReadonlyArray<SlotRuleInput>, index: number, value: string) =>
    Option.match(slotOfInput(value), {
      onNone: () => rules,
      onSome: (slot) => withRule(rules, index, (rule) => asSlot(rule, field, slot)),
    });

/** The list after one Message from the editor. */
export const update = (
  rules: ReadonlyArray<SlotRuleInput>,
  message: Message,
): ReadonlyArray<SlotRuleInput> =>
  Message.match<ReadonlyArray<SlotRuleInput>>(message, {
    ClickedAddRule: () => (rules.length >= MAX_SLOT_RULES ? rules : [...rules, newRule]),
    ClickedRemoveRule: ({ index }) => rules.filter((_, at) => at !== index),
    ChangedRuleKind: ({ index, kind }) => withRule(rules, index, (rule) => asKind(rule, kind)),
    ChangedRuleFrom: ({ index, value }) => setSlot('from')(rules, index, value),
    ChangedRuleTo: ({ index, value }) => setSlot('to')(rules, index, value),
    ChangedRuleNoteTime: ({ index, value }) => setSlot('time')(rules, index, value),
  });

const kindLabel = (kind: RuleKind, t: Messages): string =>
  kind === 'disable'
    ? t.slotRuleKindDisable
    : kind === 'earlier'
      ? t.slotRuleKindEarlier
      : t.slotRuleKindLater;

const ruleView = <M>(
  rule: SlotRuleInput,
  index: number,
  idPrefix: string,
  toMessage: (message: Message) => M,
  t: Messages,
  h: HtmlBuilder<M>,
): Html => {
  const position = index + 1;
  const id = (field: string) => `${idPrefix}-${field}-${index}`;
  return h.keyed('li')(
    String(index),
    [h.Class('flex flex-col gap-2 border p-3')],
    [
      h.div(
        [h.Class('flex items-center justify-between gap-2')],
        [
          h.p([h.Class('font-semibold')], [t.slotRuleLabel(position)]),
          h.button(
            [
              h.Type('button'),
              h.AriaLabel(t.removeSlotRule(position)),
              h.Class('border px-3 py-1'),
              h.OnClick(toMessage(Message.ClickedRemoveRule({ index }))),
            ],
            ['✕'],
          ),
        ],
      ),
      h.label([h.For(id('kind')), h.Class('sr-only')], [t.slotRuleKindLabel(position)]),
      h.select(
        [
          h.Id(id('kind')),
          h.Class(fieldStyle),
          h.OnChange((value) => {
            const kind = Schema.decodeUnknownOption(RuleKind)(value);
            return toMessage(
              Option.match(kind, {
                onNone: () => Message.ChangedRuleKind({ index, kind: kindOf(rule) }),
                onSome: (picked) => Message.ChangedRuleKind({ index, kind: picked }),
              }),
            );
          }),
        ],
        Array.map(['disable', 'earlier', 'later'] as const, (kind) =>
          h.keyed('option')(
            kind,
            [h.Value(kind), h.Selected(kind === kindOf(rule))],
            [kindLabel(kind, t)],
          ),
        ),
      ),
      h.div(
        [h.Class('flex flex-wrap gap-3')],
        [
          timeField(
            {
              id: id('from'),
              label: t.slotRuleFrom(position),
              value: inputOfSlot(rule.from),
              onChange: (value) => toMessage(Message.ChangedRuleFrom({ index, value })),
            },
            t,
            h,
          ),
          timeField(
            {
              id: id('to'),
              label: t.slotRuleTo(position),
              value: inputOfSlot(rule.to),
              onChange: (value) => toMessage(Message.ChangedRuleTo({ index, value })),
            },
            t,
            h,
          ),
        ],
      ),
      rule._tag === 'Note'
        ? h.div(
            [h.Class('flex flex-col gap-1')],
            [
              timeField(
                {
                  id: id('time'),
                  label: t.slotRuleNoteTime(position),
                  value: inputOfSlot(rule.time),
                  onChange: (value) => toMessage(Message.ChangedRuleNoteTime({ index, value })),
                },
                t,
                h,
              ),
              h.p([h.Class('text-sm')], [t.slotRuleNoteTimeHint]),
            ],
          )
        : h.empty,
    ],
  );
};

/**
 * The editor: the list of rules, a button to add one, and the problems of the list as it stands
 * (the same `validateSlotRules` the server runs). `idPrefix` keeps the field ids of two editors
 * on one page apart.
 */
export const view = <M>(
  rules: ReadonlyArray<SlotRuleInput>,
  idPrefix: string,
  toMessage: (message: Message) => M,
  t: Messages,
  h: HtmlBuilder<M>,
): Html => {
  const checked = validateSlotRules(rules);
  return h.div(
    [h.Class('flex flex-col gap-3')],
    [
      h.p([h.Class('text-sm')], [t.slotRulesHint]),
      Array.isReadonlyArrayNonEmpty(rules)
        ? h.ul(
            [h.Class('flex flex-col gap-3')],
            Array.map(rules, (rule, index) => ruleView(rule, index, idPrefix, toMessage, t, h)),
          )
        : h.p([h.Class('text-sm')], [t.noSlotRules]),
      checked._tag === 'Invalid'
        ? h.ul(
            [h.Role('alert'), h.Class('flex flex-col gap-1 border border-red-700 p-3')],
            Array.map(checked.problems, (problem) => problemView(problem, t, h)),
          )
        : h.empty,
      rules.length >= MAX_SLOT_RULES
        ? h.p([h.Class('text-sm')], [t.slotRuleLimit(MAX_SLOT_RULES)])
        : h.button(
            [
              h.Type('button'),
              h.Class('border p-2'),
              h.OnClick(toMessage(Message.ClickedAddRule())),
            ],
            [t.addSlotRule],
          ),
    ],
  );
};
