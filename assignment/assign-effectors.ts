// ---------- assignment/assign-effectors: which effector plays each note, the cheapest the body can play ----------

import { cheapestPath } from '../generative/paths/index.ts';
import { choicesFor } from './choices.ts';
import { startState, statesAfter, type LayerState, type StateSearch } from './layer-state.ts';
import { layersOf, type Layer } from './layers.ts';
import type { Assignment, AssignmentProblem } from './problem.ts';

// The cheapest assignment of an effector to each note, by cheapestPath over the layers' states: each state a layer's
// choice with each effector's last stroke, so every limit is checked between two neighboring states. A layer no state
// reaches ends the search: no assignment, and its first note named.
export function assignEffectors({ notes, performer, costs = {}, tempo }: AssignmentProblem): Assignment {
  const layers = layersOf(notes, tempo, performer.longestLimit);
  const statesByLayer = statesOf(layers, { performer, costs });
  const states = statesByLayer.reduce((sum, layer) => sum + layer.length, 0);
  const path = cheapestPath({
    layers: statesByLayer,
    optionCost: (_layer, state) => state.cost,
    moveCost: (_layer, earlier, state) => state.ways.get(earlier.place) ?? Infinity,
  });
  if (!path.found) {
    return { found: false, blockedAt: layers[path.blockedAt]?.notes[0]?.index ?? 0, states };
  }
  return { found: true, effectors: effectorsByNote(notes.length, layers, path.options), cost: path.cost, states };
}

// Each layer's states, built from the layer before's; up to the first layer with none, where the search ends
function statesOf(layers: readonly Layer[], search: StateSearch): LayerState[][] {
  const statesByLayer: LayerState[][] = [];
  let before = [startState()];
  for (const [place, layer] of layers.entries()) {
    const nextTime = layers[place + 1]?.time ?? Infinity;
    before = statesAfter(before, layer, choicesFor(layer, search.performer, search.costs), nextTime, search);
    statesByLayer.push(before);
    if (before.length === 0) {
      break;
    }
  }
  return statesByLayer;
}

// the effector of each note, in the notes' order, from the state chosen in each layer
function effectorsByNote(count: number, layers: readonly Layer[], chosen: readonly LayerState[]): string[] {
  const effectors = Array.from({ length: count }, () => '');
  for (const [place, state] of chosen.entries()) {
    for (const [noteIndex, note] of (layers[place]?.notes ?? []).entries()) {
      effectors[note.index] = state.strokes[noteIndex]?.effector ?? '';
    }
  }
  return effectors;
}
