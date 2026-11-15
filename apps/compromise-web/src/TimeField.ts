import { SLOT_MINUTES } from '@dawn.academy/compromise/Availability';
import { Array, Option } from 'effect';
import type { Html, HtmlBuilder } from 'foldkit/html';

import type { Messages } from './Messages';

/**
 * A time of day, to 5 minutes, on the 24-hour clock in every language. The browser's own time input
 * follows the device's clock settings, not the page, so it can show AM and PM; two selects, one for
 * the hour and one for the minute, do not. They sit in a left-to-right group in every language and
 * report the time as `HH:MM`, as the native input did.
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

const hours = Array.makeBy(24, pad);
const minutes = Array.makeBy(12, (step) => pad(step * 5));

const choose = <M>(
  id: string,
  label: string,
  options: ReadonlyArray<string>,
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
      h.keyed('option')(option, [h.Value(option), h.Selected(option === selected)], [option]),
    ),
  );

export const timeField = <M>(
  props: {
    readonly id: string;
    readonly label: string;
    readonly value: string;
    readonly onChange: (value: string) => M;
  },
  t: Messages,
  h: HtmlBuilder<M>,
): Html => {
  const [hour = '00', minute = '00'] = props.value.split(':');
  const minuteOptions = minutes.includes(minute) ? minutes : [...minutes, minute];
  return h.div(
    [h.Role('group'), h.AriaLabel(props.label), h.Class('flex min-w-0 flex-col gap-1')],
    [
      h.span([h.Class('text-sm')], [props.label]),
      h.div(
        [h.Dir('ltr'), h.Class('flex items-center gap-1')],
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
            minuteOptions,
            minute,
            (picked) => props.onChange(`${hour}:${picked}`),
            h,
          ),
        ],
      ),
    ],
  );
};
