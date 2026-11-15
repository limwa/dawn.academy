import type { Html, HtmlBuilder } from 'foldkit/html';

import type { Messages } from './Messages';
import { linkStyle, mainStyle } from './Shared';

/** Where privacy questions go. The mailbox exists. */
export const privacyAddress = 'privacy@dawn.academy';

/**
 * How many days without activity a poll lasts. Keep in step with `expiryMillis` in
 * `apps/compromise-server/src/Expiry.ts`.
 */
export const retentionDays = 180;

/**
 * The privacy page. Every sentence on it is true of the code as it is: what the server keeps is
 * `schema.ts` in `compromise-server`, what the browser keeps is `PinStore.ts` and
 * `LanguageStore.ts`, and the app makes no request but its own `/api/`. Change the code and this
 * page together.
 */
export const privacyView = <M>(t: Messages, h: HtmlBuilder<M>): Html =>
  h.main(
    [h.Class(mainStyle)],
    [
      h.h1([h.Class('text-2xl font-bold')], [t.privacyHeading]),
      h.p([], [t.privacyIntro]),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-lg font-semibold')], [t.privacyStoredHeading]),
          h.p([], [t.privacyStored]),
        ],
      ),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-lg font-semibold')], [t.privacySeenHeading]),
          h.p([], [t.privacySeenPlayers]),
          h.p([], [t.privacySeenCreator]),
        ],
      ),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-lg font-semibold')], [t.privacyDeletedHeading]),
          h.p([], [t.privacyDeleted(retentionDays)]),
        ],
      ),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-lg font-semibold')], [t.privacyRemovalHeading]),
          h.p([], [t.privacyRemovalCreator]),
          h.p(
            [],
            [
              t.privacyRemovalWrite,
              ' ',
              h.a(
                [h.Href(`mailto:${privacyAddress}`), h.Class(linkStyle), h.Dir('ltr')],
                [privacyAddress],
              ),
            ],
          ),
        ],
      ),
      h.section(
        [h.Class('flex flex-col gap-2')],
        [
          h.h2([h.Class('text-lg font-semibold')], [t.privacyNoneHeading]),
          h.ul(
            [h.Class('list-disc ps-6 flex flex-col gap-1')],
            [
              h.li([], [t.privacyNoTracking]),
              h.li([], [t.privacyAddresses]),
              h.li([], [t.privacyBrowser]),
            ],
          ),
        ],
      ),
    ],
  );
