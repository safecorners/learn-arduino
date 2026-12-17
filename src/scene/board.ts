import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import layoutJson from './uno-layout.json';
import { canvasTexture, mat } from './materials';
import { castShadows, instances } from './util';

/**
 * Arduino UNO R3 공식 보드 설계(EAGLE, CC BY-SA 4.0)의 실측 배치로 만든 보드예요.
 * 데이터는 scripts/extract-board.mjs가 vendor/arduino-uno-r3에서 뽑아요.
 * 부품 생김새는 교육용 일러스트에 맞춰 단순화했고, 상표(이름, 로고)는 넣지 않아요.
 */
export interface Board {
  group: THREE.Group;
  /** 핀 헤더 구멍 윗면의 월드 좌표 */
  pin(name: string): THREE.Vector3;
  /** 보드 위 SMD LED (L은 13번 핀, TX는 시리얼 송신) */
  led(name: BoardLed): { setLevel(level: number): void };
  /** 설계 파일의 부품 이름(X2, ZU4, IOH …)으로 부품들을 감싸는 월드 상자를 구해요. */
  bounds(names: string[]): THREE.Box3;
  /** 3D로 그린 부품 하나하나의 몸체예요. name은 설계 파일의 부품 이름이에요. */
  parts(): { name: string; object: THREE.Object3D }[];
  /** 기판 윗면의 월드 높이(y) */
  surface(): number;
}

export type BoardLed = 'ON' | 'L' | 'TX' | 'RX';

interface Pad {
  name: string;
  x: number;
  y: number;
  drill: number;
  d: number;
  shape: string;
}
interface Part {
  name: string;
  package: string;
  x: number;
  y: number;
  rot: number;
  pads: Pad[];
}
interface SilkText {
  text: string;
  x: number;
  y: number;
  size: number;
  ratio: number;
  rot: number;
}
interface Layout {
  size: [number, number];
  outline: { x1: number; y1: number; x2: number; y2: number; curve: number }[];
  holes: { x: number; y: number; d: number }[];
  pins: Record<string, [number, number]>;
  parts: Part[];
  copperPads: { x: number; y: number; w: number; h: number; rot: number; drill?: number; round?: boolean }[];
  traces: [number, number, number, number, number][];
  vias: [number, number, number][];
  silk: [number, number, number, number][];
  texts: SilkText[];
  logo: Record<'name' | 'model' | 'mark', Omit<SilkText, "text">>;
}
const layout = layoutJson as unknown as Layout;

const [W, D] = layout.size;
const T = 1.6;
const HEADER_H = 8.5;
const PITCH = 2.54;
const TOP = T;

/** EAGLE 좌표(왼쪽 아래 원점, y 위쪽) → 보드 기준 3D 좌표(중심 원점, z 앞쪽) */
const lx = (x: number) => x - W / 2;
const lz = (y: number) => D / 2 - y;

// ───────────────────────── 기판 ─────────────────────────

