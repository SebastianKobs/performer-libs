// ---------- feel/dynamics: how hard a player strikes, a ladder of levels shaped round accents ----------
// Velocities run from 0 to 1, the caller's to scale to its medium. A level names a range; humanize spreads a stroke
// within it; the contour shapes the strokes round each accent; the dynamics control scales them all. Intensity, how
// hard the player drives, picks a tier apart from the velocities, for the caller to map to a sound.
import type { Randomness } from '../generative/randomness/index.ts';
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

// A player's dynamics: its ladder, its accent contour and its intensity tiers, each a default where not given
export interface DynamicsShape {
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
  readonly #ladder: DynamicsLadder;
  readonly #contour: AccentContour;
  readonly #tiers: readonly IntensityTier[];
  readonly #voices: VoiceDraws;

  constructor(
    { ladder = DEFAULT_LADDER, contour = DEFAULT_CONTOUR, tiers = DEFAULT_TIERS }: DynamicsShape,
    randomness: Randomness,
  ) {
    this.#voices = new VoiceDraws(randomness);
    this.#ladder = ladder;
    this.#contour = contour;
    this.#tiers = [...tiers].sort((one, other) => one.from - other.from);
  }

  // A phrase's strokes, each its level and the effector playing it where the caller names one: each velocity drawn
  // within its level's range, contoured, scaled by dynamics and held from 0 to 1; each with the tier intensity picks
  phrase(
    voice: string,
    strokes: readonly ContourStroke[],
    { dynamics, intensity, humanize }: DynamicsControls,
  ): StrokeDynamics[] {
    const draws = this.#voices.of(voice);
    const spread = Math.min(1, Math.max(0, humanize));
    const drawn = strokes.map(({ level }) => withinRange(this.#rangeOf(level), draws.next(), spread));
    const tier = this.#tierAt(intensity);
    return contoured(drawn, strokes, this.#contour).map((velocity) => ({
      velocity: Math.min(1, Math.max(0, velocity * dynamics)),
      tier,
    }));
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
