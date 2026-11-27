// ---------- feel/stroke-spacing: no stroke played closer to its effector's last than the body allows ----------
// Feel moves each stroke off its place; two strokes of one effector moved toward each other could come closer than it
// can play. Each is held no earlier than its effector's last played stroke plus the shortest interval the performer
// allows, which takes back the part of the move that pulls it early, and only past that moves it later than its place.
import type { Performer, PlayedStroke } from '../performer/index.ts';
import { placesInTime } from './time-order.ts';

// A stroke to space: who plays it, on what; where it stands before feel moves it, and where feel would play it, in ms
export interface SpacedStroke {
  readonly effector: string;
  readonly target: string;
  readonly time: number;
  readonly played: number;
}

// Each effector's last played stroke, kept from call to call, so the last stroke of one phrase limits the first of the
// next. The times run on one timeline.
export class StrokeSpacing {
  readonly #performer: Performer;
  readonly #last = new Map<string, PlayedStroke>();

  constructor(performer: Performer) {
    this.#performer = performer;
  }

  // Each stroke's played time, in the strokes' order: taken per effector in the order they stand, each held no earlier
  // than the performer allows after its effector's last. Refused where an effector can't reach its stroke's target.
  held(strokes: readonly SpacedStroke[]): number[] {
    const held = strokes.map(({ played }) => played);
    for (const place of placesInTime(strokes)) {
      const stroke = strokes[place];
      if (stroke === undefined) {
        continue;
      }
      const played = this.#heldStroke(stroke, place);
      this.#last.set(stroke.effector, played);
      held[place] = played.time;
    }
    return held;
  }

  // the stroke where feel plays it, or, where that comes too soon, at the earliest its effector allows
  #heldStroke(stroke: SpacedStroke, place: number): PlayedStroke {
    const previous = this.#last.get(stroke.effector);
    const check = this.#performer.checkStroke(stroke.effector, previous, {
      time: stroke.played,
      target: stroke.target,
    });
    if (check.possible) {
      return check.played;
    }
    if (check.reason === 'out of reach') {
      throw new Error(`A timed stroke ${place}: its effector ${stroke.effector} can't reach ${stroke.target}`);
    }
    const earliest = (previous?.time ?? 0) + check.shortest;
    const atEarliest = this.#performer.checkStroke(stroke.effector, previous, {
      time: earliest,
      target: stroke.target,
    });
    if (atEarliest.possible) {
      return atEarliest.played;
    }
    // the sum's rounding left it a hair short of the interval: a full stroke there
    return { time: earliest, target: stroke.target, bounced: false };
  }
}
