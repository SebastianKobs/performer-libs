// ---------- feel/timing: where a player's strokes land off the grid, a shared drift and each voice's own residual ----------
// A stroke's offset is its voice's template offset, the player's style, plus a random part scaled by humanize: the drift
// every voice shares, so they move together, and a residual each voice draws alone. Deterministic per seed. Last, inside
// phrase(), no stroke comes closer to its effector's last than the performer allows, so no caller can skip it.
import { normalDraw } from '../generative/noise/index.ts';
import type { Randomness } from '../generative/randomness/index.ts';
import type { Performer } from '../performer/index.ts';
import {
  beatsToMs,
  msToBeats,
  timingOffset,
  type GridPosition,
  type TimingTemplate,
} from '../audio/music/meter/index.ts';
import { DEFAULT_DRIFT, SharedDrift, type DriftKind } from './shared-drift.ts';
import { StrokeSpacing, type SpacedStroke } from './stroke-spacing.ts';
import { VoiceDraws } from './voice-draws.ts';

// How far a player strays at humanize 1, the sizes measured on players and scaled down, never up
//   spreadMs, spreadOfBeat: the random part's spread (a standard deviation), so many ms plus a share of a beat's length
//   shared: the share of its variance the shared drift carries, from 0 to 1; the residuals carry the rest
//   limit: the farthest the random part moves a stroke, in spreads
export interface TimingSizes {
  readonly spreadMs: number;
  readonly spreadOfBeat: number;
  readonly shared: number;
  readonly limit: number;
}

// A player's timing: the performer whose body spaces its strokes; humanize from 0 to 1, held there; its sizes, its
// drift's kind, and each voice's template by name
export interface TimingShape {
  readonly performer: Performer;
  readonly humanize: number;
  readonly sizes?: TimingSizes;
  readonly drift?: DriftKind;
  readonly templates?: Readonly<Record<string, TimingTemplate>>;
}

// A stroke to time: its voice, its grid position, the effector playing it and its target, and its time: where it stands
// in ms before feel moves it, on the swung grid, its template not yet added. One timeline from phrase to phrase.
export interface TimingStroke {
  readonly voice: string;
  readonly position: GridPosition;
  readonly effector: string;
  readonly target: string;
  readonly time: number;
}

// A stroke's offset from its grid position, late positive, in ms and in beats at the tempo
export interface TimingOffset {
  readonly ms: number;
  readonly beats: number;
}

// Drummers to a click, as an example: 4 ms plus 1.2% of the beat, 10 ms at 120 bpm; voices correlated at 0.85 up to
// 120 bpm; past three spreads a stroke sounds like a slip, not a feel
export const DEFAULT_TIMING_SIZES: TimingSizes = Object.freeze({
  spreadMs: 4,
  spreadOfBeat: 0.012,
  shared: 0.85,
  limit: 3,
});

// A player's timing. The drift moves only when the caller steps it, a beat or a bar; each voice draws its residual from
// its own fork, by its name, so a voice added changes no other voice's offsets. Each effector's last played stroke is
// kept from phrase to phrase, so it limits the next phrase's first.
export class Timing {
  readonly #humanize: number;
  readonly #sizes: TimingSizes;
  readonly #templates: Readonly<Record<string, TimingTemplate>>;
  readonly #drift: SharedDrift;
  readonly #voices: VoiceDraws;
  readonly #spacing: StrokeSpacing;

  constructor(
    { performer, humanize, sizes = DEFAULT_TIMING_SIZES, drift = DEFAULT_DRIFT, templates = {} }: TimingShape,
    randomness: Randomness,
  ) {
    this.#voices = new VoiceDraws(randomness);
    this.#spacing = new StrokeSpacing(performer);
    this.#humanize = Math.min(1, Math.max(0, humanize));
    this.#sizes = checkedSizes(sizes);
    this.#templates = templates;
    this.#drift = new SharedDrift(drift, randomness.fork('drift'));
  }

  // the shared drift a step on
  step(): void {
    this.#drift.step();
  }

  // Each stroke's offset, in the strokes' order: its voice's template at its position, plus the drift and a residual
  // drawn for it, scaled by humanize and held within the limit, each drawn in the order given; then each held no
  // earlier than its effector's last played stroke plus the shortest interval the performer allows. Refused where an
  // effector can't reach its stroke's target.
  phrase(strokes: readonly TimingStroke[], tempo: number): TimingOffset[] {
    const drawn = strokes.map(({ voice, position }) => this.#offset(voice, position, tempo));
    const spaced = strokes.map(({ effector, target, time }, place) => ({
      effector,
      target,
      time,
      played: time + (drawn[place]?.ms ?? 0),
    }));
    const played = this.#spacing.held(spaced);
    return drawn.map((offset, place) => heldOffset(offset, spaced[place], played[place], tempo));
  }

  // a stroke's offset as drawn: its voice's template at its position, plus the drift and a residual drawn for it,
  // scaled by humanize and held within the limit
  #offset(voice: string, position: GridPosition, tempo: number): TimingOffset {
    const styleBeats = this.#styleBeats(voice, position, tempo);
    const randomMs = this.#randomMs(voice, tempo);
    return { ms: beatsToMs(styleBeats, tempo) + randomMs, beats: styleBeats + msToBeats(randomMs, tempo) };
  }

  // the voice's template offset, in beats; none for a voice without one
  #styleBeats(voice: string, position: GridPosition, tempo: number): number {
    const template = this.#templates[voice];
    if (template === undefined) {
      return 0;
    }
    return timingOffset(position, template, tempo);
  }

  // the drift's share and the voice's residual, at the spread for this tempo; drawn at any humanize, so it changes no draw
  #randomMs(voice: string, tempo: number): number {
    const { spreadMs, spreadOfBeat, shared, limit } = this.#sizes;
    const spread = spreadMs + spreadOfBeat * beatsToMs(1, tempo);
    const residual = normalDraw(this.#voices.of(voice));
    const unscaled = spread * (Math.sqrt(shared) * this.#drift.value + Math.sqrt(1 - shared) * residual);
    const capped = Math.min(limit * spread, Math.max(-limit * spread, unscaled));
    // + 0 turns −0 into 0
    return capped * this.#humanize + 0;
  }
}

// The offset as drawn where the stroke plays where it was drawn; else the offset to where it was held, in ms and beats
function heldOffset(
  drawn: TimingOffset,
  stroke: SpacedStroke | undefined,
  played: number | undefined,
  tempo: number,
): TimingOffset {
  if (stroke === undefined || played === undefined || played === stroke.played) {
    return drawn;
  }
  const ms = played - stroke.time;
  return { ms, beats: msToBeats(ms, tempo) };
}

// the sizes as they came, or an error saying the first thing wrong
function checkedSizes(sizes: TimingSizes): TimingSizes {
  if (!(sizes.shared >= 0 && sizes.shared <= 1)) {
    throw new Error(`A timing's shared share is from 0 to 1, not ${sizes.shared}`);
  }
  if (!(sizes.spreadMs >= 0 && sizes.spreadOfBeat >= 0)) {
    throw new Error(
      `A timing's spread, in ms and of a beat, is 0 or more, not ${sizes.spreadMs} and ${sizes.spreadOfBeat}`,
    );
  }
  if (!(sizes.limit > 0)) {
    throw new Error(`A timing's limit, in spreads, is above 0, not ${sizes.limit}`);
  }
  return sizes;
}
