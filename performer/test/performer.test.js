// A player's body (performer/): its effectors, what each reaches, how fast it strikes again and moves, which may sound
// together, and how loud it can be so soon after its last stroke. The example is a percussionist's two hands and a foot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LOUDNESS_CURVE, Performer } from '../index.ts';

// two hands on three drums, a foot on its pedal; the right hand bounces doubles, the left doesn't
const HANDS_AND_FOOT = {
  effectors: [
    {
      name: 'right hand',
      reach: ['high drum', 'low drum', 'bell'],
      strokeInterval: 150,
      bounceInterval: 80,
      travel: { 'high drum': { 'low drum': 100, bell: 200 } },
    },
    { name: 'left hand', reach: ['high drum', 'low drum'], strokeInterval: 160 },
    { name: 'right foot', reach: ['pedal'], strokeInterval: 170 },
  ],
};
const hit = (time, target, bounced = false) => ({ time, target, bounced });

test('Performer: the effectors by name, in the order given, and which reach a target', () => {
  const performer = new Performer(HANDS_AND_FOOT);
  assert.deepEqual(performer.effectorNames, ['right hand', 'left hand', 'right foot']);
  assert.deepEqual(performer.effectorsReaching('low drum'), ['right hand', 'left hand']);
  assert.deepEqual(performer.effectorsReaching('bell'), ['right hand']);
  assert.deepEqual(performer.effectorsReaching('cymbal'), []);
});

test('checkStroke(): a first stroke on a target in reach is possible; one out of reach is not, and says so', () => {
  const performer = new Performer(HANDS_AND_FOOT);
  assert.deepEqual(performer.checkStroke('left hand', undefined, { time: 0, target: 'high drum' }), {
    possible: true,
    played: hit(0, 'high drum'),
  });
  assert.deepEqual(performer.checkStroke('left hand', undefined, { time: 0, target: 'bell' }), {
    possible: false,
    reason: 'out of reach',
  });
});

test('checkStroke(): on the same target, not sooner than the stroke interval', () => {
  const performer = new Performer(HANDS_AND_FOOT);
  const previous = hit(1000, 'high drum');
  assert.deepEqual(performer.checkStroke('left hand', previous, { time: 1160, target: 'high drum' }), {
    possible: true,
    played: hit(1160, 'high drum'),
  });
  assert.deepEqual(performer.checkStroke('left hand', previous, { time: 1159, target: 'high drum' }), {
    possible: false,
    reason: 'too soon',
    shortest: 160,
  });
});

test('checkStroke(): inside a bounced double the shorter interval holds, on one target, and never twice in a row', () => {
  const performer = new Performer(HANDS_AND_FOOT);
  const first = hit(0, 'high drum');
  const bounce = performer.checkStroke('right hand', first, { time: 80, target: 'high drum' });
  assert.deepEqual(bounce, { possible: true, played: hit(80, 'high drum', true) });
  assert.deepEqual(
    performer.checkStroke('right hand', bounce.played, { time: 160, target: 'high drum' }),
    { possible: false, reason: 'too soon', shortest: 150 },
    'a double, then the next stroke a whole stroke interval later',
  );
  assert.equal(performer.checkStroke('right hand', bounce.played, { time: 230, target: 'high drum' }).possible, true);
  assert.deepEqual(performer.checkStroke('right hand', first, { time: 79, target: 'high drum' }), {
    possible: false,
    reason: 'too soon',
    shortest: 80,
  });
  assert.deepEqual(
    performer.checkStroke('right hand', first, { time: 100, target: 'low drum' }),
    { possible: false, reason: 'too soon', shortest: 150 },
    'a bounce stays on its target',
  );
  assert.deepEqual(
    performer.checkStroke('left hand', hit(0, 'high drum'), { time: 100, target: 'high drum' }),
    { possible: false, reason: 'too soon', shortest: 160 },
    'an effector without a bounce interval plays no doubles',
  );
});

