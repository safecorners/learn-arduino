'use client';

import { LABEL_MODES, type LabelMode } from '@/lib/labels';

interface LabelsToggleProps {
  mode: LabelMode;
  hasWires: boolean;
  onChange(mode: LabelMode): void;
}

export function LabelsToggle({ mode, hasWires, onChange }: LabelsToggleProps) {
  return (
    <div className="labels-field">
      <span className="labels-caption" id="labels-caption" aria-hidden="true">
        이름표
      </span>
      <div className="view-toggle labels-toggle" role="radiogroup" aria-labelledby="labels-caption" id="labels-toggle">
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
    </div>
  );
}
