// Assignment (assignment/) on seeded random sequences: every assignment found keeps the body's limits and its anchors, the
// same as the cheapest of every assignment tried on small cases, and a dense one's states stay few. The example
// bodies are a percussionist's hands and feet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignEffectors } from '../index.ts';
import { Performer } from '../../performer/index.ts';
import { seededRandomness } from '../../generative/randomness/index.ts';

// three effectors on four targets and one no effector reaches; the first bounces doubles; two kept apart
const SMALL_BODY = new Performer({
  effectors: [
    {
      name: 'first',
      reach: ['one', 'two', 'three'],
      strokeInterval: 100,
      bounceInterval: 60,
      travel: { one: { three: 150 } },
    },
    { name: 'second', reach: ['one', 'two'], strokeInterval: 120 },
    { name: 'third', reach: ['three', 'four'], strokeInterval: 90, travel: { three: { four: 130 } } },
  ],
  apart: [['second', 'third']],
});
const SMALL_TARGETS = ['one', 'two', 'three', 'four', 'one', 'two', 'nowhere'];

function drawWhole(randomness, below) {
  return Math.floor(randomness.next() * below);
}
function drawFrom(randomness, list) {
  return list[drawWhole(randomness, list.length)];
}

// notes on a grid of `step` ms, `slots` long, so some fall together, each sounding on its place; a few anchored to an
// effector that reaches the note's target, or to any where none does
function randomNotes(randomness, count, performer, targets, { slots = count + 2, step = 40 } = {}) {
  return Array.from({ length: count }, () => {
    const at = drawWhole(randomness, slots);
    const note = { at, time: step * at, target: drawFrom(randomness, targets) };
    if (randomness.next() >= 0.15) {
      return note;
    }
    const reaching = performer.effectorsReaching(note.target);
    const anchors = reaching.length > 0 ? reaching : performer.effectorNames;
    return { ...note, effector: drawFrom(randomness, anchors) };
  });
}

// whole costs, so sums are exact: a preference drawn for each effector and target, 1 for each effector that plays two
// layers in a row on two targets, and 2 for a phrase not started by the first effector
function randomCosts(randomness, performer, targets) {
  const preference = new Map();
  for (const effector of performer.effectorNames) {
    for (const target of targets) {
      preference.set(`${effector}/${target}`, drawWhole(randomness, 4));
    }
  }
  return {
    strokeCost: (effector, target) => preference.get(`${effector}/${target}`),
    moveCost: (previous, next) =>
      next.filter((stroke) =>
        previous.some((before) => before.effector === stroke.effector && before.target !== stroke.target),
      ).length,
    lead: { effector: performer.effectorNames[0], cost: 2 },
  };
}

// the notes by their place on the grid, those at one place a layer in the notes' order, each note with its index
function layersOf(notes) {
  const places = [...new Set(notes.map((note) => note.at))].sort((one, other) => one - other);
  return places.map((at) => notes.flatMap((note, index) => (note.at === at ? [{ ...note, index }] : [])));
}

// when a layer's earliest note sounds
function earliestOf(layer) {
  return Math.min(...layer.map((note) => note.time));
}

// Whether an effector a note keeps the body's limits and the anchors: each effector's strokes one after another, each at
// its own time, as checkStroke allows, each layer's effectors free to sound together
function isPlayable(notes, effectors, performer) {
  if (notes.some((note, index) => note.effector !== undefined && note.effector !== effectors[index])) {
    return false;
  }
  const layers = layersOf(notes);
  if (!layers.every((layer) => performer.maySoundTogether(layer.map((note) => effectors[note.index])))) {
    return false;
  }
  const last = new Map();
  for (const layer of layers) {
    for (const note of layer) {
      const effector = effectors[note.index];
      const check = performer.checkStroke(effector, last.get(effector), note);
      if (!check.possible) {
        return false;
      }
      last.set(effector, check.played);
    }
  }
  return true;
}