/** 외곽선 선분과 호(curve)를 이어 하나의 닫힌 도형으로 만들어요. */
function outlineShape(): THREE.Shape {
  const segs = [...layout.outline];
  const ordered = [segs.shift()!];
  while (segs.length) {
    const last = ordered[ordered.length - 1];
    const i = segs.findIndex((s) => Math.hypot(s.x1 - last.x2, s.y1 - last.y2) < 0.01 || Math.hypot(s.x2 - last.x2, s.y2 - last.y2) < 0.01);
    if (i < 0) break;
    const s = segs.splice(i, 1)[0];
    const forward = Math.hypot(s.x1 - last.x2, s.y1 - last.y2) < 0.01;
    ordered.push(forward ? s : { x1: s.x2, y1: s.y2, x2: s.x1, y2: s.y1, curve: -s.curve });
  }
  const shape = new THREE.Shape();
  shape.moveTo(ordered[0].x1, ordered[0].y1);
  for (const s of ordered) {
    if (!s.curve) {
      shape.lineTo(s.x2, s.y2);
      continue;
    }
    // 현(chord)과 각도로 원호의 중심을 구해요. curve > 0이면 반시계 방향이에요.
    const theta = (s.curve * Math.PI) / 180;
    const mx = (s.x1 + s.x2) / 2;
    const my = (s.y1 + s.y2) / 2;
    const cx = s.x2 - s.x1;
    const cy = s.y2 - s.y1;
    const chord = Math.hypot(cx, cy);
    const off = chord / 2 / Math.tan(theta / 2);
    const ox = mx - (cy / chord) * off;
    const oy = my + (cx / chord) * off;
    const a0 = Math.atan2(s.y1 - oy, s.x1 - ox);
    const r = Math.hypot(s.x1 - ox, s.y1 - oy);
    for (let k = 1; k <= 8; k++) {
      const a = a0 + (theta * k) / 8;
      shape.lineTo(ox + r * Math.cos(a), oy + r * Math.sin(a));
    }
  }
  for (const h of layout.holes) {
    const hole = new THREE.Path();
    hole.absarc(h.x, h.y, h.d / 2, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return shape;
}

function silkscreen(): THREE.CanvasTexture {
  const S = 24;
  return canvasTexture(W, D, S, (g, s) => {
    const X = (x: number) => x * s;
    const Y = (y: number) => (D - y) * s;

    g.fillStyle = '#16808b';
    g.fillRect(0, 0, W * s, D * s);

    // 솔더 마스크 아래 동박 배선은 살짝 밝게 보여요.
    g.lineCap = 'round';
    g.strokeStyle = '#2a97a1';
    for (const [x1, y1, x2, y2, w] of layout.traces) {
      g.lineWidth = Math.max(w, 0.2) * s;
      g.beginPath();
      g.moveTo(X(x1), Y(y1));
      g.lineTo(X(x2), Y(y2));
      g.stroke();
    }

    // 패드(납 도금), 비아
    for (const p of layout.copperPads) {
      g.save();
      g.translate(X(p.x), Y(p.y));
      g.rotate((-p.rot * Math.PI) / 180);
      g.fillStyle = '#d9dde2';
      if (p.round) {
        g.beginPath();
        g.arc(0, 0, (p.w / 2) * s, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillRect((-p.w / 2) * s, (-p.h / 2) * s, p.w * s, p.h * s);
      }
      if (p.drill) {
        g.fillStyle = '#0d2a2e';
        g.beginPath();
        g.arc(0, 0, (p.drill / 2) * s, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    for (const [x, y, drill] of layout.vias) {
      g.fillStyle = '#c9d1d6';
      g.beginPath();
      g.arc(X(x), Y(y), (drill / 2 + 0.25) * s, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0d2a2e';
      g.beginPath();
      g.arc(X(x), Y(y), (drill / 2) * s, 0, Math.PI * 2);
      g.fill();
    }
    for (const h of layout.holes) {
      g.fillStyle = '#d9dde2';
      g.beginPath();
      g.arc(X(h.x), Y(h.y), (h.d / 2 + 1) * s, 0, Math.PI * 2);
      g.fill();
    }

    // 실크스크린(부품 윤곽)
    g.strokeStyle = 'rgba(246, 250, 251, 0.92)';
    g.lineWidth = 0.2 * s;
    for (const [x1, y1, x2, y2] of layout.silk) {
      g.beginPath();
      g.moveTo(X(x1), Y(y1));
      g.lineTo(X(x2), Y(y2));
      g.stroke();
    }

    // 글자: 설계 파일의 실크스크린 글자를 같은 위치, 크기, 굵기, 방향으로 찍어요.
    for (const t of layout.texts) {
      drawSilkText(g, s, t.text.replace(/#/g, '~'), t, 'mono');
    }

    // 로고: 원래 제품명 두 줄(이름, 모델)과 상표 표시가 있던 자리에 우리 로고를 넣어요.
    const { name, model } = layout.logo;
    const nameWidth = layout.logo.mark.x + layout.logo.mark.size * 1.4 - name.x;
    drawSilkText(g, s, BOARD_LOGO.name, name, 'sans', nameWidth);
    drawSilkText(g, s, BOARD_LOGO.model, model, 'sans', nameWidth);
  });
}

/** 보드 로고. 이름은 원래 제품 이름 자리(위 줄), 모델은 그 아래 큰 글자 자리에 들어가요. */
export const BOARD_LOGO = { name: 'CodingLabs', model: 'UNO' };

/**
 * EAGLE 글자 한 줄. 기준점은 글자 상자의 왼쪽 아래이고, size는 글자 높이, ratio는 획 굵기(%)예요.
 * 180°, 270°처럼 거꾸로 놓인 글자는 EAGLE처럼 읽기 좋은 방향으로 뒤집어 같은 상자 안에 그려요.
 */
function drawSilkText(
  g: CanvasRenderingContext2D,
  s: number,
  text: string,
  t: { x: number; y: number; size: number; ratio: number; rot: number },
  face: 'mono' | 'sans',
  maxWidth?: number,
): void {
  const weight = t.ratio >= 15 ? 800 : t.ratio >= 12 ? 700 : 600;
  const family = face === 'mono' ? 'ui-monospace, Menlo, monospace' : 'system-ui, -apple-system, sans-serif';
  let px = t.size * s * 1.25; // 대문자 높이 ≈ size
  g.font = `${weight} ${px}px ${family}`;
  if (maxWidth && g.measureText(text).width > maxWidth * s) {
    px *= (maxWidth * s) / g.measureText(text).width;
    g.font = `${weight} ${px}px ${family}`;
  }
  const w = g.measureText(text).width / s; // mm
  const h = t.size;
  // 글자 상자(mm, EAGLE 좌표): 왼쪽 아래 (bx, by), 가로 bw, 세로 bh, 세로쓰기 여부
  let bx = t.x, by = t.y, vertical = false;
  switch (((t.rot % 360) + 360) % 360) {
    case 90: bx = t.x - h; vertical = true; break;
    case 180: bx = t.x - w; by = t.y - h; break;
    case 270: by = t.y - w; vertical = true; break;
  }
  g.save();
  g.fillStyle = '#f6fafb';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  if (vertical) {
    // 아래에서 위로 읽는 방향 (EAGLE 90°)
    g.translate((bx + h) * s, (D - by) * s);
    g.rotate(-Math.PI / 2);
  } else {
    g.translate(bx * s, (D - by) * s);
  }
  g.fillText(text, 0, 0);
  g.restore();
}

// ───────────────────────── 부품 모양 ─────────────────────────

function box(w: number, h: number, d: number, material: THREE.Material, r = 0.25): THREE.Mesh {
  const radius = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  return new THREE.Mesh(radius > 0.03 ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d), material);
}

/** 위에 얹는 상자: 바닥이 y=0이에요. */
function block(w: number, h: number, d: number, material: THREE.Material, r = 0.25): THREE.Mesh {
  const m = box(w, h, d, material, r);
  m.position.y = h / 2;
  return m;
}

/** 꺼진 보드 LED의 몸통 색 */
const LED_OFF = 0xf2efe6;

/** 보드 위의 작은 LED(0805): 몸통 + 양 끝 금속 단자 + 기판에 번지는 빛 */
export function chipLed(color: string): { object: THREE.Group; setLevel(level: number): void } {
  const material = new THREE.MeshStandardMaterial({ color: LED_OFF, emissive: new THREE.Color(color), emissiveIntensity: 0, roughness: 0.3 });
  const object = new THREE.Group();
  object.add(block(1.4, 0.7, 1.25, material, 0.1));
  for (const sx of [-1, 1]) {
    const t = block(0.3, 0.7, 1.25, mat.metal(), 0.05);
    t.position.x = sx * 0.85;
    object.add(t);
  }
  const glow = new THREE.PointLight(color, 0, 20, 2);
  glow.position.y = 2;
  object.add(glow);
  return {
    object,
    setLevel(level) {
      // 켜진 몸통은 자체 빛(emissive)으로만 밝혀요. 바탕색이 남아 있으면 바로 위의 조명을 가까이에서 받아 톤 매핑에서 하얗게 바래요.
      // 켜진 동안에는 거칠게 해서 조명이 흰 점으로 비치지도 않게 해요.
      material.color.set(level > 0 ? 0x000000 : LED_OFF);
      material.roughness = level > 0 ? 1 : 0.3;
      material.emissiveIntensity = level * 0.9;
      glow.intensity = level * 60;
    },
  };
}

/** 칩 부품(0603, 0805 등): 몸통 + 양 끝 금속 단자 */
function chipPart(len: number, h: number, wid: number, body: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cap = len * 0.2;
  const b = block(len - cap * 2, h, wid, body, 0.08);
  g.add(b);
  for (const sx of [-1, 1]) {
    const t = block(cap, h, wid, mat.metal(), 0.06);
    t.position.x = sx * (len / 2 - cap / 2);
    g.add(t);
  }
  return g;
}

function icBody(len: number, h: number, wid: number, legs = 0, legSide: 'x' | 'z' = 'z'): THREE.Group {
  const g = new THREE.Group();
  g.add(block(len, h, wid, mat.chip(), 0.15));
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(len, wid) * 0.08, Math.min(len, wid) * 0.08, 0.05, 16), mat.darkPlastic());
  dot.position.set(-len / 2 + Math.min(len, wid) * 0.2, h + 0.02, wid / 2 - Math.min(len, wid) * 0.2);
  g.add(dot);
  if (legs) {
    const geo = new THREE.BoxGeometry(legSide === 'z' ? 0.35 : 0.9, 0.25, legSide === 'z' ? 0.9 : 0.35);
    const pos: THREE.Vector3Tuple[] = [];
    for (let i = 0; i < legs; i++) {
      const t = (i - (legs - 1) / 2) * ((legSide === 'z' ? len : wid) / (legs + 0.5));
      for (const s of [-1, 1]) {
        pos.push(legSide === 'z' ? [t, 0.12, s * (wid / 2 + 0.35)] : [s * (len / 2 + 0.35), 0.12, t]);
      }
    }
    g.add(instances(geo, mat.metal(), pos));
  }
  return g;
}

function electrolytic(): THREE.Group {
  const g = new THREE.Group();
  const base = block(6.6, 1.2, 6.6, mat.blackPlastic(), 0.4);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 4.6, 40), mat.steel());
  can.position.y = 1.2 + 2.3;
  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(3.12, 3.12, 4.6, 40, 1, true, -0.5, 1.0),
    mat.flat('#20242b'),
  );
  stripe.position.y = can.position.y;
  const vent = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshStandardMaterial({
      map: canvasTexture(6, 6, 24, (c, s) => {
        c.strokeStyle = '#7e8590';
        c.lineWidth = 0.3 * s;
        c.beginPath();
        c.moveTo(1.4 * s, 3 * s);
        c.lineTo(4.6 * s, 3 * s);
        c.moveTo(3 * s, 1.4 * s);
        c.lineTo(3 * s, 4.6 * s);
        c.stroke();
      }),
      transparent: true,
      metalness: 0.6,
      roughness: 0.4,
    }),
  );
  vent.rotation.x = -Math.PI / 2;
  vent.position.y = 5.81;
  g.add(base, can, stripe, vent);
  return g;
}

function hc49(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(11.4, 0.6, 4.7, mat.blackPlastic(), 0.2));
  const can = block(10.8, 3.4, 4.2, mat.metal(), 1.6);
  can.position.y += 0.6;
  g.add(can);
  return g;
}

function tactSwitch(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(6.2, 2.6, 6.2, mat.steel(), 0.3));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 1.3, 28), mat.flat('#d8463a'));
  cap.position.y = 2.6 + 0.65;
  g.add(cap);
  return g;
}

