'use client';

interface SoundToggleProps {
  on: boolean;
  onChange(on: boolean): void;
}

/** 소리(능동부저)를 켜고 끄는 단추. 소리를 내는 장치가 있는 수업에서만 보여요. */
export function SoundToggle({ on, onChange }: SoundToggleProps) {
  const label = on ? '소리 끄기' : '소리 켜기';
  return (
    <button
      type="button"
      className="sound-toggle"
      id="sound-toggle"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={() => onChange(!on)}
    >
      {on ? '소리 켜짐' : '소리 꺼짐'}
    </button>
  );
}
