# assignment

Which effector plays each note of a timed sequence: the cheapest assignment a player's body can play, by the caller's costs. Each note's place on the grid, when it sounds, its target, and optionally the effector it must have, an anchor; the body from `performer`; a preference for each effector and target, a cost for each move between two layers of notes, and a lead effector that starts each phrase. A drummer's sticking, a pianist's fingering or a percussionist's hands, as examples. Impossible moves are never chosen: where no assignment can play the notes, the answer names the first note none reaches.

Depends on: `performer`, `generative/paths` for the search, `audio/music/meter` for beats in ms; `generative/randomness` for its tests' seeded draws alone.

```ts
import { assignEffectors } from './index.ts';

// 16ths at 120 bpm, 125 ms apart: too fast for one hand of a percussionist's (a Performer), so they alternate.
// `at` is each note's place on the grid; `time` when it sounds, here on its place, or wherever a feel moves it
const notes = [0, 0.25, 0.5, 0.75].map((at) => ({ at, time: at, target: 'high drum' }));
const result = assignEffectors({
  notes,
  performer: hands, // each hand's stroke interval 150 ms or more
  tempo: 120, // the times in beats; without a tempo, in ms
  costs: { strokeCost: (effector) => (effector === 'left hand' ? 1 : 0), lead: { effector: 'right hand', cost: 5 } },
});
if (result.found) {
  result.effectors; // ['right hand', 'left hand', 'right hand', 'left hand'], result.cost 2
}
```

How it works:

1. The notes at one place on the grid, `at` compared exactly, form a layer, in the order given; the layers follow `at`. So a note a feel drags behind the others on its beat stays with them.
2. Each note keeps its own `time`, when it sounds, and every limit and cost reads it alone: a swung 16th is checked at its shorter interval, not the grid's.
3. A choice for a layer gives each note its anchor, or an effector reaching its target: none twice, none of a group kept apart, none the costs forbid.
4. A state is a choice with each effector's last stroke, its time, target and whether it bounced. From each state of the layer before, each choice whose strokes the performer allows, each at its own time, makes a state of this layer; alike states are one.
5. A stroke further back than the performer's `longestLimit` limits no stroke, so it is forgotten. Measured from the earliest note still to come: the memory must cover the next layer's earliest stroke, and a later layer's note a feel plays sooner.
6. A state holds at most one stroke an effector, from the last `longestLimit` ms: finitely many, and few in practice.
7. Each move then depends on two neighboring states alone, as `cheapestPath()` needs, though a limit reaches back several layers. A move a limit forbids is never made; the caller's costs set the rest.
8. A layer with no state ends the search: no assignment, its first note named.

Measured on 64 bars of 16ths at 100 bpm, 150 ms apart, a percussionist's four limbs on eight targets, 1,594 notes in 1,024 layers: 2,448 states, 2.4 a layer, in about 20 to 40 ms (`test/random-sequences.test.js`).

| Export | What it does |
|---|---|
| `assignEffectors()` | An effector a note, the cheapest the body can play, by `cheapestPath()` over each layer's states. Ties go to the choice listed first, from the last layer back (`assign-effectors.ts`). |
| `AssignmentProblem`, `TimedNote` | The `notes`, each its place on the grid `at` in beats, the `time` it sounds, a `target` and an anchoring `effector` where it has one; the `performer`; the `costs`; the `tempo` in quarters a minute where the times are beats. A place, a time or a tempo that isn't one is refused (`problem.ts`). |
| `AssignmentCosts`, `AssignedStroke` | Each optional, Infinity forbidding: `strokeCost(effector, target)`; `moveCost(previous, next)` between two layers' strokes, each an effector, a target and its own time in ms; `lead`, an effector and the cost of a phrase it doesn't start. A phrase starts at the first layer, and where a layer's earliest note comes the longest limit after the earliest of the layer before (`problem.ts`). |
| `Assignment` | `{ found: true, effectors, cost, states }`, an effector a note in the notes' order, or `{ found: false, blockedAt, states }`, the first note of the first layer none reaches. `states` is how many the search held (`problem.ts`). |

Tests: `test/assignment.test.js`, small cases by hand: alternation, anchors, an unreachable target, a note too soon, notes at once, a move cost, beats at a tempo, a layer played apart, a swung interval, notes played out of grid order. `test/random-sequences.test.js`, seeded: against every assignment tried on small cases, on the grid and felt off it, the limits and anchors kept on long ones, a dense case's states.
