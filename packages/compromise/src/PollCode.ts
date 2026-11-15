import * as Effect from 'effect/Effect';
import * as Random from 'effect/Random';
import * as Schema from 'effect/Schema';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE_LENGTH = 6;

/** The code of a poll: 6 characters from lowercase letters and digits, without `0`, `o`, `1`, `l` and `i`. */
export const PollCode = Schema.String.check(Schema.isPattern(/^[a-hj-km-np-z2-9]{6}$/));
export type PollCode = typeof PollCode.Type;

const randomCharacter = Effect.map(
  Random.nextIntBetween(0, ALPHABET.length, { halfOpen: true }),
  (index) => ALPHABET.charAt(index),
);

export const generatePollCode: Effect.Effect<PollCode> = Effect.map(
  Effect.all(
    Array.from({ length: CODE_LENGTH }, () => randomCharacter),
    { concurrency: 1 },
  ),
  (characters) => characters.join(''),
);
