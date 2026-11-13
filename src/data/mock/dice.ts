/**
 * Repeatable "random" numbers. The simulated capture must invent flights,
 * but the same search has to produce the same flights every time (tests and
 * screenshots depend on it), so `Math.random()` is not an option. These dice
 * are seeded with a text, here the search id, and always roll the same
 * sequence for the same text.
 */

export interface Dice {
  /** A whole number from 0 up to, but not including, `sides`. */
  roll(sides: number): number;
}

// A classic "linear congruential generator": multiply, add, keep the
// remainder. With these numbers every step stays a whole number that
// JavaScript can represent exactly.
const MODULUS = 2 ** 32;
const MULTIPLIER = 1_664_525;
const INCREMENT = 1_013_904_223;

/** Ids that differ by one character start out close together; a few extra steps pull them apart. */
const WARM_UP_STEPS = 4;

export function createDice(seedText: string): Dice {
  let value = 0;
  for (const character of seedText) {
    value = (value * 31 + character.charCodeAt(0)) % MODULUS;
  }

  function step(): number {
    value = (value * MULTIPLIER + INCREMENT) % MODULUS;
    return value;
  }

  for (let count = 0; count < WARM_UP_STEPS; count += 1) step();

  return {
    roll: (sides) => Math.floor((step() / MODULUS) * sides),
  };
}
