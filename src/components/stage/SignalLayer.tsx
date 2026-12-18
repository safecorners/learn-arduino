'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import * as THREE from 'three';
import type { SignalTag, WireSignal } from '@/circuit/signals';
import { placeTags, shiftAside, tagSpots, type Point, type Rect } from '@/lib/callouts';
import { WIRE_RADIUS } from '@/scene/parts';
import type { Stage } from '@/scene/stage';

/**
 * 꼬리표를 놓아 볼 선 위의 자리: 곡선의 비율(보드 핀 쪽이 0, 부품 쪽이 1). 앞의 것이 먼저예요.
 * 곡선은 커넥터의 위 끝에서 시작해서, 양 끝(0.12, 0.88)까지 써도 커넥터를 덮지 않아요.
 */
const ALONG = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88];
/**
 * 한 자리마다 놓아 볼 곳의 수: 선 위, 선의 한쪽 옆, 다른 쪽 옆(lib/callouts.ts의 tagSpots). 두 선이 나란히 가까이 가면
 * 선 위에 얹힌 꼬리표는 다른 선까지 덮어서, 다른 선이 없는 쪽 옆에 붙여 놓아요.
 */
const SIDES = 3;
/** 옆에 붙여 놓을 때 선의 가운데 줄과 꼬리표 사이 (px). 처음 시점에서 본 선의 굵기 절반(약 3.6px)쯤이라, 확대하면 꼬리표가 제 선에 조금 걸쳐요(제 선이라 괜찮아요). */
const BESIDE = 5;
/** 선이 화면에서 어느 쪽으로 가는지 볼 때, 앞뒤로 떨어뜨린 곡선 위의 거리(비율) */
const STEP = 0.02;
/** 다른 점퍼선을 화면에서 따라 그을 때 나누는 수. 꼬리표가 다른 선에 얹히지 않았는지 볼 때 써요. */
const TRACE = 24;
/** 꼬리표와 다른 점퍼선의 가장자리 사이 (px). 선의 테두리(약 1.5px)와 조금의 여유예요. */
const WIRE_CLEAR = 3;
/** 시점이 이만큼(ms) 가만히 있으면 자리를 다시 골라요. */
const SETTLE_MS = 140;
/** 가만히 있는 동안에도 이만큼(ms)마다 다시 봐요. 카드가 미끄러져 오거나 조작 카드가 열려도 비켜요. */
const RECHECK_MS = 250;
/** 시점이 멈춘 뒤 이보다(px) 멀리 옮길 때는 미끄러지지 않고, 그 자리에서 다시 나타나요(가는 길에 다른 선을 지나지 않게). */
const HOP_PX = 60;
/** 화면 가장자리와 꼬리표 사이 (px) */
const MARGIN = 6;
/** 꼬리표가 덮지 않을 것: 카드와 점(부품, 배선), 조작 · 설명 카드, 도구 막대, 핀 표시, 패널 손잡이, 배선 안내 */
const BLOCKERS = [
  '.callouts .callout.is-placed:not(.is-occluded)',
  '.callouts .hotspot:not(.is-occluded)',
  '#inspector',
  '.stage-toolbar',
  '.pin-readout li',
  '.panel-toggle',
  '.wire-intro',
].join(', ');

/** 꼬리표의 모양을 고르는 이름 (globals.css의 .signal-tag[data-tag]) */
const KINDS: Record<SignalTag, string> = { '5 V': 'power', GND: 'ground', HIGH: 'high', LOW: 'low' };

interface SignalLayerProps {
  stage: Stage;
  /** 3D 화면 위에 얹은 층 */
  host: HTMLElement;
  /** 점퍼선의 3D 물체. 빼 둔 선은 숨겨져 있어요. */
  wires: readonly THREE.Object3D[];
  /** 점퍼선이 지나는 곡선: wires와 같은 차례예요. */
  paths: readonly THREE.Curve<THREE.Vector3>[];
  /** 전선의 색: wires와 같은 차례예요. */
  colors: readonly string[];
  /** 점퍼선마다 지금의 신호. 화면을 그릴 때마다 읽어요. */
  signals(): readonly WireSignal[];
}

