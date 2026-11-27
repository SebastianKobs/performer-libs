// ---------- assignment/choices: the ways a layer's notes can be shared among the effectors ----------

import type { Performer } from '../performer/index.ts';
import type { Layer } from './layers.ts';
import type { AssignmentCosts } from './problem.ts';

// An effector for each of a layer's notes, in their order, and what that costs alone: each stroke's cost, and the
// lead's where a phrase starts without it
export interface LayerChoice {
  readonly effectors: readonly string[];
  readonly cost: number;
}

// Every choice for a layer that its anchors and the body allow and the costs don't forbid: each note's anchor, or each
// effector reaching its target, no effector twice and none kept apart. In the performer's order of effectors.
export function choicesFor(layer: Layer, performer: Performer, costs: AssignmentCosts): LayerChoice[] {
  let partial: string[][] = [[]];
  for (const note of layer.notes) {
    const candidates = note.anchor === undefined ? performer.effectorsReaching(note.target) : [note.anchor];
    partial = partial.flatMap((effectors) =>
      candidates.filter((effector) => !effectors.includes(effector)).map((effector) => [...effectors, effector]),
    );
  }
  return partial
    .filter((effectors) => performer.maySoundTogether(effectors))
    .map((effectors) => ({ effectors, cost: costOf(effectors, layer, costs) }))
    .filter(({ cost }) => cost < Infinity);
}

function costOf(effectors: readonly string[], layer: Layer, costs: AssignmentCosts): number {
  let cost = 0;
  for (const [place, effector] of effectors.entries()) {
    cost += costs.strokeCost?.(effector, layer.notes[place]?.target ?? '') ?? 0;
  }
  const lead = costs.lead;
  if (layer.startsPhrase && lead !== undefined && !effectors.includes(lead.effector)) {
    cost += lead.cost;
  }
  return cost;
}