test('checkStroke(): to another target, not sooner than the longer of the stroke interval and the move', () => {
  const performer = new Performer(HANDS_AND_FOOT);
  const fromHigh = hit(0, 'high drum');
  assert.equal(performer.checkStroke('right hand', fromHigh, { time: 150, target: 'low drum' }).possible, true);
  assert.deepEqual(performer.checkStroke('right hand', fromHigh, { time: 199, target: 'bell' }), {
    possible: false,
    reason: 'no time to move',
    shortest: 200,
  });
  assert.equal(performer.checkStroke('right hand', fromHigh, { time: 200, target: 'bell' }).possible, true);
  assert.deepEqual(
    performer.checkStroke('right hand', hit(0, 'bell'), { time: 150, target: 'high drum' }),
    { possible: false, reason: 'no time to move', shortest: 200 },
    'a table read both ways',
  );
  assert.deepEqual(
    performer.checkStroke('right hand', fromHigh, { time: 0, target: 'low drum' }),
    { possible: false, reason: 'too soon', shortest: 150 },
    'one effector, one target at a time',
  );
});

test('travelTime(): from a table either way, from places at a speed, nothing to the same target or a pair not given', () => {
  const performer = new Performer(HANDS_AND_FOOT);
  assert.equal(performer.travelTime('right hand', 'high drum', 'bell'), 200);
  assert.equal(performer.travelTime('right hand', 'bell', 'high drum'), 200);
  assert.equal(performer.travelTime('right hand', 'low drum', 'bell'), 0);
  assert.equal(performer.travelTime('right hand', 'bell', 'bell'), 0);
  // a pianist's finger, as an example: keys 3 apart, then 4 apart, at 0.02 a ms
  const keys = new Performer({
    effectors: [{ name: 'thumb', reach: ['c', 'e', 'g'], strokeInterval: 100, speed: 0.02 }],
    places: { c: { x: 0, y: 0 }, e: { x: 3, y: 0 }, g: { x: 3, y: 4 } },
  });
  assert.equal(keys.travelTime('thumb', 'c', 'e'), 150);
  assert.equal(keys.travelTime('thumb', 'c', 'g'), 250);
  assert.deepEqual(keys.checkStroke('thumb', hit(0, 'c'), { time: 200, target: 'g' }), {
    possible: false,
    reason: 'no time to move',
    shortest: 250,
  });
});

test('longestLimit: the longest stroke interval or move of any effector, past which no earlier stroke limits one', () => {
  assert.equal(new Performer(HANDS_AND_FOOT).longestLimit, 200);
  const slowFoot = {
    ...HANDS_AND_FOOT,
    effectors: [...HANDS_AND_FOOT.effectors, { name: 'left foot', reach: ['pedal'], strokeInterval: 260 }],
  };
  assert.equal(new Performer(slowFoot).longestLimit, 260);
});

test('maySoundTogether(): any effectors at once, but one twice or two of a group kept apart', () => {
  const performer = new Performer({ ...HANDS_AND_FOOT, apart: [['left hand', 'right foot']] });
  assert.equal(performer.maySoundTogether(['right hand', 'left hand']), true);
  assert.equal(performer.maySoundTogether(['right hand', 'right foot']), true);
  assert.equal(performer.maySoundTogether(['left hand', 'right foot']), false);
  assert.equal(
    performer.maySoundTogether(['right hand', 'right hand']),
    false,
    'one effector plays one target at a time',
  );
  assert.equal(performer.maySoundTogether([]), true);
});

