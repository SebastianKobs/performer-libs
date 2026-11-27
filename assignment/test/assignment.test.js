// Assignment (assignment/): which effector plays each note of a timed sequence, the cheapest within the body's limits, on
// generative/paths' cheapestPath. The example is a percussionist's two hands on three drums, a foot on a pedal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignEffectors } from '../index.ts';
import { Performer } from '../../performer/index.ts';

const HANDS_AND_FOOT_SHAPE = {
  effectors: [
    {
      name: 'right hand',
      reach: ['high drum', 'low drum', 'bell'],
      strokeInterval: 150,
      travel: { 'high drum': { bell: 200 } },
    },
    { name: 'left hand', reach: ['high drum', 'low drum'], strokeInterval: 160 },
    { name: 'right foot', reach: ['pedal'], strokeInterval: 170 },
  ],
};
// its longest limit is the right hand's move to the bell, 200 ms: a stroke 200 ms back limits nothing
const HANDS_AND_FOOT = new Performer(HANDS_AND_FOOT_SHAPE);
const RIGHT = 'right hand';
const LEFT = 'left hand';
const FOOT = 'right foot';
// the left hand costs 1 a note: the right is the one preferred
const RIGHT_PREFERRED = { strokeCost: (effector) => (effector === LEFT ? 1 : 0) };

function notesAt(times, target = 'high drum') {
  return times.map((time) => ({ time, target }));
}

test('assignEffectors(): a note every 100 ms is too fast for one hand, so the hands alternate', () => {
  const costs = { ...RIGHT_PREFERRED, lead: { effector: RIGHT, cost: 5 } };
  // R L R L: the two left notes cost 2; L R L R would cost 2 and the lead 5.
  // Two states a layer: either hand, the other's stroke 100 ms back still remembered, the one 200 ms back forgotten
  assert.deepEqual(assignEffectors({ notes: notesAt([0, 100, 200, 300]), performer: HANDS_AND_FOOT, costs }), {
    found: true,
    effectors: [RIGHT, LEFT, RIGHT, LEFT],
    cost: 2,
    states: 8,
  });
  // a note every 200 ms: the right hand alone, for nothing
  const slow = assignEffectors({ notes: notesAt([0, 200, 400]), performer: HANDS_AND_FOOT, costs });
  assert.deepEqual(slow.effectors, [RIGHT, RIGHT, RIGHT]);
  assert.equal(slow.cost, 0);
});

test('assignEffectors(): an anchor holds a note to its effector, the rest fitted round it', () => {
  const costs = { ...RIGHT_PREFERRED, lead: { effector: RIGHT, cost: 5 } };
  const notes = notesAt([0, 100, 200, 300]);
  notes[0] = { ...notes[0], effector: LEFT };
  // L R L R: the two left notes 2, the lead missed 5
  const result = assignEffectors({ notes, performer: HANDS_AND_FOOT, costs });
  assert.deepEqual(result.effectors, [LEFT, RIGHT, LEFT, RIGHT]);
  assert.equal(result.cost, 7);
  notes[3] = { ...notes[3], effector: LEFT };
  assert.equal(
    assignEffectors({ notes, performer: HANDS_AND_FOOT, costs }).found,
    false,
    'anchors no alternation can keep',
  );
});

test('assignEffectors(): a target no effector reaches, or a note no effector is free for, blocks at that note', () => {
  const unreachable = [...notesAt([0, 200]), { time: 400, target: 'gong' }];
  assert.deepEqual(assignEffectors({ notes: unreachable, performer: HANDS_AND_FOOT }), {
    found: false,
    blockedAt: 2,
    states: 4,
  });
  // 0 and 50 take both hands; at 100 the right needs 150 since 0, the left 160 since 50
  const tooFast = notesAt([100, 0, 50]);
  assert.deepEqual(assignEffectors({ notes: tooFast, performer: HANDS_AND_FOOT }), {
    found: false,
    blockedAt: 0,
    states: 4,
  });
  const anchoredAway = [{ time: 0, target: 'bell', effector: LEFT }];
  assert.equal(assignEffectors({ notes: anchoredAway, performer: HANDS_AND_FOOT }).found, false);
});

