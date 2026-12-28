'use client';

interface FlowToggleProps {
  on: boolean;
  onChange(on: boolean): void;
}

export function FlowToggle({ on, onChange }: FlowToggleProps) {
  return (
    <button
      type="button"
      id="flow-toggle"
      className="flow-toggle"
      aria-pressed={on}
      aria-keyshortcuts="F"
      title="전류 흐름 (F)"
      onClick={() => onChange(!on)}
    >
      <span className="flow-mark" aria-hidden="true" />
      전류 흐름
    </button>
  );
}