test('loudnessCap(): full after a long rest, lower as the time since the last stroke shrinks, by the curve between its points', () => {
  const curve = [
    { rest: 1, cap: 0.6 },
    { rest: 2, cap: 1 },
  ];
  const performer = new Performer({ ...HANDS_AND_FOOT, loudness: curve });
  assert.equal(performer.loudnessCap('left hand', undefined, { time: 0, target: 'high drum' }), 1, 'nothing before');
  const previous = hit(0, 'high drum');
  // the left hand's stroke interval is 160 ms: a rest of 1.5 intervals is 240 ms, halfway from 0.6 to 1
  assert.equal(performer.loudnessCap('left hand', previous, { time: 240, target: 'high drum' }), 0.8);
  assert.equal(performer.loudnessCap('left hand', previous, { time: 320, target: 'high drum' }), 1);
  assert.equal(
    performer.loudnessCap('left hand', previous, { time: 1000, target: 'high drum' }),
    1,
    'held past the last',
  );
  assert.equal(
    performer.loudnessCap('left hand', previous, { time: 100, target: 'high drum' }),
    0.6,
    'held before the first',
  );
});

test('loudnessCap(): lower still after a move, the time spent moving taken from the rest', () => {
  const curve = [
    { rest: 0, cap: 0.2 },
    { rest: 2, cap: 1 },
  ];
  const performer = new Performer({ ...HANDS_AND_FOOT, loudness: curve });
  // 300 ms after the high drum: 2 of the right hand's 150 ms on the same drum; to the bell, 200 of them moving
  assert.equal(performer.loudnessCap('right hand', hit(0, 'high drum'), { time: 300, target: 'high drum' }), 1);
  assert.ok(
    Math.abs(performer.loudnessCap('right hand', hit(0, 'high drum'), { time: 300, target: 'bell' }) - 0.4667) < 1e-4,
  );
});

test('loudnessCap(): an effector’s own curve over the performer’s, the default where neither gives one', () => {
  const own = { ...HANDS_AND_FOOT.effectors[2], loudness: [{ rest: 1, cap: 0.5 }] };
  const performer = new Performer({ effectors: [HANDS_AND_FOOT.effectors[1], own] });
  const previous = hit(0, 'pedal');
  assert.equal(performer.loudnessCap('right foot', previous, { time: 10_000, target: 'pedal' }), 0.5);
  // the default: at one stroke interval, the cap its curve gives there
  const atOneInterval = DEFAULT_LOUDNESS_CURVE.find(({ rest }) => rest === 1).cap;
  assert.equal(
    performer.loudnessCap('left hand', hit(0, 'low drum'), { time: 160, target: 'low drum' }),
    atOneInterval,
  );
  assert.ok(DEFAULT_LOUDNESS_CURVE.every(({ cap }, index, points) => index === 0 || cap > points[index - 1].cap));
  assert.equal(DEFAULT_LOUDNESS_CURVE.at(-1).cap, 1, 'full at the end of the default');
});

test('Performer: a body that isn’t one is refused, saying what is wrong', () => {
  const refused = (shape, message) => assert.throws(() => new Performer(shape), { message });
  const hand = HANDS_AND_FOOT.effectors[1];
  refused({ effectors: [hand, hand] }, /left hand.*twice/);
  refused({ effectors: [{ ...hand, strokeInterval: 0 }] }, /left hand.*stroke interval.*above 0/);
  refused({ effectors: [{ ...hand, bounceInterval: 200 }] }, /left hand.*bounce interval.*above 0.*at most/);
  refused({ effectors: [{ ...hand, speed: 1 }] }, /left hand.*speed.*place.*high drum/);
  refused({ effectors: [hand], apart: [['left hand', 'tail']] }, /tail/);
  refused(
    {
      effectors: [hand],
      loudness: [
        { rest: 2, cap: 1 },
        { rest: 1, cap: 0.5 },
      ],
    },
    /loudness.*rest.*rising/,
  );
  refused({ effectors: [hand], loudness: [{ rest: 1, cap: 1.5 }] }, /loudness.*cap.*0.*1/);
  refused({ effectors: [hand], loudness: [] }, /loudness.*point/);
  assert.throws(() => new Performer(HANDS_AND_FOOT).checkStroke('tail', undefined, { time: 0, target: 'bell' }), {
    message: /no effector named tail/,
  });
});
