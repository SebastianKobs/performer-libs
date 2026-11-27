// A player's timing (feel/): a template's offset for each grid position, then a drift every voice shares and a residual
// each draws alone, scaled by humanize and capped; a stroke held no closer to its effector's last than the body allows.
// The voices and hands are a drummer's, as an example.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TIMING_SIZES, Timing } from '../index.ts';
import { Performer } from '../../performer/index.ts';
import { gridPositions, meterOf, msToBeats } from '../../audio/music/meter/index.ts';
import { seededRandomness } from '../../generative/randomness/index.ts';

const SIXTEENTHS = gridPositions(meterOf('4', 4), 4);
const ON_THE_BEAT = SIXTEENTHS[0];
const SECOND_SIXTEENTH = SIXTEENTHS[1];
const TEMPO = 120;
// at 120 bpm a beat is 500 ms: a spread of 4 ms and 1.2% of it, 10 ms
const SPREAD_AT_120 = DEFAULT_TIMING_SIZES.spreadMs + DEFAULT_TIMING_SIZES.spreadOfBeat * 500;
// each voice an effector of its own name on a target of its name; two hands on the snare, 110 ms between strokes
const VOICES = ['kick', 'snare', 'hat', 'ride'];
const HAND_LIMIT = 110;
const DRUMMER = new Performer({
  effectors: [
    ...VOICES.map((voice) => ({ name: voice, reach: [voice], strokeInterval: 100 })),
    { name: 'right', reach: ['snare'], strokeInterval: HAND_LIMIT },
    { name: 'left', reach: ['snare'], strokeInterval: HAND_LIMIT },
  ],
});
// a second between a voice's strokes, far past every limit: no hold moves them
const APART = 1000;

// a stroke of a voice by its own effector: its offset alone in a phrase
function offsetOf(timing, voice, position, time, tempo = TEMPO) {
  return timing.phrase([{ voice, position, effector: voice, target: voice, time }], tempo)[0];
}
// each voice's offset in ms at each step, the drift stepped once a step, as a caller steps it a beat
function offsetsOf(timing, voices, steps, position = ON_THE_BEAT) {
  const offsets = new Map(voices.map((voice) => [voice, []]));
  for (let step = 0; step < steps; step++) {
    timing.step();
    for (const voice of voices) {
      offsets.get(voice).push(offsetOf(timing, voice, position, step * APART).ms);
    }
  }
  return offsets;
}
function meanOf(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
function spreadOf(values) {
  const mean = meanOf(values);
  return Math.sqrt(meanOf(values.map((value) => (value - mean) ** 2)));
}
function correlationOf(one, other) {
  const oneMean = meanOf(one);
  const otherMean = meanOf(other);
  const covariance = meanOf(one.map((value, index) => (value - oneMean) * (other[index] - otherMean)));
  return covariance / (spreadOf(one) * spreadOf(other));
}

test('Timing: the same seed, the same offsets; another seed, others', () => {
  const voices = ['kick', 'snare', 'hat'];
  const first = offsetsOf(new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(7)), voices, 200);
  assert.deepEqual(first, offsetsOf(new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(7)), voices, 200));
  assert.notDeepEqual(
    first,
    offsetsOf(new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(8)), voices, 200),
  );
});

test('Timing: at humanize 0 only the voice’s template moves it, in ms and in beats at the tempo', () => {
  const templates = { snare: { subdivision: 4, offsets: [0, 10, 0, 5], unit: 'ms' } };
  const timing = new Timing({ performer: DRUMMER, humanize: 0, templates }, seededRandomness(1));
  timing.step();
  // 10 ms at 120 bpm, a beat of 500 ms: 0.02 of a beat
  const { ms, beats } = offsetOf(timing, 'snare', SECOND_SIXTEENTH, 0);
  assert.ok(Math.abs(ms - 10) < 1e-9 && Math.abs(beats - 0.02) < 1e-12, `${ms} ms, ${beats} beats`);
  assert.deepEqual(offsetOf(timing, 'snare', ON_THE_BEAT, APART), { ms: 0, beats: 0 });
  assert.deepEqual(offsetOf(timing, 'kick', SECOND_SIXTEENTH, 0), { ms: 0, beats: 0 }, 'a voice without a template');
});

test('Timing: humanize scales the random part, and past 1 is held at 1', () => {
  const voices = ['kick', 'snare'];
  const full = offsetsOf(new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(3)), voices, 300);
  const half = offsetsOf(new Timing({ performer: DRUMMER, humanize: 0.5 }, seededRandomness(3)), voices, 300);
  for (const voice of voices) {
    half.get(voice).forEach((offset, index) => assert.ok(Math.abs(offset - full.get(voice)[index] / 2) < 1e-9));
  }
  assert.deepEqual(offsetsOf(new Timing({ performer: DRUMMER, humanize: 4 }, seededRandomness(3)), voices, 300), full);
});

