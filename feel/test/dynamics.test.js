// A player's dynamics (feel/): a ladder of named levels, each a velocity range; accents standing out of their neighbors;
// dynamics scaling the whole ladder; intensity picking a tier apart from it; the body's loudness cap last.
// The voices and hands are a drummer's, as an example.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cappedVelocities, DEFAULT_CONTOUR, DEFAULT_LADDER, Dynamics } from '../index.ts';
import { DEFAULT_LOUDNESS_CURVE, Performer } from '../../performer/index.ts';
import { seededRandomness } from '../../generative/randomness/index.ts';

const STEADY = { dynamics: 1, intensity: 0, humanize: 0 };
const NO_CONTOUR = { contour: { accents: [] } };

function velocitiesOf(dynamics, voice, levels, controls = STEADY, effectors = []) {
  const strokes = levels.map((level, index) => ({ level, effector: effectors[index] }));
  return dynamics.phrase(voice, strokes, controls).map(({ velocity }) => velocity);
}
function near(actual, expected, what = '') {
  actual.forEach((value, index) =>
    assert.ok(Math.abs(value - expected[index]) < 1e-9, `${what} ${index}: ${value}, not ${expected[index]}`),
  );
}

test('Dynamics: at humanize 0 each level plays the middle of its range', () => {
  const dynamics = new Dynamics(NO_CONTOUR, seededRandomness(1));
  near(velocitiesOf(dynamics, 'snare', ['ghost', 'soft', 'normal', 'accent']), [0.15, 0.3, 0.45, 0.875]);
  const ladder = { quiet: { low: 0.2, high: 0.4 }, loud: { low: 0.9, high: 1 } };
  near(
    velocitiesOf(new Dynamics({ ladder, contour: { accents: [] } }, seededRandomness(1)), 'snare', ['quiet', 'loud']),
    [0.3, 0.95],
  );
  assert.throws(() => velocitiesOf(dynamics, 'snare', ['whisper']), { message: /no level named whisper/ });
});

test('Dynamics: the dynamics control scales the whole ladder and keeps its ratios', () => {
  const dynamics = new Dynamics(NO_CONTOUR, seededRandomness(1));
  const levels = ['ghost', 'normal', 'accent'];
  near(velocitiesOf(dynamics, 'snare', levels, { ...STEADY, dynamics: 0.5 }), [0.075, 0.225, 0.4375]);
});

test('Dynamics: humanize spreads each stroke within its range, never past it, the same seed the same velocities', () => {
  const levels = Array.from({ length: 400 }, (_, index) => ['ghost', 'soft', 'normal', 'accent'][index % 4]);
  const loose = { ...STEADY, humanize: 1 };
  const velocities = velocitiesOf(new Dynamics(NO_CONTOUR, seededRandomness(4)), 'hat', levels, loose);
  velocities.forEach((velocity, index) => {
    const { low, high } = DEFAULT_LADDER[levels[index]];
    assert.ok(velocity >= low && velocity <= high, `${levels[index]}: ${velocity}`);
  });
  assert.ok(new Set(velocities).size > 300, 'they vary');
  assert.deepEqual(velocitiesOf(new Dynamics(NO_CONTOUR, seededRandomness(4)), 'hat', levels, loose), velocities);
  const half = velocitiesOf(new Dynamics(NO_CONTOUR, seededRandomness(4)), 'hat', levels, { ...STEADY, humanize: 0.5 });
  half.forEach((velocity, index) => {
    const { low, high } = DEFAULT_LADDER[levels[index]];
    const middle = (low + high) / 2;
    assert.ok(Math.abs(velocity - middle - (velocities[index] - middle) / 2) < 1e-9, 'half as far from the middle');
  });
});

