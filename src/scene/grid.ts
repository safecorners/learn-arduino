export const PITCH = 2.54;
export const COLS = 30;

export const ROW_Z: Record<string, number> = {
  'top-': -21.6,
  'top+': -19.05,
  a: -13.97,
  b: -11.43,
  c: -8.89,
  d: -6.35,
  e: -3.81,
  f: 3.81,
  g: 6.35,
  h: 8.89,
  i: 11.43,
  j: 13.97,
  'bot+': 19.05,
  'bot-': 21.6,
};

export interface Hole {
  col: number;
  row: string;
}

export const colX = (col: number) => (col - (COLS + 1) / 2) * PITCH;
export const isRail = (row: string) => row.length > 1;
export const railGap = (col: number) => col % 6 === 0;

export function holeExists({ col, row }: Hole): boolean {
  if (!Number.isInteger(col) || col < 1 || col > COLS || !Object.hasOwn(ROW_Z, row)) return false;
  return !(isRail(row) && railGap(col));
}

export function stripOf({ col, row }: Hole): string {
  if (isRail(row)) return row;
  return `${ROW_Z[row] < 0 ? 'top' : 'bot'}:${col}`;
}

export const holeName = ({ col, row }: Hole) => `${row}${col}`;