test('assignEffectors(): notes at once take an effector each, as they may sound together', () => {
  // the left on the high drum costs 1, the right on the low drum 1: R high, L low costs nothing
  const crossed = {
    strokeCost: (effector, target) => Number(effector === LEFT ? target === 'high drum' : target === 'low drum'),
  };
  const together = [
    { time: 0, target: 'low drum' },
    { time: 0, target: 'high drum' },
    { time: 0, target: 'pedal' },
  ];
  assert.deepEqual(assignEffectors({ notes: together, performer: HANDS_AND_FOOT, costs: crossed }), {
    found: true,
    effectors: [LEFT, RIGHT, FOOT],
    cost: 0,
    states: 2,
  });
  const threeDrums = [...together.slice(0, 2), { time: 0, target: 'high drum' }];
  assert.equal(
    assignEffectors({ notes: threeDrums, performer: HANDS_AND_FOOT }).found,
    false,
    'two hands, three drums',
  );
  const apart = new Performer({ ...HANDS_AND_FOOT_SHAPE, apart: [[RIGHT, LEFT]] });
  assert.equal(assignEffectors({ notes: together.slice(0, 2), performer: apart }).found, false, 'hands kept apart');
});

test('assignEffectors(): a move cost between two layers’ strokes is counted, as for a hand leaving its drum', () => {
  // 3 for each effector that plays two layers in a row on two targets; the left hand dearer on the high drum
  const costs = {
    strokeCost: (effector, target) => {
      if (effector !== LEFT) {
        return 0;
      }
      return target === 'high drum' ? 2 : 1;
    },
    moveCost: (previous, next) =>
      3
      * next.filter((stroke) =>
        previous.some((before) => before.effector === stroke.effector && before.target !== stroke.target),
      ).length,
  };
  const notes = [0, 200, 400, 600].map((time, index) => ({ time, target: index % 2 ? 'low drum' : 'high drum' }));
  // R L R L: the left's two low notes 2; the right alone would move three times, 9
  const result = assignEffectors({ notes, performer: HANDS_AND_FOOT, costs });
  assert.deepEqual(result.effectors, [RIGHT, LEFT, RIGHT, LEFT]);
  assert.equal(result.cost, 2);
  const seen = [];
  assignEffectors({
    notes: notesAt([0, 200]),
    performer: HANDS_AND_FOOT,
    costs: {
      moveCost: (previous, next) => {
        seen.push({ previous, next });
        return 0;
      },
    },
  });
  assert.deepEqual(seen[0], {
    previous: [{ effector: RIGHT, target: 'high drum', time: 0 }],
    next: [{ effector: RIGHT, target: 'high drum', time: 200 }],
  });
});

test('assignEffectors(): times in beats at a tempo; 16ths at 120 bpm, 125 ms apart, take both hands, at 60 bpm one', () => {
  const sixteenths = notesAt([0, 0.25, 0.5, 0.75]);
  const costs = { ...RIGHT_PREFERRED, lead: { effector: RIGHT, cost: 5 } };
  const fast = assignEffectors({ notes: sixteenths, performer: HANDS_AND_FOOT, tempo: 120, costs });
  assert.deepEqual(fast.effectors, [RIGHT, LEFT, RIGHT, LEFT]);
  const slow = assignEffectors({ notes: sixteenths, performer: HANDS_AND_FOOT, tempo: 60, costs });
  assert.deepEqual(slow.effectors, [RIGHT, RIGHT, RIGHT, RIGHT]);
});

test('assignEffectors(): no notes, nothing to assign; a time or a tempo that isn’t one is refused', () => {
  assert.deepEqual(assignEffectors({ notes: [], performer: HANDS_AND_FOOT }), {
    found: true,
    effectors: [],
    cost: 0,
    states: 0,
  });
  assert.throws(() => assignEffectors({ notes: [{ time: NaN, target: 'bell' }], performer: HANDS_AND_FOOT }), {
    message: /note 0.*time/,
  });
  assert.throws(() => assignEffectors({ notes: notesAt([0]), performer: HANDS_AND_FOOT, tempo: 0 }), {
    message: /tempo.*above 0/,
  });
});