function melf(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 3.5, 20), mat.flat('#7a3d21'));
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.8;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.5, 20), mat.chip());
  band.rotation.z = Math.PI / 2;
  band.position.set(-1.1, 0.8, 0);
  g.add(body, band);
  return g;
}

function sot223(): THREE.Group {
  const g = new THREE.Group();
  const body = block(6.5, 1.65, 3.5, mat.chip(), 0.15);
  const tab = block(3.0, 0.3, 1.6, mat.metal(), 0.05);
  tab.position.z = -2.55;
  const legs = instances(new THREE.BoxGeometry(0.7, 0.25, 1.4), mat.metal(), [-2.3, 0, 2.3].map((x) => [x, 0.12, 2.4] as THREE.Vector3Tuple));
  g.add(body, tab, legs);
  return g;
}

/** 패키지 이름 → 부품 모양 (패키지 좌표계: x가 길이 방향) */
const BODIES: Record<string, () => THREE.Object3D> = {
  'C0603-ROUND': () => chipPart(1.6, 0.8, 0.8, mat.flat('#b08b5a')),
  'CT/CN0603': () => chipPart(1.6, 0.8, 0.8, mat.flat('#b08b5a')),
  'R0603-ROUND': () => chipPart(1.6, 0.5, 0.8, mat.chip()),
  '0805': () => chipPart(2.0, 0.9, 1.25, mat.flat('#3c4048')),
  CAY16: () => chipPart(3.2, 0.5, 1.6, mat.chip()),
  L1812: () => chipPart(4.5, 1.2, 3.2, mat.flat('#4a4f57')),
  SMB: () => {
    const g = icBody(4.6, 2.2, 3.6);
    const band = block(0.7, 2.21, 3.61, mat.flat('#c9ced6'), 0.05);
    band.position.x = -1.6;
    g.add(band);
    return g;
  },
  'SOT-23': () => icBody(2.9, 1.1, 1.6, 3, 'z'),
  'SOT23-DBV': () => icBody(2.9, 1.1, 1.6, 3, 'z'),
  MSOP08: () => icBody(3, 0.95, 3, 4, 'z'),
  MLF32: () => icBody(5, 0.9, 5),
  SOT223: sot223,
  RESONATOR: () => block(3.4, 1.3, 1.4, mat.flat('#8ea6b4'), 0.3),
  QS: hc49,
  PANASONIC_D: electrolytic,
  TS42: tactSwitch,
  MINIMELF: melf,
};

