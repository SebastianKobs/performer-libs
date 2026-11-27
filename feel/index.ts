// ---------- feel: how a player's timing and dynamics move away from the grid, deterministic per seed ----------
// Its parts: one slow drift for the whole player (shared-drift.ts); each voice's own draws (voice-draws.ts); strokes
// taken in time (time-order.ts); timing, a template, the drift and each voice's residual, scaled by humanize and capped
// (timing.ts), each stroke then held to its effector's limits inside Timing.phrase(), not a step of the face, so no
// caller skips it (stroke-spacing.ts); a ladder of levels, accents shaped round (contour.ts), dynamics and intensity
// (dynamics.ts); the body's loudness cap, applied last inside Dynamics.phrase(), likewise (capped-velocities.ts).
// Uses performer/, generative/randomness/ and generative/noise/ for its draws and drift, audio/music/meter/ for
// templates and tempo
export { DEFAULT_CONTOUR, type AccentContour, type ContourStroke } from './contour.ts';
export {
  DEFAULT_LADDER,
  DEFAULT_TIERS,
  Dynamics,
  type DynamicsControls,
  type DynamicsLadder,
  type DynamicsShape,
  type IntensityTier,
  type PhraseStroke,
  type StrokeDynamics,
  type VelocityRange,
} from './dynamics.ts';
export { DEFAULT_DRIFT, type DriftKind } from './shared-drift.ts';
export {
  DEFAULT_TIMING_SIZES,
  Timing,
  type TimingOffset,
  type TimingShape,
  type TimingSizes,
  type TimingStroke,
} from './timing.ts';
