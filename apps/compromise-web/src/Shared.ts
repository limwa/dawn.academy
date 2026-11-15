import type { PollInputProblem } from '@dawn.academy/compromise/PollInput';
import { Array, Match } from 'effect';
import type { Html, HtmlBuilder } from 'foldkit/html';

import type { Language, Messages } from './Catalogue';

/**
 * Presentation that more than one screen uses. Each helper is generic over the Message of the view
 * that calls it, so a screen with its own Message universe can use them too.
 */

export const linkStyle = 'text-blue-700 underline break-all';
export const buttonStyle = 'bg-black text-white px-4 py-2';
export const secondaryButtonStyle = 'border border-black px-4 py-2';
export const dangerButtonStyle = 'bg-red-700 text-white px-4 py-2';
export const mainStyle = 'mx-auto flex max-w-md flex-col gap-4 p-6';
export const fieldStyle = 'border p-2';

/**
 * The day, in UTC, of an instant (milliseconds since the epoch), in the language's own words but
 * always with Western digits and the Gregorian calendar, whatever the device would pick for the
 * language (some devices give Arabic-Indic digits or the Hijri calendar for Arabic).
 */
export const formatUtcDate = (instant: number, language: Language): string =>
  new Intl.DateTimeFormat(`${language}-u-ca-gregory-nu-latn`, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(instant));

/** A player name always sits in an element of its own, isolated from the text around it. */
export const playerName = <M>(name: string, h: HtmlBuilder<M>): Html => h.bdi([], [name]);

export const nameList = <M>(names: ReadonlyArray<string>, h: HtmlBuilder<M>): Html =>
  h.ul(
    [h.Class('ms-6 list-disc')],
    Array.map(names, (name) => h.keyed('li')(name, [], [playerName(name, h)])),
  );

/** One line of the list of problems a refused poll input, settings change or roster change comes with. */
export const problemView = <M>(problem: PollInputProblem, t: Messages, h: HtmlBuilder<M>): Html =>
  Match.value(problem).pipe(
    Match.tagsExhaustive({
      InvalidAllianceName: ({ max }) => h.li([], [t.invalidAllianceName(max)]),
      EmptyRoster: () => h.li([], [t.emptyRoster]),
      EmptyName: () => h.li([], [t.emptyName]),
      DuplicateNames: ({ names }) => h.li([], [t.duplicateNames, nameList(names, h)]),
      TooManyNames: ({ count, max }) => h.li([], [t.tooManyNames(count, max)]),
      NameTooLong: ({ name, max }) => h.li([], [t.nameTooLong(max), nameList([name], h)]),
      InvalidPin: ({ min, max }) => h.li([], [t.invalidPin(min, max)]),
      TooManySlotRules: ({ count, max }) => h.li([], [t.tooManySlotRules(count, max)]),
      InvalidSlotRule: ({ position }) => h.li([], [t.invalidSlotRule(position + 1)]),
      NoteTimeInsideRange: ({ position }) => h.li([], [t.noteTimeInsideRange(position + 1)]),
    }),
  );

export const linkView = <M>(label: string, path: string, origin: string, h: HtmlBuilder<M>): Html =>
  h.div(
    [h.Class('flex flex-col gap-1')],
    [
      h.p([h.Class('font-semibold')], [label]),
      h.a([h.Href(path), h.Class(linkStyle), h.Dir('ltr')], [`${origin}${path}`]),
    ],
  );
