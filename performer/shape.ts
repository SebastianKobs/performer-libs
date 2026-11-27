// ---------- performer/shape: a player's body as data, handed in by the caller, and checked as it comes in ----------

import type { LoudnessCurve } from './loudness.ts';

// A target's place, for a move timed by distance: any unit, the effector's speed in the same a ms
export interface Place {
  readonly x: number;
  readonly y: number;
}
// ms to move from one target to another, by the target moved from; read either way
export type TravelTimes = Readonly<Record<string, Readonly<Record<string, number>>>>;

// One effector, a hand, a foot or a finger, as the caller describes it
//   name: unique in its performer
//   reach: the targets it can play
//   strokeInterval: ms, the shortest time between two single strokes, above 0
//   bounceInterval: ms, the shortest inside a bounced double on one target, at most the stroke interval; none, no doubles
//   travel: ms between two targets; else `speed`, in place units a ms, between the performer's places; else no time
//   loudness: its own loudness curve, over the performer's
export interface EffectorShape {
  readonly name: string;
  readonly reach: readonly string[];
  readonly strokeInterval: number;
  readonly bounceInterval?: number;
  readonly travel?: TravelTimes;
  readonly speed?: number;
  readonly loudness?: LoudnessCurve;
}

// A player's body: its effectors, the targets' places where a speed times a move, the groups whose effectors never sound
// together, and the loudness curve of every effector without its own
export interface PerformerShape {
  readonly effectors: readonly EffectorShape[];
  readonly places?: Readonly<Record<string, Place>>;
  readonly apart?: readonly (readonly string[])[];
  readonly loudness?: LoudnessCurve;
}

// The shape as it came, or an error saying the first thing wrong with it
export function checkedShape(shape: PerformerShape): PerformerShape {
  const names = new Set<string>();
  for (const effector of shape.effectors) {
    if (names.has(effector.name)) {
      throw new Error(`A performer names each effector once: ${effector.name} is there twice`);
    }
    names.add(effector.name);
    checkEffector(effector, shape.places ?? {});
  }
  checkApart(shape.apart ?? [], names);
  checkCurve(shape.loudness, 'the performer');
  return shape;
}

function checkEffector(effector: EffectorShape, places: Readonly<Record<string, Place>>): void {
  const { name, strokeInterval, bounceInterval, speed } = effector;
  if (!(strokeInterval > 0)) {
    throw new Error(`The effector ${name}: its stroke interval is above 0, not ${strokeInterval}`);
  }
  if (bounceInterval !== undefined && !(bounceInterval > 0 && bounceInterval <= strokeInterval)) {
    throw new Error(
      `The effector ${name}: its bounce interval is above 0 and at most its stroke interval, not ${bounceInterval}`,
    );
  }
  if (speed !== undefined) {
    checkPlaces(effector, places);
  }
  checkCurve(effector.loudness, `the effector ${name}`);
}

// a move timed by distance needs each target's place
function checkPlaces(effector: EffectorShape, places: Readonly<Record<string, Place>>): void {
  const unplaced = effector.reach.find((target) => places[target] === undefined);
  if (unplaced !== undefined) {
    throw new Error(
      `The effector ${effector.name} moves at a speed, so each target needs its place: ${unplaced} has none`,
    );
  }
}

function checkApart(apart: readonly (readonly string[])[], names: ReadonlySet<string>): void {
  const unknown = apart.flat().find((name) => !names.has(name));
  if (unknown !== undefined) {
    throw new Error(`A group kept apart names effectors of the performer: there is no ${unknown}`);
  }
}

// a curve, where one is given: at least a point, its rests rising, each cap from 0 to 1
function checkCurve(curve: LoudnessCurve | undefined, whose: string): void {
  if (curve === undefined) {
    return;
  }
  if (curve.length === 0) {
    throw new Error(`The loudness curve of ${whose} has at least one point`);
  }
  if (curve.some(({ rest }, index) => index > 0 && rest <= (curve[index - 1]?.rest ?? -Infinity))) {
    throw new Error(`The loudness curve of ${whose}: each point's rest rising from the one before`);
  }
  const wrong = curve.find(({ cap }) => !(cap >= 0 && cap <= 1));
  if (wrong !== undefined) {
    throw new Error(`The loudness curve of ${whose}: each cap from 0 to 1, not ${wrong.cap}`);
  }
}
