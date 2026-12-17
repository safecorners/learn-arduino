'use client';

import { useEffect, useRef, useState } from 'react';
import { BOARD_SMALL } from '@/lessons/board-parts';

/** 목록을 보이게 옮길 때 단추 위와 목록 아래에 남기는 틈 (px). 카드의 아래쪽 16px은 흐려져요. */
const ABOVE = 4;
const BELOW = 20;

interface SmallPartListProps {
  /** 접어 둘지. "UNO 보드" 카드에는 다른 것도 있어서 단추 아래에 접어 둬요. 목록만 있는 카드에서는 늘 펼쳐져 있어요. */
  foldable: boolean;
  /** 처음부터 펼쳐 둘지 (설명 카드를 닫고 이 목록으로 돌아왔을 때) */
  unfolded: boolean;
  onPick(kind: string): void;
}

/**
 * 보드의 작은 부품 목록: 종류마다 항목 하나예요. 고르면 그 종류의 설명 카드가 떠요.
 * 3D 화면에서 가려지거나 너무 작아서 누르기 어려운 부품에도 키보드와 손가락으로 닿게 해요.
 */
export function SmallPartList({ foldable, unfolded, onPick }: SmallPartListProps) {
  const [open, setOpen] = useState(unfolded);
  const fold = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  /** 방금 단추를 눌러 펼쳤는지 */
  const justOpened = useRef(false);

  // 펼친 목록이 카드의 아래쪽에 묻히지 않게, 단추가 카드의 위쪽에 닿을 때까지만 카드 안을 옮겨요.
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
            {/* 읽기 도구가 "곱하기 11"로 읽지 않게 개수를 글로 알려요. */}
            <button type="button" data-kind={kind} aria-label={`${name} ${onBoard.length}개`} onClick={() => onPick(kind)}>
              {name} <span className="count">×{onBoard.length}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