/** 모양을 createBoard()에서 따로 만드는 패키지: 핀 헤더, 칩 소켓, USB 포트, 전원 잭, LED. 여기에 적으면 거기에 만드는 곳도 있어야 해요. */
const BUILT_IN_PLACE = new Set(['1X06', '1X08', '1X10', '2X03', 'DIL28-3', 'PN61729', 'POWERSUPPLY_DC-21MM', 'CHIP-LED0805']);

/** 이 패키지의 부품을 3D로 그리는지. 모양이 없는 패키지(2X02: 비어 있는 점퍼 자리)는 그리지 않아요. */
export function isDrawn(pkg: string): boolean {
  return Object.hasOwn(BODIES, pkg) || BUILT_IN_PLACE.has(pkg);
}

/** 3D로 그리는 부품의 이름들 (설계 파일의 이름). 화면 없이도 알 수 있어요. */
export function drawnParts(): string[] {
  return layout.parts.filter((part) => isDrawn(part.package)).map((part) => part.name);
}

// ───────────────────────── 핀 헤더, 칩, 커넥터 ─────────────────────────

const toV = (x: number, y: number, h = 0): THREE.Vector3Tuple => [lx(x), TOP + h, lz(y)];

function femaleHeader(part: Part): THREE.Group {
  const g = new THREE.Group();
  const xs = part.pads.map((p) => lx(p.x));
  const zs = part.pads.map((p) => lz(p.y));
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const body = box(x1 - x0 + PITCH, HEADER_H, z1 - z0 + PITCH, mat.blackPlastic(), 0.25);
  body.position.set((x0 + x1) / 2, TOP + HEADER_H / 2, (z0 + z1) / 2);
  const sockets = instances(new THREE.BoxGeometry(1.05, 0.2, 1.05), mat.hole(), part.pads.map((p) => toV(p.x, p.y, HEADER_H + 0.01)));
  g.add(body, sockets);
  return g;
}

