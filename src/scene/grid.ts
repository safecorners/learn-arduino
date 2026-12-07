/**
 * 브레드보드의 격자예요. three를 쓰지 않는 순수 계산이라
 * 3D 부품(parts.ts)뿐 아니라 배선 검사와 테스트에서도 같은 값을 써요. 단위는 mm예요.
 */
export const PITCH = 2.54;
export const COLS = 30;

/** 줄 이름 → 브레드보드 가운데에서 본 z 위치. a~e와 f~j 사이에 홈이 있고, 바깥쪽 두 줄씩이 전원 레일이에요. */
export const ROWS: Record<string, number> = {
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

/** 브레드보드의 구멍 하나. col: 1~30, row: a~j 또는 top-/top+/bot+/bot- */
export interface Hole {
  col: number;
  row: string;
}

export const colX = (col: number) => (col - (COLS + 1) / 2) * PITCH;
export const isRail = (row: string) => row.length > 1;
/** 전원 레일은 다섯 칸마다 한 칸씩 구멍이 비어 있어요. */
export const railGap = (col: number) => col % 6 === 0;

export function holeExists({ col, row }: Hole): boolean {
  if (!Number.isInteger(col) || col < 1 || col > COLS || !Object.hasOwn(ROWS, row)) return false;
  return !(isRail(row) && railGap(col));
}

/**
 * 안에서 서로 이어진 구멍 묶음의 이름이에요.
 * 세로 다섯 칸(a~e, f~j)이 한 묶음이고, 전원 레일은 한 줄이 통째로 한 묶음이에요.
 */
export function stripOf({ col, row }: Hole): string {
  if (isRail(row)) return row;
  return `${ROWS[row] < 0 ? 'top' : 'bot'}:${col}`;
}

export const holeName = ({ col, row }: Hole) => `${row}${col}`;
