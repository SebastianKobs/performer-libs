// ---------- feel/dynamics: how hard a player strikes, a ladder of levels shaped round accents ----------
// Velocities run from 0 to 1, the caller's to scale to its medium. A level names a range; humanize spreads a stroke
// within it; the contour shapes the strokes round each accent; the dynamics control scales them all. Intensity, how
// hard the player drives, picks a tier apart from the velocities, for the caller to map to a sound. Last, the performer's
// loudness cap: inside phrase(), so no caller can skip it or shape a stroke past what the body can play.
import type { Randomness } from '../generative/randomness/index.ts';
import type { Performer } from '../performer/index.ts';
import { cappedVelocities } from './capped-velocities.ts';
import { contoured, DEFAULT_CONTOUR, type AccentContour, type ContourStroke } from './contour.ts';
import { VoiceDraws } from './voice-draws.ts';

// A level's velocities, from 0 to 1, low at most high
export interface VelocityRange {
  readonly low: number;
  readonly high: number;
}
// The levels by name
export type DynamicsLadder = Readonly<Record<string, VelocityRange>>;
// A tier of intensity: its name, from the intensity where it starts
export interface IntensityTier {
  readonly from: number;
  readonly name: string;
}

// A player's dynamics: the performer whose body caps them, its ladder, its accent contour and its intensity tiers, each
// a default where not given
export interface DynamicsShape {
  readonly performer: Performer;
  readonly ladder?: DynamicsLadder;
  readonly contour?: AccentContour;
  readonly tiers?: readonly IntensityTier[];
}
// The controls for a phrase, each from 0 to 1: dynamics scales the ladder, intensity picks a tier, humanize spreads each
// stroke within its range
export interface DynamicsControls {
  readonly dynamics: number;
  readonly intensity: number;
  readonly humanize: number;
}
// A phrase's stroke: its level, the effector playing it, its target and its time in ms, which the cap reads
export interface PhraseStroke extends ContourStroke {
  readonly effector: string;
  readonly target: string;
  readonly time: number;
}
// A stroke's velocity and the tier its intensity picked, none where no tier starts that low
export interface StrokeDynamics {
  readonly velocity: number;
  readonly tier: string | undefined;
}

// Four levels, an accent's middle about twice the normal's, as measured on players; a ghost well under both
export const DEFAULT_LADDER: DynamicsLadder = Object.freeze({
  ghost: { low: 0.1, high: 0.2 },
  soft: { low: 0.25, high: 0.35 },
  normal: { low: 0.4, high: 0.5 },
  accent: { low: 0.8, high: 0.95 },
});
// Three tiers, evenly placed: a caller maps each to a sound, its own names in place of these
export const DEFAULT_TIERS: readonly IntensityTier[] = Object.freeze([
  { from: 0, name: 'low' },
  { from: 0.4, name: 'middle' },
  { from: 0.75, name: 'high' },
]);

// A player's dynamics. Each voice draws from its own fork, by its name, and goes on drawing phrase after phrase, so a
// voice added changes no other's velocities.
export class Dynamics {
  readonly #performer: Performer;
  readonly #ladder: DynamicsLadder;
  readonly #contour: AccentContour;
  readonly #tiers: readonly IntensityTier[];
  readonly #voices: VoiceDraws;

  constructor(
    { performer, ladder = DEFAULT_LADDER, contour = DEFAULT_CONTOUR, tiers = DEFAULT_TIERS }: DynamicsShape,
    randomness: Randomness,
  ) {
    this.#voices = new VoiceDraws(randomness);
    this.#performer = performer;
    this.#ladder = ladder;
    this.#contour = contour;
    this.#tiers = [...tiers].sort((one, other) => one.from - other.from);
  }

  // A phrase's strokes, each its level, effector, target and time: each velocity drawn within its level's range,
  // contoured, scaled by dynamics and held from 0 to 1, then held under the performer's loudness cap; each with the
  // tier intensity picks
  phrase(
    voice: string,
    strokes: readonly PhraseStroke[],
    { dynamics, intensity, humanize }: DynamicsControls,
  ): StrokeDynamics[] {
    const draws = this.#voices.of(voice);
    const spread = Math.min(1, Math.max(0, humanize));
    const drawn = strokes.map(({ level }) => withinRange(this.#rangeOf(level), draws.next(), spread));
    const shaped = contoured(drawn, strokes, this.#contour).map((velocity) =>
      Math.min(1, Math.max(0, velocity * dynamics)),
    );
    const capped = cappedVelocities(
      this.#performer,
      strokes.map(({ effector, target, time }, index) => ({ effector, target, time, velocity: shaped[index] ?? 0 })),
    );
    const tier = this.#tierAt(intensity);
    return capped.map((velocity) => ({ velocity, tier }));
  }

  #rangeOf(level: string): VelocityRange {
    const range = this.#ladder[level];
    if (range === undefined) {
      throw new Error(`The dynamics' ladder has no level named ${level}`);
    }
    return range;
  }

  // the last tier starting at or below the intensity
  #tierAt(intensity: number): string | undefined {
    return this.#tiers.findLast(({ from }) => from <= intensity)?.name;
  }
}

// a velocity in a range: its middle, moved by the draw as far as the spread lets, all the way to an edge at spread 1
function withinRange({ low, high }: VelocityRange, draw: number, spread: number): number {
  return (low + high) / 2 + (draw - 0.5) * (high - low) * spread;
}
