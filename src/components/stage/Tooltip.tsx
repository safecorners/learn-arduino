'use client';

import { useEffect, useRef } from 'react';
import type { PartInfo, WireInfo } from '@/lessons/types';
import { placeTip, tipOf } from '@/lib/tips';
import type { Stage } from '@/scene/stage';

interface TooltipProps {
  stage: Stage;
  overlayHost: HTMLElement;
  parts: readonly PartInfo[];
  wires: readonly WireInfo[];
  inspectedId: string | null;
}

export function Tooltip({ stage, overlayHost, parts, wires, inspectedId }: TooltipProps) {
  const root = useRef<HTMLDivElement>(null);
  const nameEl = useRef<HTMLElement>(null);
  const aboutEl = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    const name = nameEl.current;
    const about = aboutEl.current;
    if (!el || !name || !about) return;
    let written = '';
    let size = { width: 0, height: 0 };
    const hide = () => el.classList.remove('is-on');

    stage.pointer.onHover = (id, point) => {
      const tip = id ? tipOf(id, parts, wires) : null;
      if (!tip || (tip.part ?? id) === inspectedId) {
        hide();
        return;
      }
      const text = `${tip.name}\n${tip.about}`;
      if (text !== written) {
        name.textContent = tip.name;
        about.textContent = tip.about;
        size = { width: el.offsetWidth, height: el.offsetHeight };
        written = text;
      }
      const box = overlayHost.getBoundingClientRect();
      const at = placeTip({ x: point.x - box.left, y: point.y - box.top }, size, box);
      el.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
      el.classList.add('is-on');
    };

    return () => {
      stage.pointer.onHover = null;
      hide();
    };
  }, [stage, overlayHost, parts, wires, inspectedId]);

  return (
    <div className="part-tip" ref={root} aria-hidden="true">
      <b ref={nameEl} />
      <span ref={aboutEl} />
    </div>
  );
}
