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
// strokes' order, which needn't be in time. Dynamics.phrase() applies it last, so nothing shapes a stroke past it.
// A bounce inside a double takes its energy from the rebound of the stroke before it: it is held at that stroke's
// velocity, not at the rest curve, which would read its short interval as a stroke with no time to lift.
export function cappedVelocities(performer: Performer, strokes: readonly VelocityStroke[]): number[] {
  const inTime = [...strokes.keys()].sort((one, other) => (strokes[one]?.time ?? 0) - (strokes[other]?.time ?? 0));
  const capped = strokes.map(({ velocity }) => velocity);
  const last = new Map<string, { readonly played: PlayedStroke; readonly velocity: number }>();
  for (const place of inTime) {
    const stroke = strokes[place];
    if (stroke === undefined) {
      continue;
    }
    const previous = last.get(stroke.effector);
    const check = performer.checkStroke(stroke.effector, previous?.played, stroke);
    const bounced = check.possible && check.played.bounced;
    const cap = capOf(performer, stroke, previous, bounced);
    capped[place] = Math.min(stroke.velocity, cap);
    const played = { time: stroke.time, target: stroke.target, bounced };
    last.set(stroke.effector, { played, velocity: capped[place] ?? stroke.velocity });
  }
  return capped;
}

// a bounce: the stroke it bounces from; any other stroke: the rest curve
function capOf(
  performer: Performer,
  stroke: VelocityStroke,
  previous: { readonly played: PlayedStroke; readonly velocity: number } | undefined,
  bounced: boolean,
): number {
  if (bounced && previous !== undefined) {
    return previous.velocity;
  }
  return performer.loudnessCap(stroke.effector, previous?.played, stroke);
}