test('Timing: at humanize 1 the spread is the measured one, never past the limit, by pink drift or bounded', () => {
  for (const drift of [undefined, { kind: 'bounded', step: 0.1 }]) {
    const shape =
      drift === undefined ? { performer: DRUMMER, humanize: 1 } : { performer: DRUMMER, humanize: 1, drift };
    const offsets = offsetsOf(new Timing(shape, seededRandomness(11)), ['snare'], 40_000).get('snare');
    const spread = spreadOf(offsets);
    assert.ok(Math.abs(spread / SPREAD_AT_120 - 1) < 0.2, `${drift?.kind ?? 'pink'}: a spread of ${spread} ms`);
    const farthest = Math.max(...offsets.map(Math.abs));
    assert.ok(farthest <= DEFAULT_TIMING_SIZES.limit * SPREAD_AT_120, `${drift?.kind ?? 'pink'}: ${farthest} ms`);
  }
  const tight = { ...DEFAULT_TIMING_SIZES, limit: 1 };
  const capped = offsetsOf(
    new Timing({ performer: DRUMMER, humanize: 1, sizes: tight }, seededRandomness(11)),
    ['snare'],
    5000,
  );
  assert.ok(Math.max(...capped.get('snare').map(Math.abs)) <= SPREAD_AT_120 + 1e-9, 'held within one spread');
});

test('Timing: a voice added leaves every other voice’s offsets as they were', () => {
  const alone = offsetsOf(new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(5)), ['kick', 'hat'], 300);
  const withSnare = offsetsOf(
    new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(5)),
    ['snare', 'kick', 'ride', 'hat'],
    300,
  );
  assert.deepEqual(withSnare.get('kick'), alone.get('kick'));
  assert.deepEqual(withSnare.get('hat'), alone.get('hat'));
});

test('Timing: the drift is shared, so the voices move together; the residuals are each voice’s own', () => {
  const together = offsetsOf(
    new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(9)),
    ['kick', 'snare'],
    20_000,
  );
  const correlation = correlationOf(together.get('kick'), together.get('snare'));
  assert.ok(Math.abs(correlation - DEFAULT_TIMING_SIZES.shared) < 0.1, `correlated at ${correlation}`);
  // the drift cancels in the difference: what is left is two residuals, each of spread × √(1 − shared)
  const difference = together.get('kick').map((offset, index) => offset - together.get('snare')[index]);
  const residual = SPREAD_AT_120 * Math.sqrt(1 - DEFAULT_TIMING_SIZES.shared);
  assert.ok(Math.abs(spreadOf(difference) / (residual * Math.SQRT2) - 1) < 0.1, `${spreadOf(difference)} ms apart`);
  const unshared = { ...DEFAULT_TIMING_SIZES, shared: 0 };
  const apart = offsetsOf(
    new Timing({ performer: DRUMMER, humanize: 1, sizes: unshared }, seededRandomness(9)),
    ['kick', 'snare'],
    20_000,
  );
  assert.ok(
    Math.abs(correlationOf(apart.get('kick'), apart.get('snare'))) < 0.05,
    'nothing shared, nothing correlated',
  );
});

test('Timing: ms and beats agree at the tempo', () => {
  const timing = new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(2));
  timing.step();
  const { ms, beats } = offsetOf(timing, 'snare', ON_THE_BEAT, 0, 90);
  assert.ok(Math.abs(beats - msToBeats(ms, 90)) < 1e-12);
});

test('Timing: sizes that aren’t ones are refused, saying what is wrong', () => {
  const refused = (sizes, message) =>
    assert.throws(
      () =>
        new Timing(
          { performer: DRUMMER, humanize: 1, sizes: { ...DEFAULT_TIMING_SIZES, ...sizes } },
          seededRandomness(1),
        ),
      {
        message,
      },
    );
  refused({ shared: 1.5 }, /shared.*0.*1/);
  refused({ spreadMs: -1 }, /spread.*0 or more/);
  refused({ limit: 0 }, /limit.*above 0/);
});

// a snare stroke by a hand at a time
function handStroke(effector, time, position = ON_THE_BEAT) {
  return { voice: 'snare', position, effector, target: 'snare', time };
}

