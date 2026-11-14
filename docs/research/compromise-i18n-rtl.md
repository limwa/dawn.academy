# Research: multi-language and right-to-left support in a Foldkit app

Resolves [issue #6](https://github.com/limwa/dawn.academy/issues/6), a child of the map [issue #3](https://github.com/limwa/dawn.academy/issues/3).

This file reports options and trade-offs. It does not pick one.

The repo had no convention for research notes, so this file starts one at `docs/research/`.

- **Date:** 2026-11-14
- **Pinned versions read:** `foldkit` 0.170.0, `@foldkit/ui` 0.170.0, `tailwindcss` 4.3.3 (installed packages), and the upstream Foldkit repo at tag `foldkit@0.170.0`.
- **Runtime used for `Intl` checks:** Node.js 24.21.0, ICU 78.3, CLDR 48.0. Browsers ship their own ICU, so results on phones can differ slightly.
- **Languages (settled in the map):** English, Spanish, Indonesian, Chinese, Arabic, French, Russian, Ukrainian.

Paths such as `foldkit/dist/...` are relative to the app's `node_modules`.

## Summary

1. Foldkit has no translation layer. Its own docs say "Foldkit does not ship translation". It does give the two hooks an app needs: `lang` and `dir` on the view's `Document`, driven from the Model.
2. Every candidate library can be called as a pure function of an explicit locale, which is what an Elm-style view needs. They differ in bundle cost (0.5 kB to 16 kB gzipped in my measurement), in whether TypeScript checks message keys and parameters, and in whether translators get a standard file format.
3. `@foldkit/ui` is not direction-aware. Slider, Tabs and RadioGroup hardcode left and right. Anything built on them for Arabic needs a decision.
4. Plural handling is needed: Arabic has six plural categories, Russian and Ukrainian four, Spanish and French three. `Intl.PluralRules` covers all eight languages with no library.
5. `Intl` defaults differ by region inside one language, most visibly Arabic digits and the 12-hour or 24-hour clock. The spec has to say which the app wants.
6. No primary source covers "link opened from a game chat". W3C guidance is to use the browser language as a first guess and always offer a visible switcher that remembers the choice.

## 1. What Foldkit 0.170.0 provides

### Translated strings: nothing built in

- A search of the installed `foldkit` and `@foldkit/ui` type declarations for `i18n`, `translat`, `locale`, `Intl`, `rtl`, `Dir` and `Lang` finds no message catalogue, no translation function and no locale service.
- The upstream docs confirm it. The "Language and Direction" section of the view docs links a snippet whose translation function carries the comment "Your catalog lookup. Foldkit does not ship translation." ([`packages/website/src/snippet/documentLanguage.ts`](https://github.com/foldkit/foldkit/blob/foldkit%400.170.0/packages/website/src/snippet/documentLanguage.ts), [`packages/website/src/page/core/view.md`](https://github.com/foldkit/foldkit/blob/foldkit%400.170.0/packages/website/src/page/core/view.md)).
- None of the 34 example apps at that tag is an i18n example. A code search of the repo's default branch for `i18n` matches only the vendored Effect sources, not Foldkit's own code.
- Upstream settled its position in [foldkit/foldkit issue 883](https://github.com/foldkit/foldkit/issues/883), "Decide whether i18n is a supported surface", closed as completed on 2026-08-30. It states the position as: Foldkit delivers the locale to the document, accepts locale data for the date components, "and the app owns the rest", with translation "a documented non-goal". The gaps that issue lists (English word order in date formats, English aria-labels in Calendar) are addressed in 0.170.0 by the `DateFormat` parts and `ViewLabels` described below. One related issue is still open: [issue 835](https://github.com/foldkit/foldkit/issues/835), on whether the default crash view should declare its own `lang` and `dir`. That view's text is English.
- `apps/web/FOLDKIT.md` does not mention languages, translation or direction.

### Document language and direction: built in

`foldkit/dist/html/index.d.ts` lines 87 to 129:

- A `makeApplication` view returns a `Document` with optional `lang?: string` and `dir?: TextDirection`, where `TextDirection` is the Schema `'Ltr' | 'Rtl' | 'Auto'`.
- The runtime writes both to the `<html>` element after each render. "Drive both fields from the Model when the application can switch languages at runtime."
- An omitted value leaves the attribute unchanged, so the value in `index.html` applies until the first render. The docs add: "The runtime can only synchronize these fields after the first render."
- Per-element `h.Lang(...)` and `h.Dir(...)` attributes exist for a passage that differs from the page (same file, lines 187 to 190).
- The pattern the docs show: the Model holds a locale, the view derives `lang`, `dir` and every string from it.

### Dates

- `foldkit/calendar` has a `LocaleConfig` Schema (`foldkit/dist/calendar/locale.d.ts`): month names, day names, first day of week and date-part order, as plain data. Only `defaultEnglishLocale` ships. The upstream docs show a hand-written German config.
- It formats calendar dates only. It has no time-of-day formatting, so slot times need `Intl.DateTimeFormat`.

### Where the locale can come from

- **Flags.** `makeApplication` accepts a `Flags` Schema and `init: (flags, url) => ...` (`foldkit/dist/runtime/makeApplication.d.ts` lines 30 to 42). The upstream example builds flags as an Effect that reads `localStorage`. The same place can read `navigator.languages`.
- **URL.** `foldkit/route` parses query strings with a Schema (`query(Schema.Struct({ ... }))`, `foldkit/dist/route/parser.d.ts` lines 249 to 265), and routes can carry a path segment.
- **A switcher.** An ordinary Message that updates the Model's locale. Saving the choice is a Command.

### A constraint from the architecture

Model fields must be Schema types (`apps/web/FOLDKIT.md`, "Project Conventions"). Message functions cannot live in the Model. The Model can hold a locale tag, and catalogues stay in module scope, looked up in the view. If catalogues are loaded on demand instead of bundled, the Model also needs a loading state per language and a Command to fetch them.

### `@foldkit/ui` and right-to-left

No file in `@foldkit/ui` 0.170.0 reads the text direction. Specific findings:

| Component                                    | Behaviour in the installed code                                                                                                                                                                                                                         | Effect in an RTL page                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Slider                                       | `keyToDirection` maps ArrowRight and ArrowUp to increment (`@foldkit/ui/dist/slider/index.js` line 240). Thumb and filled track are positioned with physical `left` (lines 245 to 296). Pointer value is `clientX - trackRect.left` (lines 186 to 207). | The slider stays left-to-right: minimum on the left, ArrowRight increases. It is self-consistent but does not mirror.           |
| Tabs, RadioGroup                             | Horizontal orientation fixes `nextKey: 'ArrowRight'`, `previousKey: 'ArrowLeft'` (`tabs/index.js` lines 92 to 93, `radioGroup/index.js` lines 97 to 98).                                                                                                | The tab list lays out right-to-left through CSS, but ArrowRight still moves to the next tab, which is now visually to the left. |
| Anchor (popover, menu, combobox positioning) | Placements are physical: `top`, `right`, `bottom`, `left`, with `-start` and `-end` suffixes. It uses `@floating-ui/dom`.                                                                                                                               | Not verified whether `-start` follows direction. Test before relying on it.                                                     |
| Calendar, DatePicker                         | Default aria-labels are English (`calendar/index.js` lines 475 to 477, 600). All are overridable through `ViewLabels` (`calendar/index.d.ts`, from line 607), and names come from `LocaleConfig`.                                                       | Translatable, with work.                                                                                                        |
| Combobox                                     | `inputPlaceholder`, `ariaLabel` and `ariaLabelledBy` are supplied by the app (`combobox/shared.d.ts` lines 404, 445, 446). I found no hardcoded English.                                                                                                | The roster picker's text is fully the app's.                                                                                    |

## 2. Ways to translate strings

### How I compared them

- **Fit with an Elm-style view.** The view is a pure function of the Model, so a message call should take the locale as an argument, not read mutable global state.
- **Type safety.** Does TypeScript reject a missing key, a missing translation or a wrong parameter?
- **Bundle cost, measured.** For each library I wrote the same three messages (one plain, one with a parameter, one plural using every plural category of the language) in all eight languages, all bundled statically. I bundled with esbuild 0.28.2 (`--bundle --minify --format=esm`, browser, ES2022), ran the output to confirm it rendered the Russian plural for 5, and gzipped at level 9. The catalogue is tiny on purpose, so the figures are close to each library's fixed runtime cost. The hand-rolled row shows the cost of the catalogue itself.

| Option                                                   | Version (npm, 2026-11-14)     | Minified | Gzip    | Locale passed explicitly                                     | Type checking                                   |
| -------------------------------------------------------- | ----------------------------- | -------- | ------- | ------------------------------------------------------------ | ----------------------------------------------- |
| Hand-rolled TypeScript catalogue with `Intl.PluralRules` | none                          | 1.5 kB   | 0.45 kB | Yes                                                          | Full, by the compiler                           |
| `@messageformat/core`, compiled at build time            | 3.4.1                         | 2.7 kB   | 0.81 kB | Yes (`catalog[locale].key(params)`)                          | None found in the package docs                  |
| `typesafe-i18n`                                          | 5.27.1 (published 2026-02-11) | 3.1 kB   | 1.4 kB  | Yes (`i18nObject(locale, ...)`)                              | Generated types                                 |
| `@lingui/core` with precompiled catalogues               | 6.12.0                        | 7.2 kB   | 2.8 kB  | Through an instance (`activate`, or one instance per locale) | Message ids, through type augmentation (opt-in) |
| `@fluent/bundle`                                         | 0.19.1 (published 2025-04-02) | 12.7 kB  | 4.4 kB  | Yes (one bundle per locale)                                  | None                                            |
| Paraglide (`@inlang/paraglide-js`)                       | 3.2.2                         | 13.8 kB  | 4.9 kB  | Yes (`m.key(params, { locale })`)                            | Generated `.d.ts` per message                   |
| `messageformat` (Unicode MessageFormat 2)                | 4.1.0                         | 24.4 kB  | 7.9 kB  | Yes (constructor argument)                                   | None                                            |
| `intl-messageformat` (FormatJS), parsing at runtime      | 12.1.5                        | 34.8 kB  | 10.2 kB | Yes (constructor argument)                                   | None                                            |
| `i18next`                                                | 27.1.1                        | 50.4 kB  | 16.1 kB | Yes (`getFixedT(locale)`) after a global `init`              | Keys, through type augmentation (opt-in)        |

Caveats on the numbers:

- Real catalogues add the same text to every row. With compiled-to-functions options (hand-rolled, `@messageformat/core`, Paraglide) each message costs slightly more than a plain string.
- Paraglide was compiled with default options. Its generated runtime includes locale-detection strategies that this app may not need, so tuning could lower its figure. I did not test that.
- `intl-messageformat` can drop its parser if messages are precompiled to an AST with FormatJS tooling. I did not measure that.
- All eight languages were bundled together. Loading one language on demand shrinks the catalogue part, not the runtime part.

### Notes per option

**Hand-rolled catalogue.** One TypeScript object per language, each entry a string or a function of its parameters, with `Intl.PluralRules(locale).select(n)` choosing the plural form.

- For: no dependency, smallest output, and the compiler rejects a language that lacks a key (`satisfies Record<Locale, Catalogue>`). It matches the pattern in Foldkit's own docs. Nothing to learn beyond TypeScript.
- Against: translations live in `.ts` files, which translators and translation tools do not read. No extraction, no "unused key" report, no standard format. Whoever writes the Arabic entry must know to supply six plural forms.

**Paraglide.** A compiler turns JSON message files into one typed function per message.

- For: generated `.d.ts` files type both keys and parameters (I saw them in the compiled output). The locale can be passed per call. Messages are JSON with an editor ecosystem. Plurals use `Intl.PluralRules` ([variants docs](https://paraglidejs.com/variants)). It also exports `getTextDirection()`.
- Against: its default model is global. `setLocale()` "Updates the locale and starts a document navigation", meaning a page reload, and `setLocale(locale, { reload: false })` is described as a "client-only escape hatch, not a normal locale picker" ([basics docs](https://paraglidejs.com/basics)). An Elm-style app would ignore that API and pass `{ locale }` on every call, which is supported but not the documented main path. It adds a compile step and generated files. The project moved to a new GitHub organisation (`generaltranslation/paraglide-js`) and is on its third major version.

**`@messageformat/core`.** Compiles ICU MessageFormat strings to plain functions at build time.

- For: near-zero runtime, ICU MessageFormat is the format most translation tools speak, locale is explicit.
- Against: I found no type output, so keys and parameters are unchecked unless the project writes its own types. Needs a build step (its `compileModule` API or a bundler plugin).

**`intl-messageformat` (FormatJS).** ICU MessageFormat parsed in the browser.

- For: standard format, no build step, explicit locale, actively released.
- Against: about 10 kB gzipped for the parser on a phone-first page, and no key or parameter typing.

**`messageformat` 4 (Unicode MessageFormat 2).** The new Unicode standard, and a polyfill for the proposed `Intl.MessageFormat` (which Node 24 does not have: `typeof Intl.MessageFormat` is `undefined`).

- For: it is where the standard is heading. It wraps inserted values in bidi isolation marks by default, which I saw in the output. That matters for player names inside Arabic sentences (see section 3).
- Against: about 8 kB gzipped, a syntax few translators know yet, no typing.

**Lingui core.** ICU MessageFormat with catalogues compiled ahead of time.

- For: small runtime "without a MessageFormat parser" (package README), a CLI that extracts and compiles catalogues.
- Against: the active locale is state on an `i18n` instance (`i18n.activate(...)`). A pure view needs one instance per language or must avoid the shared instance. The ergonomic API is compile-time macros, which need a Babel or SWC transform in the Vite build. The docs are written around React. Typing is opt-in: `MessageId` is `string` unless the project augments the `Register` interface with its message ids (`@lingui/core` type declarations). I did not check whether parameters are typed.

**`i18next`.** The most widely used runtime library.

- For: large ecosystem, plural suffix keys (`key_one`, `key_few`, ...) backed by `Intl.PluralRules`, `getFixedT(locale)` gives a locale-bound function.
- Against: the largest bundle measured (16 kB gzipped), configured through a stateful `init`, and its own message syntax unless a plugin adds ICU. Typing is opt-in: keys are checked only when the project augments `CustomTypeOptions` with its resources (`i18next/typescript/options.d.ts`).

**Fluent.** Mozilla's format.

- For: expressive plural and gender selection, bidi isolation on by default (`useIsolating`).
- Against: last npm release was April 2025, no typing, and a format fewer tools support.

**`typesafe-i18n`.** Typed catalogues with a generator.

- For: tiny, typed, explicit locale.
- Against: its plural syntax is positional (`{{zero|one|two|few|many|other}}`), which is easy to get wrong for Arabic, and its release cadence is slow (latest publish February 2026).

### Cross-cutting trade-offs

- **Who translates?** If translations come from people using translation tools, a standard file format (ICU MessageFormat, or Paraglide's JSON) matters. If they are written in the repo, a typed TypeScript catalogue is the least machinery.
- **Bundle all languages or load one?** Eight small catalogues bundled together keep the app synchronous and the Model simple. Loading on demand saves bytes per visit but adds a loading state and a Command.
- **Tests.** Foldkit Scene tests locate elements by accessible text, so they depend on the language. Tests need a fixed locale.

## 3. Right-to-left layout for Arabic

### Direction and language attributes

- W3C: "Add dir="rtl" to the html tag any time the overall document direction is right-to-left", and "Do not use CSS to apply base direction in HTML pages" ([Structural markup and right-to-left text in HTML](https://www.w3.org/International/questions/qa-html-dir)).
- Foldkit covers this through `Document.dir` and `Document.lang` (section 1). Before the first render the page shows whatever `index.html` has, so an Arabic reader sees a left-to-right shell for a moment unless the HTML is rendered or stamped per request. Foldkit has an experimental server renderer that stamps `lang` and `dir` (`foldkit/dist/experimental/server/template.d.ts`). The current web app is client-only.
- `Intl.Locale` exposes the text direction of a locale (it reports `rtl` for `ar` in Node 24), so direction can be derived from the locale. A fixed lookup table is simpler and has no browser-support question.

### CSS logical properties

- Layout should use start and end, not left and right, so one stylesheet serves both directions.
- Tailwind 4.3.3, as installed, generates logical properties for the `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `inset-s-`, `inset-e-`, `border-s-` and `rounded-s-` utility families (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `border-start-start-radius` all appear in `tailwindcss/dist`). It also has a direction variant built on `:dir(rtl)`.
- The cost is a discipline: physical utilities (`ml-`, `pr-`, `left-`, `text-left`) must be avoided or deliberately chosen. A lint rule or review habit is needed, since nothing fails when one slips in.
- Flexbox and grid follow direction automatically. Absolute positioning with `left`, CSS transforms (`translateX`) and canvas drawing do not.

### Mixed-direction text: player names

The roster holds player names in any script, shown inside sentences in any language. This is the classic bidi problem.

- W3C: "If you don't know the direction of text that will be inserted at run time, add dir=auto to any markup that tightly wraps the location", or "wrap the location with a bdi element" ([Inline markup and bidirectional text in HTML](https://www.w3.org/International/articles/inline-bidi-markup/)).
- So every player name, wherever it is rendered, should sit in its own element with `dir="auto"` or in `<bdi>`. Both are available through Foldkit's `h` builder (`bdi` is in its tag list, and `h.Dir` exists).
- A name interpolated into a translated string cannot be wrapped in an element unless the message is rendered as parts. The alternatives are Unicode isolate characters around the value (what `messageformat` 4 and Fluent insert by default) or keeping names out of sentences.
- The searchable roster input should use `dir="auto"` so typing an Arabic name in an English page, or the reverse, aligns correctly.

### Timelines, sliders and time pickers

Primary guidance found:

- HTML Standard, rendering of `<input type="range">`: "Its lowest value is on the right if the 'direction' property has a computed value of 'rtl', and on the left otherwise" ([HTML Standard, section 15.5](https://html.spec.whatwg.org/multipage/rendering.html)). Native range inputs mirror.
- Apple Human Interface Guidelines, Right to left: "Flip controls that show progress from one value to another", and "Because people tend to view forward progress as moving in the same direction as the language they read, it makes sense to flip controls like sliders and progress indicators in the RTL context". Also "clocks work the same everywhere", "Reverse the order of numerals that show progress or a counting direction; never flip the numerals themselves", and "Don't reverse the order of numerals in a specific number" ([Right to left](https://developer.apple.com/design/human-interface-guidelines/right-to-left)).
- I could not retrieve Material Design's bidirectionality page, so it is not cited.

Neither source names a day timeline specifically. The options for the availability input:

| Option                                                                           | For                                                                                                                                                             | Against                                                                                                                                     |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Mirror a horizontal timeline in Arabic (00:00 on the right, time flows leftward) | Matches the platform convention for sliders and progress, and matches native range inputs. Falls out of logical CSS if the timeline is built with flex or grid. | Custom drag maths, canvas drawing and `@foldkit/ui` Slider do not mirror on their own. Each needs direction-aware code and its own testing. |
| Keep the timeline left-to-right in every language (wrap it in `dir="ltr"`)       | One code path for pointer maths and keyboard. Works with `@foldkit/ui` Slider as shipped.                                                                       | Goes against the platform convention for progress-like controls. Arabic readers get one island that runs the other way.                     |
| Make the timeline vertical (time flows downward)                                 | Direction-neutral, so the question disappears. Suits a phone in portrait. `@foldkit/ui` Slider supports a vertical orientation.                                 | A design decision with wider effects than i18n, and it belongs to the input-UI tickets.                                                     |

Whichever is chosen:

- Digits inside a time never reverse ("18:05" stays "18:05").
- A time range such as "18:05–18:35" contains only numbers and neutral punctuation. In a right-to-left paragraph the bidi algorithm orders the two numbers right to left, so the start time appears on the right. This is my reading of the algorithm, not a browser test. It should be checked on a device, and the range can be wrapped in an element with an explicit `dir` to force either order.
- Arrow keys on a horizontal control are a decision. `@foldkit/ui` fixes ArrowRight as "next" and "increase" regardless of direction.
- An analogue clock face, if one is used, is not mirrored.

## 4. Plurals, numbers and times through `Intl`

### Plural categories

From `Intl.PluralRules(locale).resolvedOptions().pluralCategories` and `select(n)` on CLDR 48. The authoritative table is the [CLDR plural rules chart](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html).

| Language   | Cardinal categories              | Examples                                                                               |
| ---------- | -------------------------------- | -------------------------------------------------------------------------------------- |
| English    | one, other                       | 1 → one; 0, 2, 5 → other                                                               |
| Spanish    | one, many, other                 | 1 → one; 1,000,000 → many; rest → other                                                |
| French     | one, many, other                 | 0, 1, 1.5 → one; 1,000,000 → many; rest → other                                        |
| Indonesian | other                            | no plural forms                                                                        |
| Chinese    | other                            | no plural forms                                                                        |
| Russian    | one, few, many, other            | 1, 21, 101 → one; 2 to 4, 22 → few; 0, 5 to 20, 25, 100, 111 → many; 1.5 → other       |
| Ukrainian  | one, few, many, other            | same pattern as Russian for these samples                                              |
| Arabic     | zero, one, two, few, many, other | 0 → zero; 1 → one; 2 → two; 3 to 10 → few; 11 to 99, 111 → many; 100, 101, 102 → other |

What follows:

- A "singular or plural" pair is wrong for five of the eight languages. Messages with a count need one form per category of the target language.
- Counts in this app stay small (an alliance has at most 100 players), so `many` for Spanish and French, which starts at a million, will not occur. The Russian, Ukrainian and Arabic categories all will.
- French treats 0 as `one`. English treats it as `other`.
- Every option in section 2 relies on `Intl.PluralRules` or on the same CLDR data.
- Sentences can often be reworded to avoid plural agreement, for example "Responses: 5". That is a copywriting option, not a technical one.

### Numbers and times

Measured output for 18:05 UTC and for the number 1,234,567.5:

| Locale           | Time      | Hour cycle | Digits       | Number      |
| ---------------- | --------- | ---------- | ------------ | ----------- |
| `en`, `en-US`    | 6:05 PM   | 12-hour    | Latin        | 1,234,567.5 |
| `en-GB`          | 18:05     | 24-hour    | Latin        | 1,234,567.5 |
| `es`             | 18:05     | 24-hour    | Latin        | 1.234.567,5 |
| `es-MX`          | 6:05 p.m. | 12-hour    | Latin        | 1,234,567.5 |
| `id`             | 18.05     | 24-hour    | Latin        | 1.234.567,5 |
| `zh`, `zh-CN`    | 18:05     | 24-hour    | Latin        | 1,234,567.5 |
| `zh-TW`          | 下午6:05  | 12-hour    | Latin        | 1,234,567.5 |
| `ar`, `ar-AE`    | 6:05 م    | 12-hour    | Latin        | 1,234,567.5 |
| `ar-SA`, `ar-EG` | ٦:٠٥ م    | 12-hour    | Arabic-Indic | ١٬٢٣٤٬٥٦٧٫٥ |
| `ar-MA`          | 18:05     | 24-hour    | Latin        | 1.234.567,5 |
| `fr`             | 18:05     | 24-hour    | Latin        | 1 234 567,5 |
| `ru`, `uk`       | 18:05     | 24-hour    | Latin        | 1 234 567,5 |

What follows:

- **The region changes the output, not only the language.** If the app formats with the bare app language (`ar`), every Arabic reader gets Latin digits and a 12-hour clock on ICU 78. Older browser engines may default differently unless `numberingSystem` is set explicitly. If it formats with the browser's full locale (`ar-EG`), an Egyptian reader gets Arabic-Indic digits. These are two different products, and the spec should say which.
- **Digits can be forced.** `ar-EG-u-nu-latn`, or the `numberingSystem: 'latn'` option, gives Latin digits everywhere. Players compare times with the game's own UI and with UTC, which argues for one digit system. Apple's guidance notes that numeral use "varies among countries and regions".
- **Hour cycle can be forced.** `hourCycle: 'h23'` gives 24-hour times in every language. A mixed display (local time in 12-hour, UTC in 24-hour) is possible but may confuse. Indonesian uses a dot separator ("18.05") by default.
- **Local time with UTC alongside** (settled in the map) is two `Intl.DateTimeFormat` instances, one with `timeZone: 'UTC'`. The browser's zone comes from `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- **Ranges.** `formatRange` produces a localised slot range ("6:05 – 6:35 PM", "下午6:05至6:35").
- **Other formatters available in Node 24:** `Intl.RelativeTimeFormat`, `Intl.ListFormat`, `Intl.DurationFormat`. Browser support on older phones was not checked.
- **Purity.** Reading the browser's time zone or language is a side effect. In Foldkit that belongs in Flags or a Command, with the result stored in the Model. Formatting with an explicit locale and time zone is pure and can run in the view.
- **Chinese is two written forms.** `zh` resolves to Simplified conventions. `zh-TW` differs in time format and uses Traditional script. The map says "Chinese" without saying which. This is an open question for the map.

## 5. Choosing the language for a link opened from game chat

No primary source describes this scenario. What follows combines W3C guidance with the Foldkit mechanisms from section 1. Statements about game chat are my inference.

W3C guidance:

- On browser language: "It is not a good idea to use the HTTP Accept-Language header alone to determine the locale of the user", because "Many users never change the defaults". But it "may be a good starting point", and "care should be taken to allow the user to select the appropriate language and locale" ([Accept-Language used for locale setting](https://www.w3.org/International/questions/qa-accept-lang-locales)).
- On switching: language links "should not be hidden", should be written "in the language of the page they point to", and flags are "not appropriate for linking to pages that are simply translations". The choice can be remembered with a cookie or `localStorage` ([When to use language negotiation](https://www.w3.org/International/questions/qa-site-conneg)).

The mechanisms:

| Mechanism             | How it works in Foldkit                                                                                           | For                                                                                | Against                                                                                                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser language      | Flags read `navigator.languages`, and `init` picks the first supported match                                      | No action from the player. A phone's language is usually the player's own.         | Wrong when the device language is not the reading language. Unverified: what an in-game browser reports. Matching needs care (`zh-Hant`, `uk` with a `ru` second choice, regional Arabic). |
| Parameter in the link | A `lang` query parameter or path segment, parsed by `foldkit/route`                                               | The poll creator can share a link in a known language. Works when detection fails. | One link goes to a whole alliance, whose players read different languages. It carries the poll creator's language, not the reader's. Longer link in chat.                                  |
| Switcher in the app   | A Message updates the Model's locale. A Command saves it to `localStorage`. Flags read it back on the next visit. | Always correct once used. W3C says to offer it in every case.                      | One extra tap for a player who lands in the wrong language. Takes space on a phone screen. `localStorage` may not persist in an in-game browser (unverified).                              |
| Poll-level default    | The poll creator picks a default language, stored with the poll                                                   | Sensible for single-language alliances                                             | Needs backend storage, and does not help mixed alliances                                                                                                                                   |

These combine. A common order of precedence is: saved choice, then link parameter, then browser language, then a default. The decisions that remain are which of them to build, their order, and what the fallback language is.

Open points worth a device test rather than more reading:

- Whether links from the game's chat open in the system browser or in an embedded one, and what `navigator.languages` and `localStorage` do there.
- Whether a player who has the game set to one language and the phone set to another expects the game's language.

## Open questions for the map

1. Is "Chinese" Simplified, Traditional or both?
2. Should times and counts use one digit system and one hour cycle everywhere, or follow each player's region?
3. Should a horizontal time control mirror in Arabic, stay left-to-right, or be avoided by a vertical layout? This overlaps the input-UI tickets.
4. Who writes and maintains the translations: people editing the repo, or translators using external tools? This decides most of section 2.
5. Are all eight catalogues bundled, or loaded per language?
6. Which language-choice mechanisms are built, and in what order of precedence?

## Sources

- Installed packages: `foldkit` 0.170.0, `@foldkit/ui` 0.170.0, `tailwindcss` 4.3.3.
- Foldkit upstream at tag `foldkit@0.170.0`: [view docs](https://github.com/foldkit/foldkit/blob/foldkit%400.170.0/packages/website/src/page/core/view.md), [`documentLanguage.ts`](https://github.com/foldkit/foldkit/blob/foldkit%400.170.0/packages/website/src/snippet/documentLanguage.ts), [`flagsDefinition.ts`](https://github.com/foldkit/foldkit/blob/foldkit%400.170.0/packages/website/src/snippet/flagsDefinition.ts).
- npm registry and package READMEs for the versions listed in section 2, read on 2026-11-14.
- Paraglide docs: [basics](https://paraglidejs.com/basics), [variants](https://paraglidejs.com/variants).
- W3C Internationalization: [Structural markup and right-to-left text in HTML](https://www.w3.org/International/questions/qa-html-dir), [Inline markup and bidirectional text in HTML](https://www.w3.org/International/articles/inline-bidi-markup/), [Accept-Language used for locale setting](https://www.w3.org/International/questions/qa-accept-lang-locales), [When to use language negotiation](https://www.w3.org/International/questions/qa-site-conneg).
- [HTML Standard, Rendering](https://html.spec.whatwg.org/multipage/rendering.html), "The input element as a range control".
- Apple Human Interface Guidelines, [Right to left](https://developer.apple.com/design/human-interface-guidelines/right-to-left).
- Unicode CLDR, [Language plural rules](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html).
- `Intl` behaviour measured on Node.js 24.21.0 (ICU 78.3, CLDR 48.0).

Not verified, and marked as such above: Material Design's bidirectionality guidance, `@floating-ui/dom` behaviour in RTL, parameter typing in Lingui and i18next, precompiled FormatJS bundle size, browser support for newer `Intl` formatters on old phones, and everything about in-game browsers.