// what an assignment costs, counted as the costs say: each stroke, each move between two layers, each phrase's lead
function costOf(notes, effectors, performer, costs) {
  const layers = layersOf(notes);
  const strokesOf = (layer) =>
    layer.map((note) => ({ effector: effectors[note.index], target: note.target, time: note.time }));
  let cost = 0;
  for (const [place, layer] of layers.entries()) {
    const strokes = strokesOf(layer);
    cost += strokes.reduce((sum, stroke) => sum + costs.strokeCost(stroke.effector, stroke.target), 0);
    const before = layers[place - 1];
    if (before !== undefined) {
      cost += costs.moveCost(strokesOf(before), strokes);
    }
    const startsPhrase = before === undefined || earliestOf(layer) - earliestOf(before) >= performer.longestLimit;
    if (startsPhrase && !strokes.some((stroke) => stroke.effector === costs.lead.effector)) {
      cost += costs.lead.cost;
    }
  }
  return cost;
}

function* everyAssignment(count, effectorNames, done = []) {
  if (done.length === count) {
    yield done;
    return;
  }
  for (const effector of effectorNames) {
    yield* everyAssignment(count, effectorNames, [...done, effector]);
  }
}

// Over so many small seeded rounds, each sequence's assignment against every one tried: none found where none plays,
// else the cheapest cost, playable and counted as the costs say. `feel` moves each round's notes off their places.
// How many rounds found one.
function againstEveryAssignment(randomness, rounds, feel = (notes) => notes) {
  let found = 0;
  for (let round = 0; round < rounds; round++) {
    const notes = feel(randomNotes(randomness, 1 + drawWhole(randomness, 6), SMALL_BODY, SMALL_TARGETS));
    const costs = randomCosts(randomness, SMALL_BODY, SMALL_TARGETS);
    let cheapest = Infinity;
    for (const effectors of everyAssignment(notes.length, SMALL_BODY.effectorNames)) {
      if (isPlayable(notes, effectors, SMALL_BODY)) {
        cheapest = Math.min(cheapest, costOf(notes, effectors, SMALL_BODY, costs));
      }
    }
    const result = assignEffectors({ notes, performer: SMALL_BODY, costs });
    const what = `round ${round}: ${JSON.stringify(notes)}`;
    if (cheapest === Infinity) {
      assert.equal(result.found, false, what);
      continue;
    }
    found++;
    assert.equal(result.found, true, what);
    assert.equal(result.cost, cheapest, what);
    assert.ok(isPlayable(notes, result.effectors, SMALL_BODY), what);
    assert.equal(costOf(notes, result.effectors, SMALL_BODY, costs), result.cost, `${what}: its cost as counted`);
  }
  return found;
}

test('assignEffectors(): the same cost as the cheapest of every assignment tried, on small seeded sequences', () => {
  const found = againstEveryAssignment(seededRandomness(23), 200);
  assert.ok(found > 50, `enough rounds with an assignment to compare: ${found}`);
});

test('assignEffectors(): the same as every assignment tried where a feel plays each note off its place', () => {
  // up to 25 ms either way on a grid of 40: a layer's notes apart, and a later layer's note at times before an
  // earlier one's
  const randomness = seededRandomness(29);
  const felt = (notes) => notes.map((note) => ({ ...note, time: note.time + 25 * (2 * randomness.next() - 1) }));
  const found = againstEveryAssignment(randomness, 300, felt);
  assert.ok(found > 50, `enough rounds with an assignment to compare: ${found}`);
});

