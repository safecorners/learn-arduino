'use client';

import { useEffect, useRef, useState } from 'react';
import { BOARD_SMALL } from '@/lessons/board-parts';

const ABOVE = 4;
const BELOW = 20;

interface SmallPartListProps {
  foldable: boolean;
  unfolded: boolean;
  onPick(kind: string): void;
}

export function SmallPartList({ foldable, unfolded, onPick }: SmallPartListProps) {
  const [open, setOpen] = useState(unfolded);
  const fold = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const justOpened = useRef(false);

  useEffect(() => {
    if (!open || !justOpened.current) return;
    justOpened.current = false;
    const body = fold.current?.closest('.inspector-body');
    if (!body || !fold.current || !list.current) return;
    const { top, bottom } = body.getBoundingClientRect();
    const hidden = list.current.getBoundingClientRect().bottom + BELOW - bottom;
    const room = fold.current.getBoundingClientRect().top - top - ABOVE;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    body.scrollBy({ top: Math.max(0, Math.min(hidden, room)), behavior: calm ? 'auto' : 'smooth' });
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
