/** 3D 화면에 무엇의 이름표를 보여 줄지: 부품, 배선, 숨김(점만) */
export type LabelMode = 'parts' | 'wires' | 'off';

export const LABEL_MODES: readonly { mode: LabelMode; label: string }[] = [
  { mode: 'parts', label: '부품' },
  { mode: 'wires', label: '배선' },
  { mode: 'off', label: '숨김' },
];

/**
 * 저장해 둔 선택을 지금 화면에서 쓸 수 있는 표시로 바꿔요.
 * 고른 적이 없으면 부품이고, 점퍼선이 없는 화면에서는 배선을 고를 수 없어서 부품이 돼요.
 */
export function labelsOf(saved: unknown, hasWires: boolean): LabelMode {
  if (saved === 'off') return 'off';
  if (saved === 'wires' && hasWires) return 'wires';
  return 'parts';
}
