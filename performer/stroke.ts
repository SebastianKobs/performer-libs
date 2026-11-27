// ---------- performer/stroke: whether an effector can play a stroke after its last, and why not ----------

import type { EffectorShape } from './shape.ts';

// A stroke asked for: when, in ms, and on which target
export interface Stroke {
  readonly time: number;
  readonly target: string;
}
// A stroke played: `bounced` where it was the second of a bounced double, so the next can't bounce again
export interface PlayedStroke extends Stroke {
  readonly bounced: boolean;
}
// Whether a stroke is possible: the stroke as played, or the reason not and, where it came too soon, the shortest time
// after the last stroke that would do
export type StrokeCheck =
  | { readonly possible: true; readonly played: PlayedStroke }
  | { readonly possible: false; readonly reason: 'out of reach' }
  | { readonly possible: false; readonly reason: 'too soon' | 'no time to move'; readonly shortest: number };

// A stroke checked against the effector's last, `travelTime` its time from one target to another. Strokes on one target
// keep the stroke interval, or inside a bounced double the bounce interval, never two bounces in a row. A stroke on
// another target waits for the longer of the stroke interval and the move: the effector moves while it lifts.
export function checkedStroke(
  effector: EffectorShape,
  previous: PlayedStroke | undefined,
  stroke: Stroke,
  travelTime: number,
): StrokeCheck {
  if (!effector.reach.includes(stroke.target)) {
    return { possible: false, reason: 'out of reach' };
  }
  if (previous === undefined) {
    return played(stroke, false);
  }
  if (previous.target === stroke.target) {
    return onTheSameTarget(effector, previous, stroke);
  }
  const shortest = Math.max(effector.strokeInterval, travelTime);
  if (stroke.time - previous.time >= shortest) {
    return played(stroke, false);
  }
  const reason = travelTime > effector.strokeInterval ? 'no time to move' : 'too soon';
  return { possible: false, reason, shortest };
}

function onTheSameTarget(effector: EffectorShape, previous: PlayedStroke, stroke: Stroke): StrokeCheck {
  const interval = stroke.time - previous.time;
  if (interval >= effector.strokeInterval) {
    return played(stroke, false);
  }
  const bounce = previous.bounced ? undefined : effector.bounceInterval;
  if (bounce === undefined) {
    return { possible: false, reason: 'too soon', shortest: effector.strokeInterval };
  }
  if (interval >= bounce) {
    return played(stroke, true);
  }
  return { possible: false, reason: 'too soon', shortest: bounce };
}

function played({ time, target }: Stroke, bounced: boolean): StrokeCheck {
  return { possible: true, played: { time, target, bounced } };
}
