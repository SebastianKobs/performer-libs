// ---------- feel/shared-drift: one slow wander for the whole player, its spread 1, stepped by the caller ----------

import { Drift, PinkNoise } from '../generative/noise/index.ts';
import type { Randomness } from '../generative/randomness/index.ts';

// How the drift wanders
//   pink: 1/f noise from so many sources, each an octave of memory; listeners prefer it to independent jitter
//   bounded: a random walk moving up to `step` of its range a step, held within it
export type DriftKind =
  { readonly kind: 'pink'; readonly sources: number } | { readonly kind: 'bounded'; readonly step: number };

// eight sources, about eight octaves of 1/f below the step: a bar's step remembers some 128 bars
export const DEFAULT_DRIFT: DriftKind = Object.freeze({ kind: 'pink', sources: 8 });

// A drift's value with a spread (a standard deviation) of 1, whatever its kind, so a size scales it as asked.
// Pink is the mean of its sources, each even in [−1, 1) with a spread of 1/√3: the mean of n has 1/√(3n).
// A bounded walk spends its time evenly within ±1: a spread of 1/√3.
export class SharedDrift {
  readonly #noise: PinkNoise | Drift;
  readonly #scale: number;

  constructor(kind: DriftKind, randomness: Randomness) {
    if (kind.kind === 'pink') {
      this.#noise = new PinkNoise(kind.sources, randomness);
      this.#scale = Math.sqrt(3 * kind.sources);
      return;
    }
    this.#noise = new Drift({ step: kind.step, limit: 1 }, randomness);
    this.#scale = Math.sqrt(3);
  }

  get value(): number {
    return this.#noise.value * this.#scale;
  }

  step(): void {
    this.#noise.step();
  }
}
