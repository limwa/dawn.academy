import { Array } from 'effect';
import type { Html, HtmlBuilder } from 'foldkit/html';

import type { Clock } from './Clock';
import type { Messages } from './Messages';

/**
 * The 12/24-hour toggle, next to the language switcher on every screen. It sets the clock the
 * player reads their own local times on; UTC times stay on the 24-hour clock.
 */
export const clockToggleView = <M>(
  current: Clock,
  t: Messages,
  toMessage: (clock: Clock) => M,
  h: HtmlBuilder<M>,
): Html =>
  h.div(
    [h.Role('group'), h.AriaLabel(t.clockLabel), h.Class('flex')],
    Array.map(
      [
        { clock: 'h12', label: t.twelveHourClock },
        { clock: 'h23', label: t.twentyFourHourClock },
      ] as const,
      ({ clock, label }) =>
        h.keyed('button')(
          clock,
          [
            h.Type('button'),
            h.AriaPressed(clock === current ? 'true' : 'false'),
            h.Class(
              `border px-2 py-1 ${clock === current ? 'border-black bg-black text-white' : 'bg-white'}`,
            ),
            h.OnClick(toMessage(clock)),
          ],
          [label],
        ),
    ),
  );
