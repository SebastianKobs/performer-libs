# performer

A player's body as data, and the rules it implies: its effectors (a hand, a foot, a finger), the targets each reaches, how soon each can strike again, singly or inside a bounced double, how long it takes to move between two targets, which effectors may sound together, and how loud a stroke can be so soon after the last. Pure: the caller hands in each effector's last stroke, so a search can ask about any stroke in any order. Every value is the caller's data: a drummer's limits or a pianist's hand, as examples, are handed in, never built in.

Depends on: `audio/base/util`.

```ts
import { Performer } from './index.ts';

// a percussionist's hands, as an example: times in ms
const hands = new Performer({
  effectors: [
    { name: 'right hand', reach: ['high drum', 'low drum'], strokeInterval: 150, bounceInterval: 80, travel: { 'high drum': { 'low drum': 100 } } },
    { name: 'left hand', reach: ['high drum', 'low drum'], strokeInterval: 160 },
  ],
});
const last = { time: 0, target: 'high drum', bounced: false };
hands.checkStroke('right hand', last, { time: 80, target: 'high drum' }); // possible: a bounce, played.bounced true
hands.checkStroke('left hand', last, { time: 100, target: 'high drum' }); // not: 'too soon', shortest 160
hands.loudnessCap('right hand', last, { time: 150, target: 'high drum' }); // 0.7 of full, by the default curve
```

How it works:

1. A stroke on a target out of the effector's reach is impossible.
2. On the same target as its last stroke, it waits the stroke interval; inside a bounced double, the bounce interval, never two bounces in a row.
3. On another target, it waits the longer of the stroke interval and the move: the effector moves while it lifts.
4. Its loudness cap is its curve read at the rest it had: the time since its last stroke, less the time moving, in its stroke intervals.

| Export | What it does |
|---|---|
| `new Performer(shape)`: `effectorNames`, `effectorsReaching()`, `travelTime()`, `checkStroke()`, `maySoundTogether()`, `loudnessCap()`, `longestLimit` | A body from its shape, refused with a message where the shape isn't one. `checkStroke()` says whether a stroke can follow the effector's last, and why not; `longestLimit` is the longest stroke interval or move, past which no earlier stroke limits one (`performer.ts`). |
| `PerformerShape`, `EffectorShape`, `Place`, `TravelTimes` | The body as data: each effector's name, reach, stroke interval, optional bounce interval, moves as a table in ms read either way or a speed between the targets' places; groups kept `apart`, never sounding together; a loudness curve for all (`shape.ts`). |
| `Stroke`, `PlayedStroke`, `StrokeCheck` | A stroke asked for, a time in ms and a target; one played, `bounced` where it was a double's second; the answer, the stroke played or the reason not, `'out of reach'`, `'too soon'` or `'no time to move'` with the shortest time that would do (`stroke.ts`). |
| `LoudnessCurve`, `LoudnessPoint`, `DEFAULT_LOUDNESS_CURVE` | The loudest stroke, from 0 to 1, by the rest before it, a line between points rising in rest. The default is a starting shape, not a measurement: 0.3 with no rest, 0.7 at one stroke interval, full from three. A caller with measured velocities against intervals replaces it (`loudness.ts`). |

Tests: `test/performer.test.js`, by hand: reach, stroke and bounce intervals, moves from a table and from places, groups kept apart, the loudness cap by its curve and after a move, a shape refused.