test('Dynamics: each voice draws its own, a voice added changes no other, and phrases go on drawing', () => {
  const levels = ['normal', 'normal', 'accent', 'ghost'];
  const loose = { ...STEADY, humanize: 1 };
  const alone = new Dynamics(NO_CONTOUR, seededRandomness(6));
  const hatAlone = [velocitiesOf(alone, 'hat', levels, loose), velocitiesOf(alone, 'hat', levels, loose)];
  const together = new Dynamics(NO_CONTOUR, seededRandomness(6));
  velocitiesOf(together, 'snare', levels, loose);
  const firstHat = velocitiesOf(together, 'hat', levels, loose);
  velocitiesOf(together, 'kick', levels, loose);
  assert.deepEqual([firstHat, velocitiesOf(together, 'hat', levels, loose)], hatAlone);
  assert.notDeepEqual(hatAlone[0], hatAlone[1], 'the next phrase draws on, not again');
});

test('Dynamics: an accent stands about twice over its neighbors, and the same effector’s stroke before it is weaker', () => {
  const dynamics = new Dynamics({}, seededRandomness(1));
  const levels = ['normal', 'normal', 'accent', 'normal'];
  // one hand: 0.45 each but the accent's 0.875; its neighbors at most 0.875 / 2 = 0.4375, the one before it × 0.85
  near(
    velocitiesOf(dynamics, 'snare', levels, STEADY, ['right', 'right', 'right', 'right']),
    [0.45, 0.371875, 0.875, 0.4375],
  );
  // hands alternating: the stroke before the accent by its hand is the first
  near(
    velocitiesOf(dynamics, 'snare', levels, STEADY, ['right', 'left', 'right', 'left']),
    [0.3825, 0.4375, 0.875, 0.4375],
  );
  // ghosts already well under half the accent stay where they are
  near(velocitiesOf(dynamics, 'snare', ['ghost', 'accent', 'ghost']), [0.1275, 0.875, 0.15]);
  assert.deepEqual(DEFAULT_CONTOUR, { accents: ['accent'], overNeighbors: 2, before: 0.85 });
});

test('Dynamics: intensity picks a tier, apart from the velocities', () => {
  const tiers = [
    { from: 0, name: 'calm' },
    { from: 0.6, name: 'driving' },
  ];
  const dynamics = new Dynamics({ tiers }, seededRandomness(1));
  const strokes = [{ level: 'normal' }, { level: 'accent' }];
  const calm = dynamics.phrase('snare', strokes, { ...STEADY, intensity: 0.2 });
  const driving = dynamics.phrase('snare', strokes, { ...STEADY, intensity: 0.9 });
  assert.deepEqual(
    calm.map(({ tier }) => tier),
    ['calm', 'calm'],
  );
  assert.deepEqual(
    driving.map(({ tier }) => tier),
    ['driving', 'driving'],
  );
  assert.deepEqual(
    driving.map(({ velocity }) => velocity),
    calm.map(({ velocity }) => velocity),
  );
});

test('cappedVelocities(): the body’s loudness cap applied last, by each effector’s last stroke, in the strokes’ order', () => {
  const hands = new Performer({
    effectors: [
      { name: 'right', reach: ['snare'], strokeInterval: 150 },
      { name: 'left', reach: ['snare'], strokeInterval: 160 },
    ],
  });
  const atOneInterval = DEFAULT_LOUDNESS_CURVE.find(({ rest }) => rest === 1).cap;
  const strokes = [
    { effector: 'left', target: 'snare', time: 160, velocity: 0.9 },
    { effector: 'left', target: 'snare', time: 0, velocity: 0.9 },
    { effector: 'right', target: 'snare', time: 80, velocity: 0.9 },
    { effector: 'left', target: 'snare', time: 2000, velocity: 0.9 },
    { effector: 'right', target: 'snare', time: 230, velocity: 0.2 },
  ];
  // the left 160 ms after its last, one stroke interval; the right's first; the left after a long rest; the right soft
  assert.deepEqual(cappedVelocities(hands, strokes), [atOneInterval, 0.9, 0.9, 0.9, 0.2]);
});
