'use client';

import { useState } from 'react';

/** 누르면 getText()의 글자를 클립보드에 복사하고, 잠깐 결과를 보여 줘요. */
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
