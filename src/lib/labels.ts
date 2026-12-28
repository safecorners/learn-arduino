export type LabelMode = 'parts' | 'wires' | 'off';

export const LABEL_MODES: readonly { mode: LabelMode; label: string }[] = [
  { mode: 'parts', label: '부품' },
  { mode: 'wires', label: '배선' },
  { mode: 'off', label: '숨김' },
];

export function labelsOf(saved: unknown, hasWires: boolean): LabelMode {
  if (saved === 'off') return 'off';
  if (saved === 'wires' && hasWires) return 'wires';
  return 'parts';
}
