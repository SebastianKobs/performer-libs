// ---------- feel/time-order: strokes taken in time, wherever they stand in the caller's order ----------

// The strokes' places, in rising time, those at one time in the order given
export function placesInTime(strokes: readonly { readonly time: number }[]): number[] {
  return [...strokes.keys()].sort((one, other) => (strokes[one]?.time ?? 0) - (strokes[other]?.time ?? 0));
}
