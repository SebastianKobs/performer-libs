// ---------- assignment: which effector plays each note of a timed sequence ----------
// Its parts: the problem and its answer (problem.ts); the notes grouped by their place on the grid into layers (layers.ts); the ways a
// layer's notes can be shared among the effectors (choices.ts); a choice with each effector's last stroke, so a move
// looks one back (layer-state.ts); the cheapest path through them (assign-effectors.ts). Uses performer/, generative/paths/
// for the search and audio/music/meter/ for beats in ms
export { assignEffectors } from './assign-effectors.ts';
export type { AssignedStroke, Assignment, AssignmentCosts, AssignmentProblem, TimedNote } from './problem.ts';
