// ---------- feel/contour: accents standing out of the strokes around them ----------
// Measured on players, as an example drummers: an accent strikes about twice as hard as the strokes around it, and the
// same effector's stroke just before it is weaker, as it is already lifting for the accent.

// Which levels are accents, and the optional factors that shape the strokes round them
//   overNeighbors: an accent's velocity over its neighbors' at least, by lowering them
//   before: the factor on the stroke before an accent by the same effector, below 1 weaker
export interface AccentContour {
  readonly accents: readonly string[];
  readonly overNeighbors?: number;
  readonly before?: number;
}

// A stroke as the contour reads it: its level, and its effector where the caller names one
export interface ContourStroke {
  readonly level: string;
  readonly effector?: string | undefined;
}

// An accent about twice its neighbors, the stroke before it 0.85 of what it was
export const DEFAULT_CONTOUR: AccentContour = Object.freeze({ accents: ['accent'], overNeighbors: 2, before: 0.85 });

// The velocities with the contour applied round each accent: first its neighbors held under it by `overNeighbors`, then
// the stroke before it by its effector, or the stroke before it where no effector is named, weakened by `before`.
// An accent is never lowered by another's contour.
export function contoured(
  velocities: readonly number[],
  strokes: readonly ContourStroke[],
  contour: AccentContour,
): number[] {
  const shaped = [...velocities];
  const accents = strokes.map(({ level }) => contour.accents.includes(level));
  for (const [place, velocity] of velocities.entries()) {
    if (!accents[place]) {
      continue;
    }
    if (contour.overNeighbors !== undefined) {
      holdNeighbors(shaped, accents, place, velocity / contour.overNeighbors);
    }
    const before = strokeBefore(strokes, place);
    if (before !== undefined && !accents[before] && contour.before !== undefined) {
      shaped[before] = (shaped[before] ?? 0) * contour.before;
    }
  }
  return shaped;
}

// the strokes either side of an accent, but accents, held at most to the ceiling
function holdNeighbors(shaped: number[], accents: readonly boolean[], place: number, ceiling: number): void {
  for (const neighbor of [place - 1, place + 1]) {
    const velocity = shaped[neighbor];
    if (velocity !== undefined && !accents[neighbor]) {
      shaped[neighbor] = Math.min(velocity, ceiling);
    }
  }
}

// the place of the last stroke before this one by its effector, or just before it where it names none
function strokeBefore(strokes: readonly ContourStroke[], place: number): number | undefined {
  const effector = strokes[place]?.effector;
  for (let earlier = place - 1; earlier >= 0; earlier--) {
    if (effector === undefined || strokes[earlier]?.effector === effector) {
      return earlier;
    }
  }
  return undefined;
}
