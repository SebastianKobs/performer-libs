// ---------- assignment/layers: the notes grouped by time, those at the same time one layer ----------

import { beatsToMs } from '../audio/music/meter/index.ts';
import type { TimedNote } from './problem.ts';

// A note in its layer: its place among the notes given, its target, and its anchor where it has one
export interface LayerNote {
  readonly index: number;
  readonly target: string;
  readonly anchor: string | undefined;
}
// The notes sounding at one time, in ms, in the order given; and whether a phrase starts there
export interface Layer {
  readonly time: number;
  readonly notes: readonly LayerNote[];
  readonly startsPhrase: boolean;
}

// The notes in layers rising in time, those at the same time as given one layer; their times in ms, from beats at
// the tempo where there is one. A phrase starts at the first layer and after a silence of at least `silence` ms.
// Refused where a time or the tempo isn't one.
export function layersOf(notes: readonly TimedNote[], tempo: number | undefined, silence: number): Layer[] {
  checkTimes(notes, tempo);
  const byTime = new Map<number, LayerNote[]>();
  for (const [index, note] of notes.entries()) {
    const layer = byTime.get(note.time) ?? [];
    layer.push({ index, target: note.target, anchor: note.effector });
    byTime.set(note.time, layer);
  }
  const times = [...byTime.keys()].sort((one, other) => one - other);
  return times.map((time, place) => {
    const inMs = toMs(time, tempo);
    const before = times[place - 1];
    const startsPhrase = before === undefined || inMs - toMs(before, tempo) >= silence;
    return { time: inMs, notes: byTime.get(time) ?? [], startsPhrase };
  });
}

function checkTimes(notes: readonly TimedNote[], tempo: number | undefined): void {
  if (tempo !== undefined && !(tempo > 0)) {
    throw new Error(`An assignment's tempo, in quarters a minute, is above 0, not ${tempo}`);
  }
  const wrong = notes.findIndex((note) => !Number.isFinite(note.time));
  if (wrong !== -1) {
    throw new Error(`An assignment's note ${wrong}: its time is a finite number, not ${notes[wrong]?.time}`);
  }
}

function toMs(time: number, tempo: number | undefined): number {
  if (tempo === undefined) {
    return time;
  }
  return beatsToMs(time, tempo);
}
