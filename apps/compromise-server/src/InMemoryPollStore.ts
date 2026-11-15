import { validateRosterName } from '@dawn.academy/compromise/PollInput';
import { stampRules } from '@dawn.academy/compromise/SlotRules';
import * as Effect from 'effect/Effect';

import { deletesAt } from './Expiry.ts';
import {
  evaluateAccess,
  type NewPoll,
  type PollStore,
  type RosterChange,
  type StoredResponse,
} from './Handlers.ts';
import { freshGuard, type PinGuard } from './PinGuard.ts';

/** A response as the in-memory store holds it, with the times it was stored at. */
export type HeldResponse = StoredResponse & { firstSubmittedAt: number; lastChangedAt: number };

/** A poll as the in-memory store holds it. */
export interface Held {
  /** The poll as it was created, with the alliance name and PIN as the poll creator last set them. */
  poll: NewPoll;
  /** The roster as it is now, in order. Identifiers are never reused. */
  roster: Array<{ id: string; name: string }>;
  readonly responses: Map<string, HeldResponse>;
  /** How many identifiers were handed out, so that none repeats. */
  issued: number;
  closed: boolean;
  /** What the poll remembers about wrong PINs. */
  guard: PinGuard;
}

/** An in-memory store standing in for the poll objects, for tests. */
export const makeInMemoryPollStore = () => {
  const created = new Map<string, Held>();
  /**
   * The timer of each poll: when it deletes itself (milliseconds since the epoch). It stands in for
   * the alarm of the poll's object, which is set by the same activity and cleared with the poll.
   */
  const timers = new Map<string, number>();
  /** Activity: the poll deletes itself 180 days from `now`. */
  const touch = (code: string, now: number) => timers.set(code, deletesAt(now));
  /** What the alarm does when it goes off at `now`: deletes every poll whose time has come. */
  const fireExpiry = (now: number) => {
    for (const [code, due] of timers) {
      if (due <= now) {
        created.delete(code);
        timers.delete(code);
      }
    }
  };
  /**
   * How many times the poll was reached past the gate: every store method but `create` and the
   * gate's own `checkAccess`. `get` counts the reads that are not management ones.
   */
  const calls = { get: 0, results: 0, total: 0 };
  const touching =
    <A extends ReadonlyArray<unknown>, R>(f: (...args: A) => R) =>
    (...args: A): R => {
      calls.total += 1;
      return f(...args);
    };

  const entryOf = (held: Held, entryId: string) =>
    held.roster.find((candidate) => candidate.id === entryId);
  const publicEntry = (held: Held, entry: { id: string; name: string }) => ({
    ...entry,
    responded: held.responses.has(entry.id),
  });

  const store: PollStore = {
    create: (code, poll, now) =>
      Effect.sync(() => {
        if (created.has(code)) return false;
        touch(code, now);
        created.set(code, {
          poll,
          roster: poll.names.map((name, index) => ({ id: `id-${index}`, name })),
          issued: poll.names.length,
          responses: new Map(),
          closed: false,
          guard: freshGuard,
        });
        return true;
      }),
    checkAccess: (code, presented, now) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'missing';
        const { decision, guard } = evaluateAccess(
          { ...held.poll, guard: held.guard },
          presented,
          now,
        );
        held.guard = guard;
        return decision;
      }),
    get: touching((code) =>
      Effect.sync(() => {
        calls.get += 1;
        const held = created.get(code);
        return held === undefined
          ? null
          : {
              allianceName: held.poll.allianceName,
              roster: held.roster.map((entry) => publicEntry(held, entry)),
              responseCount: held.responses.size,
              closed: held.closed,
              slotRules: held.poll.slotRules,
            };
      }),
    ),
    getResponse: touching((code, entryId) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return { _tag: 'NoSuchPoll' } as const;
        if (entryOf(held, entryId) === undefined) return { _tag: 'NoSuchName' } as const;
        if (held.closed) return { _tag: 'Closed' } as const;
        const stored = held.responses.get(entryId);
        return {
          _tag: 'Found',
          response: stored === undefined ? null : { rows: stored.rows, timeZone: stored.timeZone },
        } as const;
      }),
    ),
    getResultsInput: touching((code) =>
      Effect.sync(() => {
        calls.results += 1;
        const held = created.get(code);
        if (held === undefined) return null;
        return {
          allianceName: held.poll.allianceName,
          slotRules: held.poll.slotRules,
          roster: held.roster.map(({ id, name }) => ({ id, name })),
          responses: [...held.responses].map(([entryId, { rows, timeZone }]) => ({
            entryId,
            rows,
            timeZone,
          })),
        };
      }),
    ),
    getClosedResultsInput: touching((code) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return null;
        if (!held.closed) return 'Open' as const;
        calls.results += 1;
        return {
          allianceName: held.poll.allianceName,
          slotRules: held.poll.slotRules,
          roster: held.roster.map(({ id, name }) => ({ id, name })),
          responses: [...held.responses].map(([entryId, { rows, timeZone }]) => ({
            entryId,
            rows,
            timeZone,
          })),
        };
      }),
    ),
    putResponse: touching((code, entryId, response, now) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'NoSuchPoll';
        if (entryOf(held, entryId) === undefined) return 'NoSuchName';
        if (held.closed) return 'Closed';
        touch(code, now);
        const before = held.responses.get(entryId);
        held.responses.set(entryId, {
          ...response,
          firstSubmittedAt: before?.firstSubmittedAt ?? now,
          lastChangedAt: now,
        });
        return 'Saved';
      }),
    ),
    getManaged: touching((code, now) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return null;
        touch(code, now);
        return {
          allianceName: held.poll.allianceName,
          pin: held.poll.pin,
          closed: held.closed,
          roster: held.roster.map((entry) => publicEntry(held, entry)),
          responseCount: held.responses.size,
          deletesAt: deletesAt(now),
          slotRules: held.poll.slotRules,
          lastChangedTimes: [...held.responses.values()].map((held) => held.lastChangedAt),
        };
      }),
    ),
    updateSlotRules: touching((code, rules, now) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'NoSuchPoll' as const;
        const stored = stampRules(held.poll.slotRules, rules, now);
        held.poll = { ...held.poll, slotRules: stored };
        return {
          rules: stored,
          lastChangedTimes: [...held.responses.values()].map((response) => response.lastChangedAt),
        };
      }),
    ),
    updateSettings: touching((code, settings) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'NoSuchPoll';
        held.poll = { ...held.poll, ...settings };
        return 'Saved';
      }),
    ),
    setClosed: touching((code, closed) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'NoSuchPoll';
        held.closed = closed;
        return 'Saved';
      }),
    ),
    addName: touching((code, name) =>
      Effect.sync((): RosterChange => {
        const held = created.get(code);
        if (held === undefined) return { _tag: 'NoSuchPoll' };
        const checked = validateRosterName(
          held.roster.map((entry) => entry.name),
          name,
        );
        if (checked._tag === 'Invalid') return { _tag: 'Invalid', problems: checked.problems };
        const entry = { id: `id-${held.issued++}`, name: checked.name };
        held.roster.push(entry);
        return { _tag: 'Saved', entry: publicEntry(held, entry) };
      }),
    ),
    renameName: touching((code, entryId, name) =>
      Effect.sync((): RosterChange => {
        const held = created.get(code);
        if (held === undefined) return { _tag: 'NoSuchPoll' };
        const entry = entryOf(held, entryId);
        if (entry === undefined) return { _tag: 'NoSuchName' };
        const checked = validateRosterName(
          held.roster.filter((other) => other.id !== entryId).map((other) => other.name),
          name,
        );
        if (checked._tag === 'Invalid') return { _tag: 'Invalid', problems: checked.problems };
        entry.name = checked.name;
        return { _tag: 'Saved', entry: publicEntry(held, entry) };
      }),
    ),
    removeName: touching((code, entryId) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'NoSuchPoll';
        if (entryOf(held, entryId) === undefined) return 'NoSuchName';
        held.roster = held.roster.filter((entry) => entry.id !== entryId);
        held.responses.delete(entryId);
        return 'Removed';
      }),
    ),
    getManagedResponse: touching((code, entryId) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return { _tag: 'NoSuchPoll' } as const;
        if (entryOf(held, entryId) === undefined) return { _tag: 'NoSuchName' } as const;
        return { _tag: 'Found', response: held.responses.get(entryId) ?? null } as const;
      }),
    ),
    deleteResponse: touching((code, entryId) =>
      Effect.sync(() => {
        const held = created.get(code);
        if (held === undefined) return 'NoSuchPoll';
        if (entryOf(held, entryId) === undefined) return 'NoSuchName';
        held.responses.delete(entryId);
        return 'Deleted';
      }),
    ),
    remove: touching((code) =>
      Effect.sync(() => {
        timers.delete(code);
        return created.delete(code) ? 'Deleted' : 'NoSuchPoll';
      }),
    ),
  };
  return { created, timers, fireExpiry, calls, store };
};
