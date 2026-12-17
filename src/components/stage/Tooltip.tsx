'use client';

import { useEffect, useRef } from 'react';
import type { PartInfo, WireInfo } from '@/lessons/types';
import { placeTip, tipOf } from '@/lib/tips';
import type { Stage } from '@/scene/stage';

interface TooltipProps {
  stage: Stage;
  /** 3D 화면 위에 얹은 층. 말풍선은 이 안에서만 움직여요. */
  host: HTMLElement;
  parts: readonly PartInfo[];
  /** 지금 보기의 점퍼선 */
  wires: readonly WireInfo[];
  /** 카드를 열어 둔 것의 id. 같은 글이 카드에 있어서 거기에는 말풍선을 띄우지 않아요. */
  inspected: string | null;
}

/**
 * 3D 부품이나 점퍼선에 마우스를 올리면 뜨는 말풍선: 이름과 한 줄 설명.
 * 마우스를 따라다녀서 그릴 때마다 자리가 바뀌어요. 그래서 React 상태를 거치지 않고 DOM을 바로 고쳐요.
 * 시점이 움직여서 마우스 아래의 부품이 바뀌어도 Pointer가 다시 찾아서 알려 줘요.
 * 마우스로만 보이고 읽기 도구에는 알리지 않아요(aria-hidden). 같은 글이 누르면 뜨는 카드(조작 카드, 설명 카드)에 있어요.
 */
export function Tooltip({ stage, host, parts, wires, inspected }: TooltipProps) {
  const root = useRef<HTMLDivElement>(null);
  const nameEl = useRef<HTMLElement>(null);
  const aboutEl = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    const name = nameEl.current;
    const about = aboutEl.current;
    if (!el || !name || !about) return;
    /** 지금 적혀 있는 글. 사라지는 동안에도 그대로 둬서 빈 상자가 보이지 않아요. */
    let written = '';
    let size = { width: 0, height: 0 };
    const hide = () => el.classList.remove('is-on');

    stage.pointer.onHover = (id, point) => {
      const tip = id ? tipOf(id, parts, wires) : null;
      if (!tip || (tip.part ?? id) === inspected) {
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
      const box = host.getBoundingClientRect();
      const at = placeTip({ x: point.x - box.left, y: point.y - box.top }, size, box);
      el.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
      // 켜져 있는 동안에는 글과 자리만 바뀌어요. 투명도는 그대로라서 다시 서서히 나타나지 않아요.
      el.classList.add('is-on');
    };

    return () => {
      stage.pointer.onHover = null;
      hide();
    };
  }, [stage, host, parts, wires, inspected]);

  return (
    <div className="part-tip" ref={root} aria-hidden="true">
      <b ref={nameEl} />
      <span ref={aboutEl} />
    </div>
  );
}
