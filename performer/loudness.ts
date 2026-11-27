// ---------- performer/loudness: the loudest an effector can strike, capped by how little time it had to lift ----------
// Loudness comes from how high an effector lifts before it strikes, and lifting takes time: the sooner a stroke follows the
// last, and the more of that time went on moving to another target, the lower it starts and the softer it lands.
import { valueBetween } from '../audio/base/util/index.ts';

// A point of a loudness curve
//   rest: the time free to lift, the time since the last stroke less the time moving, in the effector's stroke intervals
//   cap: the loudest stroke then, from 0 to 1 of the effector's full loudness
export interface LoudnessPoint {
  readonly rest: number;
  readonly cap: number;
}
// Points rising in rest, a line between each two, held before the first and after the last
export type LoudnessCurve = readonly LoudnessPoint[];

// A starting shape, not a measurement: a stroke with no time to lift at under a third of full, one at the stroke interval at
// 0.7, full from three intervals on. A caller with measured strokes, velocity against interval, hands its own.
export const DEFAULT_LOUDNESS_CURVE: LoudnessCurve = Object.freeze([
  { rest: 0, cap: 0.3 },
  { rest: 0.5, cap: 0.5 },
  { rest: 1, cap: 0.7 },
  { rest: 2, cap: 0.9 },
  { rest: 3, cap: 1 },
]);

// The cap after a rest, in stroke intervals, read off the curve
export function capAfterRest(curve: LoudnessCurve, rest: number): number {
  return valueBetween(
    curve,
    rest,
    (point) => point.rest,
    (point) => point.cap,
  );
}
