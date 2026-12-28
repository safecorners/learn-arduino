'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import * as THREE from 'three';
import type { SignalTag, WireSignal } from '@/circuit/signals';
import { placeTags, shiftAside, tagSpots, type Point, type Rect } from '@/lib/callouts';
import { WIRE_RADIUS } from '@/scene/parts';
import type { Stage } from '@/scene/stage';

const PREFERRED_WIRE_RATIOS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88];
const SPOTS_PER_SAMPLE = 3;
const SIDE_TAG_GAP_PX = 5;
const HEADING_STEP_RATIO = 0.02;
const TRACE_SEGMENTS = 24;
const WIRE_EDGE_CLEARANCE_PX = 3;
const SETTLE_MS = 140;
const RECHECK_MS = 250;
const MAX_GLIDE_PX = 60;
const EDGE_MARGIN_PX = 6;
const BLOCKER_SELECTOR = [
  '.callouts .callout.is-placed:not(.is-occluded)',
  '.callouts .hotspot:not(.is-occluded)',
  '#inspector',
  '.stage-toolbar',
  '.pin-readout li',
  '.panel-toggle',
  '.wire-intro',
].join(', ');

const TAG_STYLES: Record<SignalTag, string> = { '5 V': 'power', GND: 'ground', HIGH: 'high', LOW: 'low' };

interface SignalLayerProps {
  stage: Stage;
  overlayHost: HTMLElement;
  wires: readonly THREE.Object3D[];
  paths: readonly THREE.Curve<THREE.Vector3>[];
  colors: readonly string[];
  signals(): readonly WireSignal[];
}