// a percussionist's four limbs on eight targets, as an example
const FOUR_LIMBS = new Performer({
  effectors: [
    {
      name: 'right hand',
      reach: ['high drum', 'snare', 'mid drum', 'low drum', 'bell', 'cymbal'],
      strokeInterval: 150,
      bounceInterval: 80,
      travel: { 'high drum': { 'low drum': 120, cymbal: 110 }, snare: { 'low drum': 110, cymbal: 100 } },
    },
    {
      name: 'left hand',
      reach: ['high drum', 'snare', 'mid drum', 'low drum', 'bell'],
      strokeInterval: 160,
      bounceInterval: 80,
      travel: { 'high drum': { 'low drum': 120 }, bell: { 'low drum': 130 } },
    },
    { name: 'right foot', reach: ['low pedal'], strokeInterval: 170 },
    {
      name: 'left foot',
      reach: ['high pedal', 'low pedal'],
      strokeInterval: 170,
      travel: { 'high pedal': { 'low pedal': 150 } },
    },
  ],
});
const LIMB_TARGETS = ['high drum', 'snare', 'mid drum', 'low drum', 'bell', 'cymbal', 'low pedal', 'high pedal'];

test('assignEffectors(): on long seeded sequences, no effector faster than its limits, none on two targets at once, anchors kept', () => {
  const randomness = seededRandomness(5);
  let found = 0;
  for (let round = 0; round < 60; round++) {
    const notes = randomNotes(randomness, 40, FOUR_LIMBS, LIMB_TARGETS, { slots: 120, step: 150 });
    const costs = randomCosts(randomness, FOUR_LIMBS, LIMB_TARGETS);
    const result = assignEffectors({ notes, performer: FOUR_LIMBS, costs });
    if (!result.found) {
      assert.ok(notes[result.blockedAt] !== undefined, `round ${round}: blocked at a note`);
      continue;
    }
    found++;
    assert.ok(isPlayable(notes, result.effectors, FOUR_LIMBS), `round ${round}`);
    assert.equal(
      costOf(notes, result.effectors, FOUR_LIMBS, costs),
      result.cost,
      `round ${round}: its cost as counted`,
    );
  }
  assert.ok(found > 15, `enough rounds with an assignment to check: ${found}`);
});

// 64 bars of 16ths at 100 bpm, 150 ms apart: a hand note on each, a second on some, the feet on others
function denseSequence(randomness) {
  const handTargets = ['high drum', 'snare', 'mid drum', 'low drum', 'bell'];
  const notes = [];
  for (let sixteenth = 0; sixteenth < 64 * 16; sixteenth++) {
    const time = sixteenth / 4;
    notes.push({ at: time, time, target: drawFrom(randomness, handTargets) });
    if (sixteenth % 4 === 0 && randomness.next() < 0.5) {
      notes.push({ at: time, time, target: 'cymbal' });
    }
    if (sixteenth % 2 === 0 && randomness.next() < 0.6) {
      notes.push({ at: time, time, target: 'low pedal' });
    }
    if (sixteenth % 8 === 4) {
      notes.push({ at: time, time, target: 'high pedal' });
    }
  }
  return notes;
}

test('assignEffectors(): 64 bars of dense 16ths, four effectors on eight targets, kept to few states', (context) => {
  const randomness = seededRandomness(11);
  const notes = denseSequence(randomness);
  const costs = randomCosts(randomness, FOUR_LIMBS, LIMB_TARGETS);
  const started = performance.now();
  const result = assignEffectors({ notes, performer: FOUR_LIMBS, costs, tempo: 100 });
  const took = performance.now() - started;
  const layers = 64 * 16;
  context.diagnostic(
    `${notes.length} notes, ${layers} layers: ${result.states} states, ${(result.states / layers).toFixed(1)} a layer, ${took.toFixed(0)} ms`,
  );
  assert.equal(result.found, true);
  assert.ok(
    isPlayable(
      notes.map((note) => ({ ...note, time: note.time * 600 })),
      result.effectors,
      FOUR_LIMBS,
    ),
  );
  assert.ok(result.states / layers < 50, `states a layer: ${result.states / layers}`);
  assert.ok(took < 10_000, `took ${took} ms`);
});
