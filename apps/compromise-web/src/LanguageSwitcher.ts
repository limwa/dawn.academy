import { Array, Option, Schema } from 'effect';
import type { Html, HtmlBuilder } from 'foldkit/html';

import { Language, languageNames, languages } from './Language';
import type { Messages } from './Messages';
import { fieldStyle } from './Shared';

/**
 * The language switcher, which every screen shows. Each language is named in its own words, with
 * its own `lang` and `dir`, so that it reads right whatever language the page is in.
 */
export const languageSwitcherView = <M>(
  current: Language,
  t: Messages,
  toMessage: (language: Language) => M,
  h: HtmlBuilder<M>,
): Html =>
  h.div(
    [h.Class('mx-auto flex max-w-md items-center justify-end gap-2 px-6 pt-4 text-sm')],
    [
      h.label([h.For('language')], [t.languageLabel]),
      h.select(
        [
          h.Id('language'),
          h.Class(fieldStyle),
          h.OnChange((value) =>
            toMessage(
              Option.getOrElse(Schema.decodeUnknownOption(Language)(value), () => current),
            ),
          ),
        ],
        Array.map(languages, (language) =>
          h.keyed('option')(
            language,
            [h.Value(language), h.Selected(language === current), h.Lang(language)],
            [languageNames[language]],
          ),
        ),
      ),
    ],
  );
