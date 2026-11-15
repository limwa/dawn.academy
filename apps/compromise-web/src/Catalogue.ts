import { ar } from './catalogues/ar';
import { en } from './catalogues/en';
import { es } from './catalogues/es';
import { fr } from './catalogues/fr';
import { id } from './catalogues/id';
import { ru } from './catalogues/ru';
import { uk } from './catalogues/uk';
import { zh } from './catalogues/zh';
import type { Language } from './Language';
import type { Messages } from './Messages';

export {
  chooseLanguage,
  directionOf,
  fallbackLanguage,
  htmlLangOf,
  Language,
  languageNames,
  languages,
  pluralize,
} from './Language';
export type { Messages } from './Messages';

/** Declared as a record over every language, so adding a language to `Language` demands its text. */
export const catalogues: Record<Language, Messages> = { en, es, id, zh, ar, fr, ru, uk };