function maleHeader(part: Part): THREE.Group {
  const g = new THREE.Group();
  const xs = part.pads.map((p) => lx(p.x));
  const zs = part.pads.map((p) => lz(p.y));
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const base = box(x1 - x0 + PITCH, 2.5, z1 - z0 + PITCH, mat.blackPlastic(), 0.2);
  base.position.set((x0 + x1) / 2, TOP + 1.25, (z0 + z1) / 2);
  const pins = instances(new THREE.BoxGeometry(0.64, 8.5, 0.64), mat.gold(), part.pads.map((p) => toV(p.x, p.y, 4.6)));
  g.add(base, pins);
  return g;
}

function dip(part: Part): THREE.Group {
  const g = new THREE.Group();
  const p1 = part.pads.find((p) => p.name === '1')!;
  const half = part.pads.length / 2;
  const pEnd = part.pads.find((p) => p.name === String(half))!;
  const cx = part.pads.reduce((s, p) => s + lx(p.x), 0) / part.pads.length;
  const cz = part.pads.reduce((s, p) => s + lz(p.y), 0) / part.pads.length;
  const angle = Math.atan2(-(lz(pEnd.y) - lz(p1.y)), lx(pEnd.x) - lx(p1.x));
  const len = Math.hypot(lx(pEnd.x) - lx(p1.x), lz(pEnd.y) - lz(p1.y)) + 2.6;

  const chip = new THREE.Group();
  chip.position.set(cx, TOP, cz);
  chip.rotation.y = angle;
  const socket = block(len + 1.4, 1.6, 10, mat.darkPlastic(), 0.3);
  const body = block(len, 3.2, 7.2, mat.chip(), 0.45);
  body.position.y += 1.8;
  const notch = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 24, 1, false, 0, Math.PI), mat.blackPlastic());
  notch.rotation.y = Math.PI / 2;
  notch.position.set(-len / 2, 1.8 + 3.2 - 0.1, 0);
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(len * 0.7, 3.6),
    new THREE.MeshStandardMaterial({
      map: canvasTexture(len * 0.7, 3.6, 24, (c, s) => {
        c.fillStyle = '#1e2024';
        c.fillRect(0, 0, len * 0.7 * s, 3.6 * s);
        c.fillStyle = '#8f949c';
        c.font = `600 ${1.05 * s}px ui-monospace, Menlo, monospace`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('ATMEGA328P-PU', len * 0.35 * s, 1.2 * s);
        c.fillText('MCU · 32KB FLASH', len * 0.35 * s, 2.5 * s);
      }),
      roughness: 0.8,
    }),
  );
  top.rotation.x = -Math.PI / 2;
  // 칩이 거꾸로 놓여도 각인은 앞에서 읽히게 돌려요.
  if (Math.cos(angle) < 0) top.rotation.z = Math.PI;
  top.position.y = 1.8 + 3.2 + 0.01;
  chip.add(socket, body, notch, top);
  g.add(chip);

  // 다리: 각 패드 위에서 몸통으로 꺾여 들어가요.
  const legs: THREE.Vector3Tuple[] = part.pads.map((p) => toV(p.x, p.y, 2.6));
  const legMesh = instances(new THREE.BoxGeometry(0.55, 2.4, 0.55), mat.metal(), legs, angle);
  g.add(legMesh);
  return g;
}

