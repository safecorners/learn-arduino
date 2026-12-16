/** 화면의 틀: 접을 수 있는 것(수업 목록, 수업 패널. true면 펴져 있어요)과 실행 기록의 높이 */
export interface Layout {
  nav: boolean;
  panel: boolean;
  /** 실행 기록에서 줄이 보이는 칸의 높이(px) */
  serialHeight: number;
}

/** 접을 수 있는 것의 이름 */
export type Fold = 'nav' | 'panel';

/** 실행 기록의 높이(px): 범위와 기본 높이, 키보드로 바꿀 때의 한 걸음 */
export const SERIAL_HEIGHT = { min: 80, max: 480, base: 150, step: 16 } as const;

export const OPEN_LAYOUT: Layout = { nav: true, panel: true, serialHeight: SERIAL_HEIGHT.base };

/** 높이를 범위 안의 정수로 맞춰요. 숫자가 아니면(저장한 적이 없거나 엉뚱한 값) 기본 높이예요. */
export function clampSerialHeight(height: unknown): number {
  if (typeof height !== 'number' || !Number.isFinite(height)) return SERIAL_HEIGHT.base;
  return Math.round(Math.min(SERIAL_HEIGHT.max, Math.max(SERIAL_HEIGHT.min, height)));
}

/**
 * 손잡이를 끌 때의 높이. down은 잡은 곳에서 아래로 움직인 거리(px)예요. 위로 끌면 높아져요.
 * from은 잡았을 때 보이던 높이예요. 창이 낮으면 정한 높이(set)보다 낮을 수 있어요.
 * 그때는 위로 끌어도 더 높일 자리가 없으니 정한 높이를 지키고, 정한 높이를 넘게 끌 때만 그만큼 높아져요.
 * 아래로 끌면 보이던 높이에서 낮아져요.
 */
export function dragSerialHeight(from: number, down: number, set = from): number {
  const next = clampSerialHeight(from - down);
  return next < from ? next : Math.max(set, next);
}

/** 키보드로 한 걸음 높이거나(1) 낮춰요(-1). from과 set은 끌 때와 같아요. */
export function stepSerialHeight(from: number, direction: 1 | -1, set = from): number {
  return dragSerialHeight(from, -direction * SERIAL_HEIGHT.step, set);
}

/**
 * 저장해 둔 값을 틀의 상태로 읽어요. 저장한 적이 없거나, 일부만 있거나(높이를 저장하기 전의 값), 엉뚱한 값이어도 돼요.
 * 접었다고 분명히 적힌 것(false)만 접고, 나머지는 펴 둬요.
 */
export function layoutOf(saved: unknown): Layout {
  const { nav, panel, serialHeight } = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof Layout, unknown>>;
  return { nav: nav !== false, panel: panel !== false, serialHeight: clampSerialHeight(serialHeight) };
}
