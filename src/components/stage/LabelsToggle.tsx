'use client';

import { LABEL_MODES, type LabelMode } from '@/lib/labels';

interface LabelsToggleProps {
  mode: LabelMode;
  /** 이 화면에 점퍼선이 있는지. 없으면 "배선"을 고를 수 없어요. */
  hasWires: boolean;
  onChange(mode: LabelMode): void;
}

/** 3D 화면에 무엇의 이름표를 보여 줄지 고르는 단추: 부품 | 배선 | 숨김 */
export function LabelsToggle({ mode, hasWires, onChange }: LabelsToggleProps) {
  return (
    <div className="view-toggle labels-toggle" role="radiogroup" aria-label="이름표" id="labels-toggle">
      {LABEL_MODES.filter((option) => hasWires || option.mode !== 'wires').map((option) => (
        <button
          key={option.mode}
          type="button"
          role="radio"
          aria-checked={option.mode === mode}
          data-labels={option.mode}
          onClick={() => onChange(option.mode)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
