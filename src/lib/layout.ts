/** 화면의 틀에서 접을 수 있는 것: 수업 목록과 수업 패널. true면 펴져 있어요. */
export interface Layout {
  nav: boolean;
  panel: boolean;
}

export const OPEN_LAYOUT: Layout = { nav: true, panel: true };

/**
 * 저장해 둔 값을 틀의 상태로 읽어요. 저장한 적이 없거나, 일부만 있거나, 엉뚱한 값이어도 돼요.
 * 접었다고 분명히 적힌 것(false)만 접고, 나머지는 펴 둬요.
 */
export function layoutOf(saved: unknown): Layout {
  const { nav, panel } = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof Layout, unknown>>;
  return { nav: nav !== false, panel: panel !== false };
}