function usbB(): THREE.Group {
  const g = new THREE.Group();
  const shell = block(16.3, 10.9, 12, mat.metal(), 0.6);
  const mouth = box(1.2, 7.8, 8.6, mat.hole(), 0.4);
  mouth.position.set(-7.65, 5.6, 0);
  const tongue = box(1.6, 2.8, 5.6, mat.white(), 0.3);
  tongue.position.set(-7.4, 5.2, 0);
  g.add(shell, mouth, tongue);
  return g;
}

function barrelJack(): THREE.Group {
  const g = new THREE.Group();
  g.add(block(14.4, 11, 9, mat.blackPlastic(), 0.6));
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 1.2, 32), mat.blackPlastic());
  ring.rotation.z = Math.PI / 2;
  ring.position.set(-7.4, 6.5, 0);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.2, 32), mat.hole());
  hole.rotation.z = Math.PI / 2;
  hole.position.set(-8.05, 6.5, 0);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.6, 16), mat.metal());
  pin.rotation.z = Math.PI / 2;
  pin.position.set(-7.5, 6.5, 0);
  g.add(ring, hole, pin);
  return g;
}

// ───────────────────────── 조립 ─────────────────────────

export function createBoard(): Board {
  const group = new THREE.Group();

  const shape = outlineShape();
  const pcb = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 24 }), mat.pcbEdge());
  pcb.rotation.x = -Math.PI / 2;
  pcb.position.set(-W / 2, 0, D / 2);
  const tex = silkscreen();
  tex.repeat.set(1 / W, 1 / D);
  const top = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.05 }));
  top.rotation.x = -Math.PI / 2;
  top.position.set(-W / 2, T + 0.01, D / 2);
  group.add(pcb, top);

  const bodies = new Map<string, THREE.Object3D>();
  const track = (part: Part, obj: THREE.Object3D) => (bodies.set(part.name, obj), obj);

  const ledControls = {} as Record<BoardLed, { setLevel(level: number): void }>;
  // 색은 설계 파일의 값을 따라요: ON은 초록(GREEN), 나머지 셋은 노랑(YELLOW).
  const LED_COLORS: Record<BoardLed, string> = { ON: '#39e06b', L: '#ffcc33', TX: '#ffcc33', RX: '#ffcc33' };

  for (const part of layout.parts) {
    if (!isDrawn(part.package)) continue; // 모양이 없는 패키지 (비어 있는 점퍼 자리)
    switch (part.package) {
      case '1X06':
      case '1X08':
      case '1X10':
        group.add(track(part, femaleHeader(part)));
        continue;
      case '2X03':
        group.add(track(part, maleHeader(part)));
        continue;
      case 'DIL28-3':
        group.add(track(part, dip(part)));
        continue;
    }

    let body: THREE.Object3D;
    let at: [number, number] = [part.x, part.y];
    let rot = part.rot;
    if (part.package === 'PN61729') {
      // USB-B: 보드 왼쪽 밖으로 6mm쯤 튀어나와요.
      body = usbB();
      at = [1.85, part.y];
      rot = 0;
    } else if (part.package === 'POWERSUPPLY_DC-21MM') {
      body = barrelJack();
      at = [5.4, part.y];
      rot = 0;
    } else if (part.package === 'CHIP-LED0805') {
      const name = part.name as BoardLed;
      const led = chipLed(LED_COLORS[name] ?? '#ffcc33');
      body = led.object;
      ledControls[name] = led;
    } else {
      body = BODIES[part.package]();
    }
    body.position.set(lx(at[0]), TOP, lz(at[1]));
    body.rotation.y = (rot * Math.PI) / 180;
    group.add(track(part, body));
  }
  ledControls.ON?.setLevel(1);
  for (const name of ['ON', 'L', 'TX', 'RX'] as BoardLed[]) ledControls[name] ??= { setLevel() {} };

  castShadows(group);
  top.castShadow = false;

  return {
    group,
    pin(name) {
      const p = layout.pins[name];
      if (!p) throw new Error(`알 수 없는 핀: ${name}`);
      return group.localToWorld(new THREE.Vector3(lx(p[0]), T + HEADER_H, lz(p[1])));
    },
    led: (name) => ledControls[name],
    surface() {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, TOP, 0)).y;
    },
    bounds(names) {
      const box = new THREE.Box3();
      group.updateWorldMatrix(true, true);
      for (const n of names) {
        const obj = bodies.get(n);
        if (obj) box.union(new THREE.Box3().setFromObject(obj));
      }
      return box;
    },
    parts: () => [...bodies].map(([name, object]) => ({ name, object })),
  };
}
