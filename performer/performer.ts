// ---------- performer/performer: a player's body and the rules it implies, asked by effector name ----------

import { capAfterRest, DEFAULT_LOUDNESS_CURVE, type LoudnessCurve } from './loudness.ts';
import { checkedShape, type EffectorShape, type PerformerShape } from './shape.ts';
import { checkedStroke, type PlayedStroke, type Stroke, type StrokeCheck } from './stroke.ts';

// A player's body, from its shape, checked as it comes in. Pure: it keeps no strokes, the caller hands in each
// effector's last one.
export class Performer {
  readonly #shape: PerformerShape;
  readonly #effectors: ReadonlyMap<string, EffectorShape>;

  constructor(shape: PerformerShape) {
    this.#shape = checkedShape(shape);
    this.#effectors = new Map(shape.effectors.map((effector) => [effector.name, effector]));
  }

  // the effectors' names, in the order the shape gives them
  get effectorNames(): readonly string[] {
    return [...this.#effectors.keys()];
  }

  // The longest stroke interval or move of any effector, in ms: a stroke further back than this limits no stroke,
  // so what came before it can be forgotten
  get longestLimit(): number {
    let longest = 0;
    for (const effector of this.#effectors.values()) {
      longest = Math.max(longest, effector.strokeInterval, this.#longestMove(effector));
    }
    return longest;
  }

  // the effectors that reach a target, in the shape's order
  effectorsReaching(target: string): readonly string[] {
    return this.effectorNames.filter((name) => this.#effector(name).reach.includes(target));
  }

  // ms to move between two targets: the effector's table, read either way; else the distance at its speed; else none
  travelTime(effectorName: string, from: string, to: string): number {
    if (from === to) {
      return 0;
    }
    const effector = this.#effector(effectorName);
    const listed = effector.travel?.[from]?.[to] ?? effector.travel?.[to]?.[from];
    if (listed !== undefined) {
      return listed;
    }
    return this.#distance(from, to) / (effector.speed ?? Infinity);
  }

  // whether the effector can play a stroke after its last one, none where it hasn't played yet, and why not
  checkStroke(effectorName: string, previous: PlayedStroke | undefined, stroke: Stroke): StrokeCheck {
    const effector = this.#effector(effectorName);
    const travel = previous === undefined ? 0 : this.travelTime(effectorName, previous.target, stroke.target);
    return checkedStroke(effector, previous, stroke, travel);
  }

  // Whether these effectors may sound at once: none named twice, since an effector plays one target at a time,
  // and no two of a group kept apart
  maySoundTogether(effectorNames: readonly string[]): boolean {
    if (new Set(effectorNames).size < effectorNames.length) {
      return false;
    }
    const apart = this.#shape.apart ?? [];
    return apart.every((group) => effectorNames.filter((name) => group.includes(name)).length <= 1);
  }

  // The loudest the effector can play a stroke, from 0 to 1 of its full loudness: its curve read at the time it had to
  // lift, the time since its last stroke less the time moving, in its stroke intervals. Full where it hasn't played yet.
  loudnessCap(effectorName: string, previous: PlayedStroke | undefined, stroke: Stroke): number {
    const effector = this.#effector(effectorName);
    if (previous === undefined) {
      return 1;
    }
    const moving = this.travelTime(effectorName, previous.target, stroke.target);
    const rest = (stroke.time - previous.time - moving) / effector.strokeInterval;
    return capAfterRest(this.#curveOf(effector), rest);
  }

  #effector(name: string): EffectorShape {
    const effector = this.#effectors.get(name);
    if (effector === undefined) {
      throw new Error(`The performer has no effector named ${name}`);
    }
    return effector;
  }

  #curveOf(effector: EffectorShape): LoudnessCurve {
    return effector.loudness ?? this.#shape.loudness ?? DEFAULT_LOUDNESS_CURVE;
  }

  // the longest move between two of its targets
  #longestMove(effector: EffectorShape): number {
    let longest = 0;
    for (const from of effector.reach) {
      for (const to of effector.reach) {
        longest = Math.max(longest, this.travelTime(effector.name, from, to));
      }
    }
    return longest;
  }

  // how far apart two targets' places are; none where either has no place
  #distance(from: string, to: string): number {
    const start = this.#shape.places?.[from];
    const end = this.#shape.places?.[to];
    if (start === undefined || end === undefined) {
      return 0;
    }
    return Math.hypot(end.x - start.x, end.y - start.y);
  }
}
