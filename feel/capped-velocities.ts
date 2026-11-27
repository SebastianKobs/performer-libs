// ---------- feel/capped-velocities: the body's loudness cap, applied last ----------

import type { Performer, PlayedStroke } from '../performer/index.ts';

// A stroke with its velocity: who plays it, on what, when in ms, and how hard, from 0 to 1
export interface VelocityStroke {
  readonly effector: string;
  readonly target: string;
  readonly time: number;
  readonly velocity: number;
}

// Each velocity held under the performer's loudness cap, by its effector's last stroke before it in time; in the
// strokes' order, which needn't be in time. Applied last, after every other shaping, so nothing raises a stroke past it.
export function cappedVelocities(performer: Performer, strokes: readonly VelocityStroke[]): number[] {
  const inTime = [...strokes.keys()].sort((one, other) => (strokes[one]?.time ?? 0) - (strokes[other]?.time ?? 0));
  const capped = strokes.map(({ velocity }) => velocity);
  const last = new Map<string, PlayedStroke>();
  for (const place of inTime) {
    const stroke = strokes[place];
    if (stroke === undefined) {
      continue;
    }
    const cap = performer.loudnessCap(stroke.effector, last.get(stroke.effector), stroke);
    capped[place] = Math.min(stroke.velocity, cap);
    last.set(stroke.effector, { time: stroke.time, target: stroke.target, bounced: false });
  }
  return capped;
}
