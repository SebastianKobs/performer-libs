// ---------- assignment/layer-state: a layer's choice with what each effector last played, so each move looks one back ----------
// A stroke's limits reach back to its effector's last stroke, which may lie several layers back. Each state carries
// those last strokes, so a move from one state to the next depends on those two alone, as a path search needs. A stroke
// further back than the performer's longest limit limits nothing and is forgotten, which keeps the states few.
import type { Performer, PlayedStroke } from '../performer/index.ts';
import type { LayerChoice } from './choices.ts';
import type { Layer } from './layers.ts';
import type { AssignedStroke, AssignmentCosts } from './problem.ts';

// A state of one layer
//   place: where it stands in its layer
//   strokes: its layer's notes as this choice plays them
//   memory: each effector's last stroke, by name, while it can still limit one
//   cost: its choice's own cost
//   ways: by the place of a state in the layer before that leads here, the move's cost
export interface LayerState {
  readonly place: number;
  readonly strokes: readonly AssignedStroke[];
  readonly memory: ReadonlyMap<string, PlayedStroke>;
  readonly cost: number;
  readonly ways: ReadonlyMap<number, number>;
}

// What the search reads as it builds the states
export interface StateSearch {
  readonly performer: Performer;
  readonly costs: AssignmentCosts;
}

// Before the first layer: nothing played, nothing remembered. The only state without strokes, as every layer has a note
export function startState(): LayerState {
  return { place: 0, strokes: [], memory: new Map(), cost: 0, ways: new Map() };
}

// The states of a layer reached from those of the layer before: each earlier state with each choice its effectors can
// play after their last strokes, and the caller's move allows; those alike in choice and memory are one state.
// `nextTime` is the next layer's, Infinity after the last: a stroke that far back from it is forgotten.
export function statesAfter(
  before: readonly LayerState[],
  layer: Layer,
  choices: readonly LayerChoice[],
  nextTime: number,
  search: StateSearch,
): LayerState[] {
  const states = new Map<string, { state: LayerState; ways: Map<number, number> }>();
  for (const earlier of before) {
    for (const choice of choices) {
      const reached = reachedState(earlier, layer, choice, nextTime, search);
      if (reached === undefined) {
        continue;
      }
      const key = keyOf(choice, reached.memory);
      const known = states.get(key) ?? newState(states, key, reached, choice);
      known.ways.set(earlier.place, reached.move);
    }
  }
  return [...states.values()].map(({ state }) => state);
}

// The choice played after an earlier state: its strokes, the memory it leaves and the move's cost; none where an
// effector can't play its stroke yet or the move is forbidden
function reachedState(
  earlier: LayerState,
  layer: Layer,
  choice: LayerChoice,
  nextTime: number,
  { performer, costs }: StateSearch,
): { strokes: AssignedStroke[]; memory: Map<string, PlayedStroke>; move: number } | undefined {
  const strokes = choice.effectors.map((effector, place) => ({
    effector,
    target: layer.notes[place]?.target ?? '',
    time: layer.time,
  }));
  const memory = new Map(earlier.memory);
  for (const stroke of strokes) {
    const check = performer.checkStroke(stroke.effector, memory.get(stroke.effector), stroke);
    if (!check.possible) {
      return undefined;
    }
    memory.set(stroke.effector, check.played);
  }
  // no move into the first layer, from the start
  const move = earlier.strokes.length === 0 ? 0 : (costs.moveCost?.(earlier.strokes, strokes) ?? 0);
  if (move === Infinity) {
    return undefined;
  }
  return { strokes, memory: forgotten(memory, nextTime, performer.longestLimit), move };
}

// the memory without what no limit reaches from the next layer, by effector name so alike memories read alike
function forgotten(
  memory: Map<string, PlayedStroke>,
  nextTime: number,
  longestLimit: number,
): Map<string, PlayedStroke> {
  const kept = [...memory].filter(([, stroke]) => nextTime - stroke.time < longestLimit);
  return new Map(kept.sort(([one], [other]) => one.localeCompare(other)));
}

function keyOf(choice: LayerChoice, memory: ReadonlyMap<string, PlayedStroke>): string {
  const remembered = [...memory].map(
    ([effector, { target, time, bounced }]) => `${effector}:${target}@${time}${bounced}`,
  );
  return `${choice.effectors.join(',')}|${remembered.join(';')}`;
}

function newState(
  states: Map<string, { state: LayerState; ways: Map<number, number> }>,
  key: string,
  { strokes, memory }: { strokes: AssignedStroke[]; memory: Map<string, PlayedStroke> },
  choice: LayerChoice,
): { state: LayerState; ways: Map<number, number> } {
  const ways = new Map<number, number>();
  const made = { state: { place: states.size, strokes, memory, cost: choice.cost, ways }, ways };
  states.set(key, made);
  return made;
}
