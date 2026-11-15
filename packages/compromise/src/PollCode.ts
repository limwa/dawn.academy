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

/** Every code tried was already in use. */
export class NoFreePollCode extends Schema.TaggedError<NoFreePollCode>()('NoFreePollCode', {
  attempts: Schema.Number,
}) {}

/**
 * Picks random codes until `tryClaim` accepts one, so a collision with an
 * existing poll is retried with a new code.
 */
export const claimFreshPollCode = <E, R>(
  tryClaim: (code: PollCode) => Effect.Effect<boolean, E, R>,
  attempts = 5,
): Effect.Effect<PollCode, E | NoFreePollCode, R> => {
  const attempt = (remaining: number): Effect.Effect<PollCode, E | NoFreePollCode, R> =>
    remaining <= 0
      ? Effect.fail(new NoFreePollCode({ attempts }))
      : generatePollCode.pipe(
          Effect.flatMap((code) =>
            Effect.flatMap(tryClaim(code), (claimed) =>
              claimed ? Effect.succeed(code) : attempt(remaining - 1),
            ),
          ),
        );
  return attempt(attempts);
};
