// ---------- assignment/layers: the notes grouped by their place on the grid, those at one place one layer ----------

import { beatsToMs } from '../audio/music/meter/index.ts';
import type { TimedNote } from './problem.ts';

// A note in its layer: its place among the notes given, when it sounds in ms, its target, and its anchor where it has one
export interface LayerNote {
  readonly index: number;
  readonly time: number;
  readonly target: string;
  readonly anchor: string | undefined;
}
// The notes at one place on the grid, in the order given, each sounding at its own time
//   time: its earliest note's, in ms, from which a phrase's silence is measured
//   nextTime: the earliest any later layer sounds, Infinity after the last: a stroke that far back limits none to come
//   startsPhrase: whether a phrase starts here
export interface Layer {
  readonly time: number;
  readonly nextTime: number;
  readonly notes: readonly LayerNote[];
  readonly startsPhrase: boolean;
}

// The notes in layers rising in their place on the grid, compared exactly, those at one place as given one layer;
// their times in ms, from beats at the tempo where there is one. A phrase starts at the first layer and where a layer's
// earliest note comes at least `silence` ms after the earliest of the layer before. Refused where a place, a time or
// the tempo isn't one.
export function layersOf(notes: readonly TimedNote[], tempo: number | undefined, silence: number): Layer[] {
  checkNotes(notes, tempo);
  const byPlace = new Map<number, LayerNote[]>();
  for (const [index, note] of notes.entries()) {
    const layer = byPlace.get(note.at) ?? [];
    layer.push({ index, time: toMs(note.time, tempo), target: note.target, anchor: note.effector });
    byPlace.set(note.at, layer);
  }
  const layers = [...byPlace.keys()].sort((one, other) => one - other).map((at) => byPlace.get(at) ?? []);
  const times = layers.map((layer) => Math.min(...layer.map(({ time }) => time)));
  const nextTimes = soonestAfter(times);
  return layers.map((layerNotes, place) => {
    const time = times[place] ?? 0;
    const before = times[place - 1];
    const startsPhrase = before === undefined || time - before >= silence;
    return { time, nextTime: nextTimes[place] ?? Infinity, notes: layerNotes, startsPhrase };
  });
}

function checkNotes(notes: readonly TimedNote[], tempo: number | undefined): void {
  if (tempo !== undefined && !(tempo > 0)) {
    throw new Error(`An assignment's tempo, in quarters a minute, is above 0, not ${tempo}`);
  }
  const misplaced = notes.findIndex((note) => !Number.isFinite(note.at));
  if (misplaced !== -1) {
    throw new Error(
      `An assignment's note ${misplaced}: its place on the grid, at, is a finite number of beats, not ${notes[misplaced]?.at}`,
    );
  }
  const untimed = notes.findIndex((note) => !Number.isFinite(note.time));
  if (untimed !== -1) {
    throw new Error(`An assignment's note ${untimed}: its time is a finite number, not ${notes[untimed]?.time}`);
  }
}

function toMs(time: number, tempo: number | undefined): number {
  if (tempo === undefined) {
    return time;
  }
  return beatsToMs(time, tempo);
}

// For each layer, the earliest time of any after it: a feel may play a later layer's note before an earlier one's
function soonestAfter(times: readonly number[]): number[] {
  const soonest = times.map(() => Infinity);
  for (let place = times.length - 2; place >= 0; place--) {
    soonest[place] = Math.min(soonest[place + 1] ?? Infinity, times[place + 1] ?? Infinity);
  }
  return soonest;
}
