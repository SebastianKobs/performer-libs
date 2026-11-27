// ---------- assignment/problem: what an assignment is asked, and what it answers ----------

import type { Performer } from '../performer/index.ts';

// A note to play: its place on the grid, in beats, which groups it with the notes played together; when it sounds, in
// ms or in beats where the problem gives a tempo, which every limit reads; on which target; and, as an anchor, the
// effector that must play it
export interface TimedNote {
  readonly at: number;
  readonly time: number;
  readonly target: string;
  readonly effector?: string;
}

// A note as assigned: the effector, the target, and the time it sounds, in ms
export interface AssignedStroke {
  readonly effector: string;
  readonly target: string;
  readonly time: number;
}

// The caller's costs, each 0 where not given, Infinity forbidding
//   strokeCost: how much an effector playing a target costs, a preference
//   moveCost: what going from one layer's strokes to the next costs, as for a crossing; each stroke at its own time
//   lead: the effector that starts a phrase, and the cost of a phrase started without it; a phrase starts at the first
//     layer and where a layer's earliest note comes at least the performer's longest limit after the layer before's
export interface AssignmentCosts {
  strokeCost?(effector: string, target: string): number;
  moveCost?(previous: readonly AssignedStroke[], next: readonly AssignedStroke[]): number;
  readonly lead?: { readonly effector: string; readonly cost: number };
}

// The notes, the body that plays them, the caller's costs, and the tempo in quarters a minute where the times are beats
export interface AssignmentProblem {
  readonly notes: readonly TimedNote[];
  readonly performer: Performer;
  readonly costs?: AssignmentCosts;
  readonly tempo?: number;
}

// The answer: an effector a note, in the notes' order, and what it costs; or no assignment, and the first note none
// reaches, by its place in the notes. `states` is how many the search kept, over every layer.
export type Assignment =
  | { readonly found: true; readonly effectors: readonly string[]; readonly cost: number; readonly states: number }
  | { readonly found: false; readonly blockedAt: number; readonly states: number };