export function SignalLayer({ stage, overlayHost, wires, paths, colors, signals }: SignalLayerProps) {
  const tags = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const samples = paths.map((path) =>
      PREFERRED_WIRE_RATIOS.map((t) => ({
        at: path.getPointAt(t),
        before: path.getPointAt(Math.max(0, t - HEADING_STEP_RATIO)),
        after: path.getPointAt(Math.min(1, t + HEADING_STEP_RATIO)),
      })),
    );
    const worldTraces = paths.map((path) => Array.from({ length: TRACE_SEGMENTS + 1 }, (_, k) => path.getPointAt(k / TRACE_SEGMENTS)));
    const spots: Point[][] = samples.map((wireSamples) => wireSamples.flatMap(() => Array.from({ length: SPOTS_PER_SAMPLE }, () => ({ x: 0, y: 0 }))));
    const chosenSpots: (number | null)[] = paths.map(() => null);
    const texts: string[] = paths.map(() => '');
    const sizes = paths.map(() => ({ width: 0, height: 0 }));
    const shownLastFrame = paths.map(() => false);
    const topLeftLastFrame: (Point | null)[] = paths.map(() => null);
    const hiddenThisFrame = paths.map(() => false);
    let lastCardsPlaced = overlayHost.dataset.cardsPlaced;
    let movedAt = performance.now();
    let checkedAt = -Infinity;
    let placementStale = true;
    const oneMmRight = new THREE.Vector3();
    const probe = new THREE.Vector3();

    const wireGap = () => {
      oneMmRight.setFromMatrixColumn(stage.camera.matrixWorld, 0).normalize();
      const start = stage.toScreen(probe.set(0, 0, 0));
      const oneMmAway = stage.toScreen(probe.copy(oneMmRight));
      return WIRE_RADIUS * Math.hypot(oneMmAway.x - start.x, oneMmAway.y - start.y) + WIRE_EDGE_CLEARANCE_PX;
    };

    const traceWiresOnScreen = () => worldTraces.map((trace, i) => (wires[i]?.visible ? trace.map((point) => stage.toScreen(point)) : null));
    const otherWires = (lines: (Point[] | null)[], i: number) => lines.filter((line, j): line is Point[] => j !== i && line !== null);

    const blocked = (): Rect[] => {
      const root = overlayHost.parentElement;
      if (!root) return [];
      const origin = overlayHost.getBoundingClientRect();
      return [...root.querySelectorAll(BLOCKER_SELECTOR)].flatMap((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return [];
        const rest = el instanceof HTMLElement ? el.dataset : undefined;
        if (rest?.restX && rest.restY) return [{ x: Number(rest.restX), y: Number(rest.restY), width: r.width, height: r.height }];
        return [{ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }];
      });
    };

    const tetherLine = (): Point[] | null => {
      const line = overlayHost.parentElement?.querySelector<SVGLineElement>('.leaders line.tether');
      const svg = line?.ownerSVGElement;
      if (!line || !svg || line.style.display === 'none') return null;
      const origin = overlayHost.getBoundingClientRect();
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
        chosenSpots.fill(null);
        return;
      }
      const { width, height } = stage.size;
      const lines = traceWiresOnScreen();
      const tether = tetherLine();
      const picks = placeTags(
        shown.map((i) => ({
          ...sizes[i],
          spots: spots[i],
          current: chosenSpots[i],
          otherWires: otherWires(lines, i),
          avoid: tether ? [tether] : [],
        })),
        { width, height, margin: EDGE_MARGIN_PX, blocked: blocked(), wireGap: wireGap() },
      );
      chosenSpots.fill(null);
      shown.forEach((i, k) => (chosenSpots[i] = picks[k]));
    };

    return stage.onFrame(() => {
      const now = performance.now();
      const current = signals();
      let moved = false;
      samples.forEach((wireSamples, i) => {
        const text = (wires[i]?.visible && current[i]?.tag) || '';
        if (text !== texts[i]) {
          const el = tags.current[i];
          if (el) {
            el.textContent = text;
            if (text) el.dataset.tag = TAG_STYLES[text as SignalTag];
            if (text && !sizes[i].width) sizes[i] = { width: el.offsetWidth, height: el.offsetHeight };
          }
          if (!text !== !texts[i]) placementStale = true;
          texts[i] = text;
        }
        wireSamples.forEach((sample, k) => {
          const p = stage.toScreen(sample.at);
          const last = spots[i][k * SPOTS_PER_SAMPLE];
          if (Math.abs(last.x - p.x) > 0.5 || Math.abs(last.y - p.y) > 0.5) moved = true;
          const three = tagSpots(p, stage.toScreen(sample.before), stage.toScreen(sample.after), sizes[i], SIDE_TAG_GAP_PX);
          three.forEach((point, s) => (spots[i][k * SPOTS_PER_SAMPLE + s] = point));
        });
      });
      if (moved) movedAt = now;
      else if (now - movedAt > SETTLE_MS && now - checkedAt > RECHECK_MS) placementStale = true;
      if (overlayHost.dataset.cardsPlaced !== lastCardsPlaced) {
        lastCardsPlaced = overlayHost.dataset.cardsPlaced;
        placementStale = true;
      }
      hiddenThisFrame.fill(false);
      if (placementStale) {
        placementStale = false;
        arrange(now);
      } else if (moved && chosenSpots.some((pick) => pick !== null)) {
        const lines = traceWiresOnScreen();
        const gap = wireGap();
        const taken: Rect[] = [];
        chosenSpots.forEach((pick, i) => {
          if (pick === null || !texts[i]) return;
          const next = shiftAside({ ...sizes[i], spots: spots[i], current: pick, otherWires: otherWires(lines, i) }, SPOTS_PER_SAMPLE, taken, gap);
          if (next === null) {
            hiddenThisFrame[i] = true;
            return;
          }
          chosenSpots[i] = next;
          const at = spots[i][next];
          taken.push({ x: at.x - sizes[i].width / 2, y: at.y - sizes[i].height / 2, ...sizes[i] });
        });
      }
      tags.current.forEach((el, i) => {
        if (!el) return;
        const pick = chosenSpots[i];
        const placed = Boolean(texts[i]) && pick !== null && !hiddenThisFrame[i];
        const at = placed ? spots[i][pick] : null;
        const x = at ? at.x - sizes[i].width / 2 : 0;
        const y = at ? at.y - sizes[i].height / 2 : 0;
        const last = topLeftLastFrame[i];
        const hop = placed && shownLastFrame[i] && !moved && last !== null && Math.hypot(x - last.x, y - last.y) > MAX_GLIDE_PX;
        el.classList.toggle('is-hopping', hop);
        el.classList.toggle('is-placed', placed && !hop);
        el.classList.toggle('is-gliding', placed && !hop && shownLastFrame[i] && !moved);
        shownLastFrame[i] = placed && !hop;
        topLeftLastFrame[i] = placed ? { x, y } : null;
        if (!placed) return;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
    });
  }, [stage, overlayHost, wires, paths, signals]);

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
