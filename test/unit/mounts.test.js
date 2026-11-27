// The mounts resolve: generative-libs at generative/ and audio-libs at audio/, each library reached through its entry, as this
// repo's libraries reach them. generative/'s type through test/draws-in-turn.ts, which the type check reads; audio/'s function here.
// Without the submodules checked out, the imports fail: git submodule update --init --recursive
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickFrom } from '../../audio/base/util/index.ts';
import { drawsInTurn } from '../draws-in-turn.ts';

test("generative/'s Randomness hands its draws to audio/'s pick", () => {
  const randomness = drawsInTurn([0.5, 0.9]);
  const registers = ['low', 'middle', 'high'];
  const draw = () => randomness.next();
  assert.equal(pickFrom(registers, draw), 'middle');
  assert.equal(pickFrom(registers, draw), 'high');
  const forked = randomness.fork('again');
  assert.equal(
    pickFrom(registers, () => forked.next()),
    'middle',
  );
});
