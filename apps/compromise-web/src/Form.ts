import {
  formatTime,
  parseTime,
  Rows,
  SLOT_MINUTES,
  type Time,
} from '@dawn.academy/compromise/Availability';
import { localMinutesOf } from '@dawn.academy/compromise/SlotRules';
import { isTimeZone, utcOffsetMinutes } from '@dawn.academy/compromise/TimeZone';
import { Option, Schema } from 'effect';
import { defineTaggedUnion } from 'foldkit/schema';

import { clockHour, clockTime, type TimeStyle, twentyFourHour } from './Clock';
import { minutesOfInput } from './TimeField';

/** Where submitting the response stands. */
export const Submission = defineTaggedUnion({
  Idle: {},
  /** The player pressed submit without confirming their time zone. */
  Unconfirmed: {},
  Submitting: {},
  Failed: {},
});
export type Submission = typeof Submission.Type;

/** The availability input for one roster name. */
export const Form = Schema.Struct({
  /**
   * What the player has entered, on their local clock, in the order they added it. Rows may overlap
   * until the server stores them normalised.
   */
  rows: Rows,
  /** The zone the response will be saved with. The player may change it. */
  timeZone: Schema.String,
  /** When the form was opened, in milliseconds since the epoch: the day its UTC offsets are read for. */
  now: Schema.Number,
  /** Whether every time on the screen shows in UTC. Rows stay where they are on the local clock. */
  showUtc: Schema.Boolean,
  /** Whether the player confirmed `timeZone`. Any change of zone takes the confirmation back. */
  confirmed: Schema.Boolean,
  submission: Submission,
});
export type Form = typeof Form.Type;

export const blankForm = (timeZone: string, now: number): Form => ({
  rows: [],
  timeZone,
  now,
  showUtc: false,
  confirmed: false,
  submission: Submission.Idle(),
});

const offset = (form: Form): number => utcOffsetMinutes(form.timeZone, new Date(form.now));

/**
 * The value of a time field for a time of the local clock: local, or UTC while the toggle is on.
 * Always `HH:MM`; what the player reads comes from the labels below.
 */
export const displayTime = (form: Form, time: Time): Time =>
  formatTime(parseTime(time) - (form.showUtc ? offset(form) : 0));

/** How the form writes its times: on the player's clock, or the 24-hour one while it shows UTC. */
export const formStyle = (form: Form, style: TimeStyle): TimeStyle =>
  form.showUtc ? twentyFourHour(style) : style;

/** A time of the local clock as the player reads it: local, or UTC while the toggle is on. */
export const timeLabel = (form: Form, time: Time, style: TimeStyle): string =>
  clockTime(parseTime(time) - (form.showUtc ? offset(form) : 0), formStyle(form, style));

/** A whole hour since local midnight, as a mark along the day. */
export const hourLabel = (form: Form, minutes: number, style: TimeStyle): string =>
  clockHour(minutes - (form.showUtc ? offset(form) : 0), formStyle(form, style));

/**
 * The time of a slot note as the player reads it: a note's time is fixed in UTC, so on the player's
 * own clock it moves with their clocks, and with the UTC toggle it is the UTC time.
 */
export const noteTime = (form: Form, slot: number, style: TimeStyle): string =>
  form.showUtc
    ? clockTime(slot * SLOT_MINUTES, twentyFourHour(style))
    : clockTime(localMinutesOf(slot, form.timeZone, new Date(form.now)), style);

/**
 * What a time input reports, as a time of the local clock to five minutes. Nothing when the
 * input holds no time.
 */
export const enteredTime = (form: Form, value: string): Option.Option<Time> =>
  Option.map(minutesOfInput(value), (minutes) =>
    formatTime(minutes + (form.showUtc ? offset(form) : 0)),
  );

/** A zone's name as people read it. */
export const zoneLabel = (timeZone: string): string => timeZone.replaceAll('_', ' ');

/** Every zone the player can pick, with `current` among them even when the platform lists it under another name. */
export const timeZoneChoices = (current: string): ReadonlyArray<string> => {
  const known = Intl.supportedValuesOf('timeZone');
  return [...new Set([...known, 'UTC', current])].toSorted();
};

/** The zone the device reports, or UTC when it reports none the platform knows. */
export const deviceTimeZone = (): string => {
  const reported = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return reported !== undefined && isTimeZone(reported) ? reported : 'UTC';
};
