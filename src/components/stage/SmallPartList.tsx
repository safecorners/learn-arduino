'use client';

import { useEffect, useRef, useState } from 'react';
import { BOARD_SMALL } from '@/lessons/board-parts';

const GAP_ABOVE_BUTTON_PX = 4;
const GAP_BELOW_LIST_PX = 20;

interface SmallPartListProps {
  foldable: boolean;
  initiallyOpen: boolean;
  onPick(kind: string): void;
}

export function SmallPartList({ foldable, initiallyOpen, onPick }: SmallPartListProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const fold = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const justOpened = useRef(false);

  useEffect(() => {
    if (!open || !justOpened.current) return;
    justOpened.current = false;
    const body = fold.current?.closest('.inspector-body');
    if (!body || !fold.current || !list.current) return;
    const { top, bottom } = body.getBoundingClientRect();
    const hiddenBelow = list.current.getBoundingClientRect().bottom + GAP_BELOW_LIST_PX - bottom;
    const roomAbove = fold.current.getBoundingClientRect().top - top - GAP_ABOVE_BUTTON_PX;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    body.scrollBy({ top: Math.max(0, Math.min(hiddenBelow, roomAbove)), behavior: calm ? 'auto' : 'smooth' });
  }, [open]);

  return (
    <>
      {foldable ? (
        <button
          type="button"
          className="small-parts-fold"
          id="small-parts-fold"
          aria-expanded={open}
          aria-controls="small-parts-list"
          ref={fold}
          onClick={() => {
            justOpened.current = !open;
            setOpen(!open);
          }}
        >
          보드의 작은 부품 <span className="count">{BOARD_SMALL.length}종류</span>
        </button>
      ) : null}
      <ul className="small-parts" id="small-parts-list" aria-label="보드의 작은 부품" hidden={foldable && !open} ref={list}>
        {BOARD_SMALL.map(({ kind, name, onBoard }) => (
          <li key={kind}>
            <button type="button" data-kind={kind} aria-label={`${name} ${onBoard.length}개`} onClick={() => onPick(kind)}>
              {name} <span className="count">×{onBoard.length}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