test('Timing: the random part never plays a stroke closer to its effector’s last than the body allows', () => {
  let held = 0;
  for (let seed = 0; seed < 300; seed++) {
    const shape = { performer: DRUMMER, humanize: 1 };
    const atTheLimit = new Timing(shape, seededRandomness(seed)).phrase(
      [handStroke('right', 0), handStroke('right', HAND_LIMIT)],
      TEMPO,
    );
    // the same draws, each stroke by its own hand: nothing to hold
    const free = new Timing(shape, seededRandomness(seed)).phrase(
      [handStroke('right', 0), handStroke('left', HAND_LIMIT)],
      TEMPO,
    );
    const played = HAND_LIMIT + atTheLimit[1].ms - atTheLimit[0].ms;
    assert.ok(played >= HAND_LIMIT - 1e-9, `seed ${seed}: played ${played} ms apart`);
    assert.deepEqual(atTheLimit[0], free[0], `seed ${seed}: the first stroke as drawn`);
    assert.ok(atTheLimit[1].ms >= free[1].ms, `seed ${seed}: held only later`);
    if (atTheLimit[1].ms !== free[1].ms) {
      held++;
      assert.ok(Math.abs(played - HAND_LIMIT) < 1e-9, `seed ${seed}: held at the limit, no further`);
      assert.ok(Math.abs(atTheLimit[1].beats - msToBeats(atTheLimit[1].ms, TEMPO)) < 1e-12, `seed ${seed}: in beats`);
    }
    const farApart = new Timing(shape, seededRandomness(seed)).phrase(
      [handStroke('right', 0), handStroke('right', APART)],
      TEMPO,
    );
    assert.deepEqual(farApart, free, `seed ${seed}: far apart, moved as without the hold`);
  }
  // about half the pairs come closer than the limit as drawn
  assert.ok(held > 100 && held < 200, `${held} of 300 held`);
});

test('Timing: an effector’s last stroke of one phrase holds the first of the next', () => {
  // the snare's downbeat 10 ms late; at humanize 0 the template alone moves a stroke
  const templates = { snare: { subdivision: 4, offsets: [10, 0, 0, 0], unit: 'ms' } };
  const shape = { performer: DRUMMER, humanize: 0, templates };
  const timing = new Timing(shape, seededRandomness(1));
  assert.deepEqual(timing.phrase([handStroke('right', 0)], TEMPO)[0], { ms: 10, beats: 0.02 });
  // played at 10, so the next can't come before 120: held 10 ms past its place at 110
  const [next] = timing.phrase([handStroke('right', HAND_LIMIT, SECOND_SIXTEENTH)], TEMPO);
  assert.ok(Math.abs(next.ms - 10) < 1e-9 && Math.abs(next.beats - 0.02) < 1e-12, `${next.ms} ms, ${next.beats} beats`);
  const fresh = new Timing(shape, seededRandomness(1));
  assert.deepEqual(
    fresh.phrase([handStroke('right', HAND_LIMIT, SECOND_SIXTEENTH)], TEMPO)[0],
    { ms: 0, beats: 0 },
    'with nothing played before, nothing held',
  );
});

test('Timing: at humanize 0 nothing moves a stroke but its template, though strokes come at their limit', () => {
  const templates = { snare: { subdivision: 4, offsets: [0, 10, 0, 5], unit: 'ms' } };
  const timing = new Timing({ performer: DRUMMER, humanize: 0, templates }, seededRandomness(1));
  // 16ths at 120 bpm by one hand, 125 ms apart: the template brings two at most 10 ms closer, still past 110
  const sixteenths = Array.from({ length: 16 }, (_, index) => handStroke('right', index * 125, SIXTEENTHS[index % 4]));
  const shifted = timing.phrase(sixteenths, TEMPO).map(({ ms }) => ms);
  sixteenths.forEach((_, index) => assert.ok(Math.abs(shifted[index] - [0, 10, 0, 5][index % 4]) < 1e-9, `${index}`));
  // a voice without a template, its strokes exactly the limit apart
  const hats = Array.from({ length: 8 }, (_, index) => ({
    ...handStroke('left', 5000 + index * HAND_LIMIT),
    voice: 'hat',
  }));
  assert.deepEqual(
    timing.phrase(hats, TEMPO),
    hats.map(() => ({ ms: 0, beats: 0 })),
  );
});

test('Timing: a stroke its effector can’t reach is refused, naming both', () => {
  const timing = new Timing({ performer: DRUMMER, humanize: 1 }, seededRandomness(1));
  assert.throws(() => timing.phrase([{ ...handStroke('right', 0), target: 'kick' }], TEMPO), {
    message: /stroke 0.*right.*kick/,
  });
});
