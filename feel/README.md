# feel

How a player's timing and dynamics move away from the grid, the same for the same seed. Timing: each voice's template offset for its grid position, plus a drift the whole player shares and a residual each voice draws alone, scaled by a humanize amount that never passes the measured sizes. Dynamics: a ladder of named levels, accents standing out of the strokes around them, a dynamics control apart from an intensity control, and the body's loudness cap last, inside `phrase()`, so no caller can skip it. Every default is data the caller replaces: a drummer's, a pianist's or a percussionist's sizes, as examples.

Depends on: `performer`, `generative/randomness` and `generative/noise` for its draws and drift, `audio/music/meter` for templates and tempo.

```ts
import { Dynamics, Timing } from './index.ts';

const timing = new Timing({ humanize: 0.8, templates: { snare: laidBack } }, randomness.fork('timing')); // laidBack: a TimingTemplate
timing.step(); // the shared drift a step on: the caller's beat or bar
timing.offset('snare', position, 120); // { ms, beats }: late positive, position a GridPosition
const dynamics = new Dynamics({ performer }, randomness.fork('dynamics')); // performer: a Performer, whose body caps them
const strokes = [
  { level: 'normal', effector: 'right', target: 'snare', time: 0 },
  { level: 'accent', effector: 'left', target: 'snare', time: 150 },
];
dynamics.phrase('snare', strokes, { dynamics: 0.7, intensity: 0.5, humanize: 0.8 }); // [{ velocity, tier }], capped
```

How it works:

1. Timing: a stroke's offset is its voice's template offset, the style, kept at any humanize; plus the random part.
2. The random part is the shared drift and the voice's residual, sized so the drift carries `shared` of its variance; held within `limit` spreads, then scaled by humanize, held from 0 to 1.
3. Dynamics: each stroke is drawn within its level's range, at its middle at humanize 0, anywhere in it at 1.
4. The contour lowers an accent's neighbors to at most `1 / overNeighbors` of it, then weakens the stroke before it by the same effector by `before`.
5. The dynamics control scales every velocity, keeping their ratios, held from 0 to 1. Intensity picks a tier and changes no velocity.
6. Last, inside `phrase()`, each velocity is held under the performer's loudness cap, by its effector's last stroke before it in time, so nothing shapes a stroke past what the body can play.
7. A bounce inside a double is held at the velocity of the stroke it bounces from, not at the rest curve: its energy is that stroke's rebound. Whether a stroke is a bounce, the performer's `checkStroke()` says.

The defaults, and why a caller would change them:

| Default | Value | Change it for |
|---|---|---|
| `spreadMs`, `spreadOfBeat` | 4 ms plus 1.2% of a beat, 10 ms at 120 bpm: drummers to a click, as an example | a tighter or looser player, another instrument, measured values |
| `shared` | 0.85: drummers' limbs correlated at 0.8 to 0.9 up to 120 bpm | fast tempos, where it falls to about 0.65; a player whose voices are less one body |
| `limit` | 3 spreads: past it a stroke sounds like a slip, not a feel | allowing, or ruling out, the rare far stroke |
| `DEFAULT_DRIFT` | pink, 8 sources: listeners prefer 1/f deviations to independent ones | a shorter memory, or a bounded walk |
| `DEFAULT_LADDER` | ghost 0.1–0.2, soft 0.25–0.35, normal 0.4–0.5, accent 0.8–0.95: an accent's middle about twice the normal's | another instrument's levels, or a style's, measured |
| `DEFAULT_CONTOUR` | an accent at least twice its neighbors, the stroke before it 0.85: measured on drummers, as an example | a player who accents less, or by height alone |
| `DEFAULT_TIERS` | low from 0, middle from 0.4, high from 0.75 | the caller's own tiers and names, each mapped to a sound |

Measured at 120 bpm over 20,000 steps of one stroke a step: a spread of 9.9 ms with the pink drift and 10.0 with the bounded one, against 10 asked; two voices correlated at 0.85; never past 30 ms, three spreads.

| Export | What it does |
|---|---|
| `new Timing(shape, randomness)`: `step()`, `offset()`; `TimingShape`, `TimingOffset` | A player's timing: `humanize`, its `sizes`, its `drift`, a `TimingTemplate` for each voice by name. `step()` moves the shared drift; `offset(voice, position, tempo)` is a stroke's offset in ms and in beats. Each voice draws from its own fork, so a voice added changes no other (`timing.ts`). |
| `TimingSizes`, `DEFAULT_TIMING_SIZES` | `spreadMs` and `spreadOfBeat`, the random part's spread at humanize 1; `shared`, the drift's share of its variance; `limit`, in spreads. Sizes that aren't ones are refused (`timing.ts`). |
| `DriftKind`, `DEFAULT_DRIFT` | The shared drift: pink noise from so many `sources`, or a `bounded` walk moving up to `step` of its range a step; either sized to a spread of 1 (`shared-drift.ts`). |
| `new Dynamics(shape, randomness)`: `phrase()`; `DynamicsShape`, `PhraseStroke`, `DynamicsControls`, `StrokeDynamics` | A player's dynamics, its `performer` in its shape. `phrase(voice, strokes, controls)` gives each stroke, its level, effector, target and time in ms, its velocity from 0 to 1, under the performer's loudness cap, and its intensity tier. Each voice draws on from phrase to phrase, from its own fork (`dynamics.ts`). |
| `DynamicsLadder`, `VelocityRange`, `DEFAULT_LADDER`; `IntensityTier`, `DEFAULT_TIERS` | The levels by name, each a range from `low` to `high`; the tiers, each a `name` from the intensity it starts at. A level the ladder lacks is refused (`dynamics.ts`). |
| `AccentContour`, `ContourStroke`, `DEFAULT_CONTOUR` | Which levels are `accents`, and the optional `overNeighbors` and `before` factors shaping the strokes round them (`contour.ts`). |

Tests: `test/timing.test.js`, seeded: the same seed the same offsets, templates, humanize's scale and cap, a voice added, the drift shared and the residuals not. `test/dynamics.test.js`, levels, dynamics, contours, the cap inside `phrase()` and a double's bounce by hand; humanize, voices and tiers seeded.
