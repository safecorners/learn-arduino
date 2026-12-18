'use client';

interface FlowToggleProps {
  on: boolean;
  onChange(on: boolean): void;
}

/**
 * 점퍼선의 전류 흐름(움직이는 구슬과 신호 꼬리표)을 함께 켜고 끄는 단추예요. F 키와 같아요.
 * 켜고 끄는 단추라서 이름은 늘 "전류 흐름"이고, 켜져 있는지는 aria-pressed로 알려요.
 * 저절로 움직이는 구슬을 멈추는 단추이기도 해요.
 */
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
