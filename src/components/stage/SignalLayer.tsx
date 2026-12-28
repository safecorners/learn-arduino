'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import * as THREE from 'three';
import type { SignalTag, WireSignal } from '@/circuit/signals';
import { placeTags, shiftAside, tagSpots, type Point, type Rect } from '@/lib/callouts';
import { WIRE_RADIUS } from '@/scene/parts';
import type { Stage } from '@/scene/stage';

const ALONG = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88];
const SIDES = 3;
const BESIDE = 5;
const STEP = 0.02;
const TRACE = 24;
const WIRE_CLEAR = 3;
const SETTLE_MS = 140;
const RECHECK_MS = 250;
const HOP_PX = 60;
const MARGIN = 6;
const BLOCKERS = [
  '.callouts .callout.is-placed:not(.is-occluded)',
  '.callouts .hotspot:not(.is-occluded)',
  '#inspector',
  '.stage-toolbar',
  '.pin-readout li',
  '.panel-toggle',
  '.wire-intro',
].join(', ');

const KINDS: Record<SignalTag, string> = { '5 V': 'power', GND: 'ground', HIGH: 'high', LOW: 'low' };

interface SignalLayerProps {
  stage: Stage;
  host: HTMLElement;
  wires: readonly THREE.Object3D[];
  paths: readonly THREE.Curve<THREE.Vector3>[];
  colors: readonly string[];
  signals(): readonly WireSignal[];
}

export function SignalLayer({ stage, host, wires, paths, colors, signals }: SignalLayerProps) {
  const tags = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const along = paths.map((path) =>
      ALONG.map((t) => ({
        at: path.getPointAt(t),
        before: path.getPointAt(Math.max(0, t - STEP)),
        after: path.getPointAt(Math.min(1, t + STEP)),
      })),
    );
    const traces = paths.map((path) => Array.from({ length: TRACE + 1 }, (_, k) => path.getPointAt(k / TRACE)));
    const seen: Point[][] = along.map((spots) => spots.flatMap(() => Array.from({ length: SIDES }, () => ({ x: 0, y: 0 }))));
    const chosen: (number | null)[] = paths.map(() => null);
    const texts: string[] = paths.map(() => '');
    const sizes = paths.map(() => ({ width: 0, height: 0 }));
    const shownBefore = paths.map(() => false);
    const drawn: (Point | null)[] = paths.map(() => null);
    const ducked = paths.map(() => false);
    let cardsPlaced = host.dataset.cardsPlaced;
    let movedAt = performance.now();
    let checkedAt = -Infinity;
    let stale = true;
    const right = new THREE.Vector3();
    const probe = new THREE.Vector3();

    const wireGap = () => {
      right.setFromMatrixColumn(stage.camera.matrixWorld, 0).normalize();
      const a = stage.toScreen(probe.set(0, 0, 0));
      const b = stage.toScreen(probe.copy(right));
      return WIRE_RADIUS * Math.hypot(b.x - a.x, b.y - a.y) + WIRE_CLEAR;
    };

    const project = () => traces.map((trace, i) => (wires[i]?.visible ? trace.map((point) => stage.toScreen(point)) : null));
    const others = (lines: (Point[] | null)[], i: number) => lines.filter((line, j): line is Point[] => j !== i && line !== null);

    const blocked = (): Rect[] => {
      const root = host.parentElement;
      if (!root) return [];
      const origin = host.getBoundingClientRect();
      return [...root.querySelectorAll(BLOCKERS)].flatMap((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return [];
        const rest = el instanceof HTMLElement ? el.dataset : undefined;
        if (rest?.restX && rest.restY) return [{ x: Number(rest.restX), y: Number(rest.restY), width: r.width, height: r.height }];
        return [{ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }];
      });
    };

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
      if (!shown.length) {
        chosen.fill(null);
        return;
      }
      const { width, height } = stage.size;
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
      chosen.fill(null);
      shown.forEach((i, k) => (chosen[i] = picks[k]));
    };

    return stage.onFrame(() => {
      const now = performance.now();
      const current = signals();
      let moved = false;
      along.forEach((spots, i) => {
        const text = (wires[i]?.visible && current[i]?.tag) || '';
        if (text !== texts[i]) {
          const el = tags.current[i];
          if (el) {
            el.textContent = text;
            if (text) el.dataset.tag = KINDS[text as SignalTag];
            if (text && !sizes[i].width) sizes[i] = { width: el.offsetWidth, height: el.offsetHeight };
          }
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
      if (host.dataset.cardsPlaced !== cardsPlaced) {
        cardsPlaced = host.dataset.cardsPlaced;
        stale = true;
      }
      ducked.fill(false);
      if (stale) {
        stale = false;
        arrange(now);
      } else if (moved && chosen.some((pick) => pick !== null)) {
        const lines = project();
        const gap = wireGap();
        const taken: Rect[] = [];
        chosen.forEach((pick, i) => {
          if (pick === null || !texts[i]) return;
          const next = shiftAside({ ...sizes[i], spots: seen[i], current: pick, near: others(lines, i) }, SIDES, taken, gap);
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
        const hop = placed && shownBefore[i] && !moved && last !== null && Math.hypot(x - last.x, y - last.y) > HOP_PX;
        el.classList.toggle('is-hopping', hop);
        el.classList.toggle('is-placed', placed && !hop);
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
