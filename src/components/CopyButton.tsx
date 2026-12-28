'use client';

import { useState } from 'react';

export function CopyButton({ getText }: { getText(): string }) {
  const [label, setLabel] = useState('복사');

  async function copy() {
    try {
      await navigator.clipboard.writeText(getText());
      setLabel('복사됨');
    } catch {
      setLabel('복사 실패');
    }
    setTimeout(() => setLabel('복사'), 1200);
  }

  return (
    <button type="button" className="ghost" id="copy-code" onClick={copy}>
      {label}
    </button>
  );
}
