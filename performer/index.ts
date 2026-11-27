// ---------- performer: a player's body as data, and the rules it implies ----------
// Its parts: the body's shape, effectors with their reach, stroke intervals and moves, checked as it comes in (shape.ts);
// whether a stroke can follow an effector's last, and why not (stroke.ts); the loudest stroke after so short a rest
// (loudness.ts); the body asked by effector name (performer.ts). Uses audio/base/util/ for a curve read between its points
export { DEFAULT_LOUDNESS_CURVE, type LoudnessCurve, type LoudnessPoint } from './loudness.ts';
export { Performer } from './performer.ts';
export type { EffectorShape, PerformerShape, Place, TravelTimes } from './shape.ts';
export type { PlayedStroke, Stroke, StrokeCheck } from './stroke.ts';