/**
 * 점퍼선 위의 신호 꼬리표(5 V, GND, HIGH, LOW)예요. 보드가 일하는 동안 꽂혀 있는 선마다 하나씩 붙어요.
 * 화면을 그릴 때마다 자리와 글을 DOM에 바로 써요(React는 꼬리표가 있는 것만 그려요). 시점을 돌리면 선을 따라오고,
 * 카드나 도구 막대에 겹치면 선을 따라 비켜나고, 비킬 자리가 없으면 그 꼬리표만 감춰요.
 * 같은 내용이 핀 표시와 조작 카드의 글에 있어서 읽기 도구에는 알리지 않고, 누를 수도 없어요(아래의 선이 눌려요).
 */
export function SignalLayer({ stage, host, wires, paths, colors, signals }: SignalLayerProps) {
  const tags = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    /** 선마다 놓아 볼 자리와 그 앞뒤의 점 (세계 좌표). 곡선은 바뀌지 않아서 한 번만 구해요. */
    const along = paths.map((path) =>
      ALONG.map((t) => ({
        at: path.getPointAt(t),
        before: path.getPointAt(Math.max(0, t - STEP)),
        after: path.getPointAt(Math.min(1, t + STEP)),
      })),
    );
    /** 선마다 화면에서 따라 그을 점 (세계 좌표) */
    const traces = paths.map((path) => Array.from({ length: TRACE + 1 }, (_, k) => path.getPointAt(k / TRACE)));
    /** 꼬리표의 가운데를 놓아 볼 곳: 자리마다 셋(선 위, 한쪽 옆, 다른 쪽 옆)이에요(화면 좌표). */
    const seen: Point[][] = along.map((spots) => spots.flatMap(() => Array.from({ length: SIDES }, () => ({ x: 0, y: 0 }))));
    /** 고른 곳(seen의 차례). 놓을 곳이 없거나 꼬리표가 없으면 null이에요. */
    const chosen: (number | null)[] = paths.map(() => null);
    /** 지금 적힌 글. 비어 있으면 꼬리표가 없어요. */
    const texts: string[] = paths.map(() => '');
    const sizes = paths.map(() => ({ width: 0, height: 0 }));
    /** 지난 그림에서 꼬리표가 놓여 있었는지. 처음 놓이는 꼬리표는 미끄러지지 않고 바로 그 자리에 나타나요. */
    const shownBefore = paths.map(() => false);
    /** 지난 그림에서 꼬리표의 왼쪽 위 (px) */
    const drawn: (Point | null)[] = paths.map(() => null);
    /** 이번 그림에서만 감출 꼬리표: 시점이 움직이는 동안 다른 선을 비킬 곳이 없을 때 */
    const ducked = paths.map(() => false);
    /** 카드 층(CalloutLayer)이 카드의 자리를 잡은 횟수. 바뀌면 꼬리표도 자리를 다시 골라요. */
    let cardsPlaced = host.dataset.cardsPlaced;
    let movedAt = performance.now();
    let checkedAt = -Infinity;
    let stale = true;
    const right = new THREE.Vector3();
    const probe = new THREE.Vector3();

    /** 꼬리표가 다른 점퍼선의 가운데 줄에서 떨어질 거리(px): 화면에서 본 선의 굵기 절반과 여유. 확대하면 커져요. */
    const wireGap = () => {
      // 카메라가 정사영이라 1mm는 화면 어디서나 같은 길이로 보여요. 카메라의 가로 방향으로 1mm를 재요.
      right.setFromMatrixColumn(stage.camera.matrixWorld, 0).normalize();
      const a = stage.toScreen(probe.set(0, 0, 0));
      const b = stage.toScreen(probe.copy(right));
      return WIRE_RADIUS * Math.hypot(b.x - a.x, b.y - a.y) + WIRE_CLEAR;
    };

    /** 보이는 점퍼선을 화면에서 따라 그은 꺾은선. 빼 둔 선은 null이에요. */
    const project = () => traces.map((trace, i) => (wires[i]?.visible ? trace.map((point) => stage.toScreen(point)) : null));
    /** i번 선의 꼬리표가 되도록 덮지 않을 다른 점퍼선들 */
    const others = (lines: (Point[] | null)[], i: number) => lines.filter((line, j): line is Point[] => j !== i && line !== null);

    const blocked = (): Rect[] => {
      const root = host.parentElement;
      if (!root) return [];
      const origin = host.getBoundingClientRect();
      return [...root.querySelectorAll(BLOCKERS)].flatMap((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return [];
        // 미끄러져 가는 카드는 닿을 자리(카드 층이 적어 둔 것)를 봐요. 지금 자리를 보면 카드가 닿은 뒤에야 비켜요.
        const rest = el instanceof HTMLElement ? el.dataset : undefined;
        if (rest?.restX && rest.restY) return [{ x: Number(rest.restX), y: Number(rest.restY), width: r.width, height: r.height }];
        return [{ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }];
      });
    };

    /** 열린 카드에서 고른 선으로 이어진 점선. 그 끝은 카드가 가리키는 자리라서 꼬리표가 덮지 않아요. */
    const leader = (): Point[] | null => {
      const line = host.parentElement?.querySelector<SVGLineElement>('.leaders line.tether');
      const svg = line?.ownerSVGElement;
      if (!line || !svg || line.style.display === 'none') return null;
      const origin = host.getBoundingClientRect();
      const box = svg.getBoundingClientRect();
      const at = (x: string, y: string) => ({
        x: box.left - origin.left + Number(line.getAttribute(x)),
        y: box.top - origin.top + Number(line.getAttribute(y)),
      });
      return [at('x1', 'y1'), at('x2', 'y2')];
    };

    const arrange = (now: number) => {
      checkedAt = now;
      const shown = texts.flatMap((text, i) => (text ? [i] : []));
      // 꼬리표가 하나도 없으면(보드가 쉴 때) DOM을 재지 않아요.
      if (!shown.length) {
        chosen.fill(null);
        return;
      }
      const { width, height } = stage.size;
      // 꼬리표가 다른 선 위에 얹히면 어느 선의 것인지 헷갈려요. 보이는 다른 점퍼선과 카드의 점선을 피해요.
      const lines = project();
      const tether = leader();
      const picks = placeTags(
        shown.map((i) => ({
          ...sizes[i],
          spots: seen[i],
          current: chosen[i],
          near: others(lines, i),
          avoid: tether ? [tether] : [],
        })),
        { width, height, margin: MARGIN, blocked: blocked(), wireGap: wireGap() },
      );
      // 지금 자리(current)를 넘긴 뒤에 지워요. 먼저 지우면 꼬리표가 지금 자리를 잊고 멈출 때마다 첫 자리로 뛰어요.
      chosen.fill(null);
      shown.forEach((i, k) => (chosen[i] = picks[k]));
    };

    return stage.onFrame(() => {
      const now = performance.now();
      const current = signals();
      let moved = false;
      along.forEach((spots, i) => {
        // 빼 둔 선(숨긴 선)에는 꼬리표가 없어요. 글을 먼저 적고 재야 옆에 놓을 곳을 꼬리표의 크기만큼 비킬 수 있어요.
        const text = (wires[i]?.visible && current[i]?.tag) || '';
        if (text !== texts[i]) {
          const el = tags.current[i];
          if (el) {
            el.textContent = text;
            if (text) el.dataset.tag = KINDS[text as SignalTag];
            // 꼬리표는 모두 같은 크기예요(글자 수가 달라도). 처음 보일 때 한 번만 재요.
            if (text && !sizes[i].width) sizes[i] = { width: el.offsetWidth, height: el.offsetHeight };
          }
          // 꼬리표가 새로 붙거나 떨어지면 바로 자리를 다시 골라요. 글만 바뀌면(HIGH ↔ LOW) 자리는 그대로예요.
          if (!text !== !texts[i]) stale = true;
          texts[i] = text;
        }
        spots.forEach((spot, k) => {
          const p = stage.toScreen(spot.at);
          const last = seen[i][k * SIDES];
          if (Math.abs(last.x - p.x) > 0.5 || Math.abs(last.y - p.y) > 0.5) moved = true;
          const three = tagSpots(p, stage.toScreen(spot.before), stage.toScreen(spot.after), sizes[i], BESIDE);
          three.forEach((point, s) => (seen[i][k * SIDES + s] = point));
        });
      });
      if (moved) movedAt = now;
      else if (now - movedAt > SETTLE_MS && now - checkedAt > RECHECK_MS) stale = true;
      // 카드 층이 카드의 자리를 새로 잡았으면(시점이 멈추고 나서) 카드가 닿을 자리를 보고 바로 비켜요.
      if (host.dataset.cardsPlaced !== cardsPlaced) {
        cardsPlaced = host.dataset.cardsPlaced;
        stale = true;
      }
      ducked.fill(false);
      if (stale) {
        stale = false;
        arrange(now);
      } else if (moved && chosen.some((pick) => pick !== null)) {
        // 시점이 움직이는 동안에는 자리를 다시 고르지 않지만(꼬리표가 선을 따라가게), 선의 어느 쪽에 앉을지는 매번 봐요.
        // 돌리다 보면 다른 선이 옆으로 넘어와서, 그대로 두면 꼬리표가 다른 선 위에 얹혀요.
        const lines = project();
        const gap = wireGap();
        const taken: Rect[] = [];
        chosen.forEach((pick, i) => {
          if (pick === null || !texts[i]) return;
          const next = shiftAside({ ...sizes[i], spots: seen[i], current: pick, near: others(lines, i) }, SIDES, taken, gap);
          // 비킬 곳이 없으면(두 선이 화면에서 엇갈리는 곳) 그동안 감춰요. 자리는 기억해 두고, 다시 괜찮아지면 돌아와요.
          if (next === null) {
            ducked[i] = true;
            return;
          }
          chosen[i] = next;
          const at = seen[i][next];
          taken.push({ x: at.x - sizes[i].width / 2, y: at.y - sizes[i].height / 2, ...sizes[i] });
        });
      }
      tags.current.forEach((el, i) => {
        if (!el) return;
        const pick = chosen[i];
        const placed = Boolean(texts[i]) && pick !== null && !ducked[i];
        const at = placed ? seen[i][pick] : null;
        const x = at ? at.x - sizes[i].width / 2 : 0;
        const y = at ? at.y - sizes[i].height / 2 : 0;
        const last = drawn[i];
        // 시점이 멈춘 뒤 멀리 옮길 때는 미끄러지지 않고, 이번 그림에서 감췄다가 다음 그림에서 새 자리에 나타나요.
        const hop = placed && shownBefore[i] && !moved && last !== null && Math.hypot(x - last.x, y - last.y) > HOP_PX;
        el.classList.toggle('is-hopping', hop);
        el.classList.toggle('is-placed', placed && !hop);
        // 시점이 멈춘 뒤 자리를 다시 골라 조금 옮길 때는 짧게 미끄러져 가요(한 번에 뛰면 다른 꼬리표로 바뀐 것처럼 보여서).
        // 시점이 움직이는 동안에는 선을 바로 따라가야 해서 미끄러지지 않아요.
        el.classList.toggle('is-gliding', placed && !hop && shownBefore[i] && !moved);
        shownBefore[i] = placed && !hop;
        drawn[i] = placed ? { x, y } : null;
        if (!placed) return;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
    });
  }, [stage, host, wires, paths, signals]);

  return (
    <div className="signal-tags" aria-hidden="true">
      {paths.map((_, i) => (
        <span
          key={i}
          className="signal-tag"
          style={{ '--wire': colors[i] } as CSSProperties}
          ref={(el) => {
            tags.current[i] = el;
          }}
        />
      ))}
    </div>
  );
}
