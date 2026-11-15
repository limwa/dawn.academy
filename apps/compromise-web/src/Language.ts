import { Array, Option, pipe, Schema } from 'effect';

/** English first: it is the fallback, and the order the switcher lists them in. */
export const languages = ['en', 'es', 'id', 'zh', 'ar', 'fr', 'ru', 'uk'] as const;

export const Language = Schema.Literals(languages);
export type Language = typeof Language.Type;

export const fallbackLanguage: Language = 'en';

/** Which way the page runs in a language. */
export const directionOf = (language: Language): 'Ltr' | 'Rtl' =>
  language === 'ar' ? 'Rtl' : 'Ltr';

/** The tag the page declares in `<html lang>`. Chinese is Simplified. */
export const htmlLangOf = (language: Language): string => (language === 'zh' ? 'zh-Hans' : language);

/** Each language's own name for itself, which is what the switcher shows. */
export const languageNames: Record<Language, string> = {
  en: 'English',
  es: 'Español',
  id: 'Bahasa Indonesia',
  zh: '简体中文',
  ar: 'العربية',
  fr: 'Français',
  ru: 'Русский',
  uk: 'Українська',
};

/**
 * The plural forms each language needs, as the platform's plural rules name them. A catalogue entry
 * for a count gives every form its language has, so a language that forgets one does not compile.
 * `Language.test.ts` checks this table against the platform.
 */
export const pluralCategories = {
  en: ['one', 'other'],
  es: ['one', 'many', 'other'],
  id: ['other'],
  zh: ['other'],
  ar: ['zero', 'one', 'two', 'few', 'many', 'other'],
  fr: ['one', 'many', 'other'],
  ru: ['one', 'few', 'many', 'other'],
  uk: ['one', 'few', 'many', 'other'],
} as const satisfies Record<Language, ReadonlyArray<Intl.LDMLPluralRule>>;

export type PluralForms<L extends Language> = Record<
  (typeof pluralCategories)[L][number],
  string
>;

/** Picks the form a language uses for a count, from the platform's plural rules. */
export const pluralize = <L extends Language>(
  language: L,
  count: number,
  forms: PluralForms<L>,
): string => {
  const category: Intl.LDMLPluralRule = new Intl.PluralRules(language).select(count);
  const form: string | undefined = (forms as Partial<Record<Intl.LDMLPluralRule, string>>)[
    category
  ];
  return form ?? (forms as Record<'other', string>).other;
};

const isLanguage = Schema.is(Language);

/**
 * The language to start in: the one saved on this device, else the first of the phone's languages
 * the app is written in, else English. Every Chinese variant reads Simplified Chinese.
 */
export const chooseLanguage = (
  saved: string | undefined,
  phoneLanguages: ReadonlyArray<string>,
): Language =>
  pipe(
    Option.fromNullishOr(saved),
    Option.filter(isLanguage),
    Option.orElse(() =>
      Array.findFirst(
        Array.map(phoneLanguages, (tag) => tag.toLowerCase().split('-')[0] ?? ''),
        isLanguage,
      ),
    ),
    Option.getOrElse(() => fallbackLanguage),
  );
