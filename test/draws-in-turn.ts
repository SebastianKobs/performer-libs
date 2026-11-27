// ---------- a stand-in for the draws a rule takes: the values given, in turn ----------
// Typed by generative-libs' Randomness, reached through its entry in the mount, so the type check proves the mount resolves.
import { type Randomness } from '../generative/randomness/index.ts';

// a Randomness drawing the values given in turn, again from the first after the last; a fork draws them from the start
export function drawsInTurn(values: readonly number[]): Randomness {
  let drawn = 0;
  return {
    next: () => values[drawn++ % values.length] ?? 0,
    fork: () => drawsInTurn(values),
  };
}
