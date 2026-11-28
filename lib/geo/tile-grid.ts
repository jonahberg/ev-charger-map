/**
 * The 50 states, DC and Puerto Rico as a grid of equal tiles, placed roughly
 * where they sit on a map, so a figure can give every place the same weight.
 * Columns run west to east and rows north to south.
 */
const ROWS: (string | null)[][] = [
  ["AK", null, null, null, null, null, null, null, null, null, "ME"],
  [null, null, null, null, null, null, null, null, null, "VT", "NH"],
  ["WA", "ID", "MT", "ND", "MN", "IL", "WI", "MI", "NY", "RI", "MA"],
  ["OR", "NV", "WY", "SD", "IA", "IN", "OH", "PA", "NJ", "CT", null],
  ["CA", "UT", "CO", "NE", "MO", "KY", "WV", "VA", "MD", "DE", null],
  [null, "AZ", "NM", "KS", "AR", "TN", "NC", "SC", "DC", null, null],
  [null, null, null, "OK", "LA", "MS", "AL", "GA", null, null, null],
  ["HI", null, null, "TX", null, null, null, null, "FL", null, "PR"],
];

export const TILE_COLUMNS = ROWS[0].length;
export const TILE_ROWS = ROWS.length;

/** Every place with its tile, row by row. */
export const TILES: { code: string; row: number; column: number }[] = ROWS.flatMap((cells, row) =>
  cells.flatMap((code, column) => (code ? [{ code, row, column }] : [])),
);
