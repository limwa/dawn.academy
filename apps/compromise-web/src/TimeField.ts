import { SLOT_MINUTES } from '@dawn.academy/compromise/Availability';
import { Array, Option } from 'effect';
import type { Html, HtmlBuilder } from 'foldkit/html';

import { periodNames, periodOnTheLeft, type TimeStyle } from './Clock';
import type { Messages } from './Messages';

/**
 * A time of day, to 5 minutes, made of selects in a left-to-right group: an hour and a minute on the
 * 24-hour clock, plus AM or PM on the 12-hour clock, which the player chooses on purpose instead of
 * reading it off a 24-hour number. Whatever it shows, it reports the time as `HH:MM` on the 24-hour
 * clock. The browser's own time input is never used: it follows the device's clock settings, which
 * the page can neither read nor change, so it could not follow the player's choice of clock.
 */

const pad = (value: number): string => String(value).padStart(2, '0');

/**
 * What a time field reports (`HH:MM`), as minutes since midnight to 5 minutes. Nothing when it
 * holds no time.
 */
export const minutesOfInput = (value: string): Option.Option<number> => {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return match === null
    ? Option.none()
    : Option.some(
        Math.round((Number(match[1]) * 60 + Number(match[2])) / SLOT_MINUTES) * SLOT_MINUTES,
      );
};

interface Choice {
  readonly value: string;
  readonly label: string;
}

const plain = (value: string): Choice => ({ value, label: value });

const hours = Array.makeBy(24, (hour) => plain(pad(hour)));
/** The hours of the 12-hour clock in the order a clock face reads them: 12, 1, 2 … 11. */
const twelveHours = Array.makeBy(12, (step) => plain(String(step === 0 ? 12 : step)));
const minutes = Array.makeBy(12, (step) => pad(step * 5));

const choose = <M>(
  id: string,
  label: string,
  options: ReadonlyArray<Choice>,
  selected: string,
  onChange: (picked: string) => M,
  h: HtmlBuilder<M>,
): Html =>
  h.select(
    [
      h.Id(id),
      h.AriaLabel(label),
      h.Value(selected),
      h.Class('border bg-white px-2 py-2 text-base'),
      h.OnChange(onChange),
    ],
    Array.map(options, (option) =>
      h.keyed('option')(
        option.value,
        [h.Value(option.value), h.Selected(option.value === selected)],
        [option.label],
      ),
    ),
  );

export interface TimeFieldProps<M> {
  readonly id: string;
  readonly label: string;
  /** `HH:MM` on the 24-hour clock. */
  readonly value: string;
  readonly onChange: (value: string) => M;
}

const fieldGroup = <M>(label: string, selects: ReadonlyArray<Html | string>, h: HtmlBuilder<M>) =>
  h.div(
    [h.Role('group'), h.AriaLabel(label), h.Class('flex min-w-0 flex-col gap-1')],
    [
      h.span([h.Class('text-sm')], [label]),
      h.div([h.Dir('ltr'), h.Class('flex items-center gap-1')], selects),
    ],
  );

/** The minutes to offer: every 5 minutes, and the time's own minute when it falls between them. */
const minuteChoices = (minute: string): ReadonlyArray<Choice> =>
  Array.map(minutes.includes(minute) ? minutes : [...minutes, minute], plain);

/** A time field on the 24-hour clock, in every language. UTC times always use this one. */
export const timeField = <M>(props: TimeFieldProps<M>, t: Messages, h: HtmlBuilder<M>): Html => {
  const [hour = '00', minute = '00'] = props.value.split(':');
  return fieldGroup(
    props.label,
    [
      choose(
        `${props.id}-hour`,
        `${props.label} · ${t.hourLabel}`,
        hours,
        hour,
        (picked) => props.onChange(`${picked}:${minute}`),
        h,
      ),
      ':',
      choose(
        `${props.id}-minute`,
        `${props.label} · ${t.minuteLabel}`,
        minuteChoices(minute),
        minute,
        (picked) => props.onChange(`${hour}:${picked}`),
        h,
      ),
    ],
    h,
  );
};

type Period = 'am' | 'pm';

const twelveHourField = <M>(
  props: TimeFieldProps<M>,
  style: TimeStyle,
  t: Messages,
  h: HtmlBuilder<M>,
): Html => {
  const [hour = '00', minute = '00'] = props.value.split(':');
  const hourOfDay = Number(hour);
  const period: Period = hourOfDay >= 12 ? 'pm' : 'am';
  const hourOnFace = String(hourOfDay % 12 === 0 ? 12 : hourOfDay % 12);
  const at = (face: string, half: Period, minuteOf: string): string =>
    `${pad((Number(face) % 12) + (half === 'pm' ? 12 : 0))}:${minuteOf}`;
  const names = periodNames(style.language);
  const periodSelect = choose(
    `${props.id}-period`,
    `${props.label} · ${t.periodLabel}`,
    [
      { value: 'am', label: names.am },
      { value: 'pm', label: names.pm },
    ],
    period,
    (picked) => props.onChange(at(hourOnFace, picked === 'pm' ? 'pm' : 'am', minute)),
    h,
  );
  const hourAndMinute = [
    choose(
      `${props.id}-hour`,
      `${props.label} · ${t.hourLabel}`,
      twelveHours,
      hourOnFace,
      (picked) => props.onChange(at(picked, period, minute)),
      h,
    ),
    ':',
    choose(
      `${props.id}-minute`,
      `${props.label} · ${t.minuteLabel}`,
      minuteChoices(minute),
      minute,
      (picked) => props.onChange(at(hourOnFace, period, picked)),
      h,
    ),
  ];
  return fieldGroup(
    props.label,
    periodOnTheLeft(style.language)
      ? [periodSelect, ...hourAndMinute]
      : [...hourAndMinute, periodSelect],
    h,
  );
};

/** A time field for a time of the player's own day, on the clock they read. */
export const localTimeField = <M>(
  props: TimeFieldProps<M>,
  style: TimeStyle,
  t: Messages,
  h: HtmlBuilder<M>,
): Html => (style.clock === 'h12' ? twelveHourField(props, style, t, h) : timeField(props, t, h));
