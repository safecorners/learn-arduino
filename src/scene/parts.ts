import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { COLS, PITCH, ROWS, colX, isRail, railGap } from './grid';
import { canvasTexture, mat } from './materials';
import { FX_LAYER } from './outlinePass';
import { finish } from './util';

// ───────────────────────── 브레드보드 ─────────────────────────

const BB_W = 82;
const BB_H = 9;
const BB_D = 55;
const GROOVE = 2.6; // 가운데 홈 너비

export interface Breadboard {
  group: THREE.Group;
  /** col: 1~30, row: a~j 또는 top-/top+/bot+/bot- (전원 레일). 구멍 윗면의 월드 좌표 */
  hole(col: number, row: string): THREE.Vector3;
}

function breadboardTop(): THREE.CanvasTexture {
  return canvasTexture(BB_W, BB_D, 16, (g, s) => {
    const X = (x: number) => (x + BB_W / 2) * s;
    const Z = (z: number) => (z + BB_D / 2) * s;
    g.clearRect(0, 0, BB_W * s, BB_D * s);

    const rail = (z: number, color: string) => {
      g.strokeStyle = color;
      g.lineWidth = 0.45 * s;
      g.beginPath();
      g.moveTo(X(colX(1) - 1.5), Z(z));
      g.lineTo(X(colX(COLS) + 1.5), Z(z));
      g.stroke();
    };
    rail(-23.6, '#3b78d8');
    rail(-17.05, '#de4b3c');
    rail(17.05, '#de4b3c');
    rail(23.6, '#3b78d8');

    // 구멍: 사각형 + 안쪽 그림자로 깊이감
    const size = 1.05 * s;
    for (const [name, z] of Object.entries(ROWS)) {
      for (let col = 1; col <= COLS; col++) {
        if (isRail(name) && railGap(col)) continue;
        const x = X(colX(col)) - size / 2;
        const y = Z(z) - size / 2;
        g.fillStyle = '#c9c3b6';
        g.fillRect(x - 0.12 * s, y - 0.12 * s, size + 0.24 * s, size + 0.24 * s);
        g.fillStyle = '#26241f';
        g.fillRect(x, y, size, size);
        g.fillStyle = '#4a463e';
        g.fillRect(x, y + size * 0.62, size, size * 0.38);
      }
    }

    g.fillStyle = '#a39d90';
    g.font = `600 ${1.25 * s}px ui-monospace, Menlo, monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let col = 1; col <= COLS; col += 1) {
      if (col !== 1 && col % 5 !== 0) continue;
      g.fillText(String(col), X(colX(col)), Z(-16.0));
      g.fillText(String(col), X(colX(col)), Z(16.0));
    }
    for (const r of 'abcdefghij') {
      g.fillText(r, X(colX(1) - 3), Z(ROWS[r]));
      g.fillText(r, X(colX(COLS) + 3), Z(ROWS[r]));
    }
    g.font = `800 ${1.6 * s}px system-ui, sans-serif`;
    g.fillStyle = '#de4b3c';
    g.fillText('+', X(colX(COLS) + 3.2), Z(-19.05));
    g.fillText('+', X(colX(COLS) + 3.2), Z(19.05));
    g.fillStyle = '#3b78d8';
    g.fillText('−', X(colX(COLS) + 3.2), Z(-21.6));
    g.fillText('−', X(colX(COLS) + 3.2), Z(21.6));
  });
}

export function createBreadboard(): Breadboard {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(BB_W, BB_H - 1.6, BB_D, 3, 1.2), mat.ivory());
  base.position.y = (BB_H - 1.6) / 2;
  const halfD = (BB_D - GROOVE) / 2;
  for (const sign of [-1, 1]) {
    const slab = new THREE.Mesh(new RoundedBoxGeometry(BB_W, 2.2, halfD, 2, 0.5), mat.ivory());
    slab.position.set(0, BB_H - 1.1, sign * (GROOVE / 2 + halfD / 2));
    group.add(slab);
  }
  const grooveFloor = new THREE.Mesh(new THREE.BoxGeometry(BB_W - 1, 0.2, GROOVE), mat.ivoryShade());
  grooveFloor.position.y = BB_H - 1.9;
  grooveFloor.userData.noOutline = true;
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(BB_W, BB_D),
    new THREE.MeshStandardMaterial({ map: breadboardTop(), transparent: true, roughness: 0.75 }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = BB_H + 0.01;
  top.userData.noOutline = true;
  group.add(base, grooveFloor, top);
  finish(group);
  return {
    group,
    hole(col, row) {
      const z = ROWS[row];
      if (z === undefined) throw new Error(`알 수 없는 줄: ${row}`);
      return group.localToWorld(new THREE.Vector3(colX(col), BB_H, z));
    },
  };
}

// ───────────────────────── 점퍼선 ─────────────────────────

const HOUSING_H = 13;

/**
 * 구멍에 세워 꽂은 점퍼선 끝: 검은 커넥터와 전선 색 마개를 g에 넣어요.
 * 전선이 시작하는 점(마개 위)을 돌려줘요. hole은 구멍 윗면 좌표예요.
 */
export function wirePlug(g: THREE.Group, hole: THREE.Vector3, color: string, dir: THREE.Vector3 = UP): THREE.Vector3 {
  // 커넥터는 dir 쪽으로 서 있어요. 기본은 위(구멍에 세워 꽂음), 옆을 주면 누운 핀에 옆으로 꽂아요.
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  const along = (d: number) => hole.clone().addScaledVector(dir.clone().normalize(), d);
  const housing = new THREE.Mesh(new RoundedBoxGeometry(2.5, HOUSING_H, 2.5, 2, 0.35), mat.blackPlastic());
  housing.position.copy(along(HOUSING_H / 2 + 0.2));
  housing.quaternion.copy(turn);
  const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 2.4, 16), mat.wire(color));
  boot.position.copy(along(HOUSING_H + 1.2));
  boot.quaternion.copy(turn);
  g.add(housing, boot);
  return along(HOUSING_H + 2);
}

const UP = new THREE.Vector3(0, 1, 0);

/** 점들을 부드럽게 잇는 전선. 곡선도 함께 돌려줘요 (신호 애니메이션에 써요). */
export function wireTube(
  points: THREE.Vector3[],
  color: string,
  radius = 0.8,
): { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const segments = Math.max(24, Math.round(curve.getLength() * 1.2));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 12, false), mat.wire(color));
  return { mesh, curve };
}

/** 점퍼선이 가장 높이 지나는 점. 배선 카드의 점을 여기에 찍어요. from/to는 구멍 윗면 좌표예요. */
export function wireApex(from: THREE.Vector3, to: THREE.Vector3, lift = 18): THREE.Vector3 {
  const mid = from.clone().lerp(to, 0.5);
  mid.y = Math.max(from.y, to.y) + HOUSING_H + 2 + lift;
  return mid;
}

/**
 * 양 끝에 검은 커넥터가 달린 점퍼선. from/to는 구멍 윗면 좌표예요.
 * toDir: to 쪽 커넥터가 서는 방향. 없으면 위예요 (누운 핀에 옆으로 꽂을 때 줘요).
 */
export function createWire(from: THREE.Vector3, to: THREE.Vector3, color: string, lift = 18, toDir: THREE.Vector3 = UP): THREE.Group {
  const g = new THREE.Group();
  const a = wirePlug(g, from, color);
  const b = wirePlug(g, to, color, toDir);
  const mid = wireApex(from, to, lift);
  const up = new THREE.Vector3(0, 5, 0);
  const out = toDir.clone().normalize().multiplyScalar(5);
  const tube = wireTube([a, a.clone().add(up), mid, b.clone().add(out), b], color);
  g.add(tube.mesh);
  // 배선 카드의 점을 선 위의 다른 자리로 옮길 때 써요 (나란히 가는 선의 점이 한곳에 몰리지 않게).
  g.userData.curve = tube.curve;
  finish(g);
  return g;
}

// ───────────────────────── LED ─────────────────────────

export interface Led {
  group: THREE.Group;
  setLevel(level: number): void;
  setColor(color: string): void;
}

let glowTexture: THREE.CanvasTexture | null = null;
function getGlowTexture(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(c);
  return glowTexture;
}

/** 5mm LED. 다리 두 개가 x축으로 2.54mm 떨어져 있고, 왼쪽(-x)이 +극이에요. */
/** 켜진 LED 렌즈의 빛 세기 */
const GLOW_GAIN = 0.6;

export function createLed(color: string): Led {
  const group = new THREE.Group();
  const lift = 1.6; // 브레드보드 위로 뜬 높이

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(2.95, 0),
    new THREE.Vector2(2.95, 1),
    new THREE.Vector2(2.5, 1.05),
    new THREE.Vector2(2.5, 6.1),
  ];
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    profile.push(new THREE.Vector2(2.5 * Math.cos(a), 6.1 + 2.5 * Math.sin(a)));
  }
  const lens = new THREE.MeshPhysicalMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0.82,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), lens);
  body.position.y = lift;

  // 렌즈 안쪽의 금속 받침(앤빌)과 기둥
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.5), mat.steel());
  anvil.position.set(0.55, lift + 3.4, 0);
  anvil.userData.noOutline = true;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.4, 0.5), mat.steel());
  post.position.set(-0.8, lift + 2.4, 0);
  post.userData.noOutline = true;

  const legGeo = new THREE.CylinderGeometry(0.25, 0.25, lift + 0.6, 8);
  for (const x of [-PITCH / 2, PITCH / 2]) {
    const leg = new THREE.Mesh(legGeo, mat.metal());
    leg.position.set(x, (lift + 0.6) / 2 - 0.6, 0);
    leg.userData.noOutline = true;
    group.add(leg);
  }
  group.add(body, anvil, post);
  finish(group);

  // 판 위로 번지는 빛. 멀리까지 닿으면 옆의 꺼진 LED 렌즈를 비춰 켜진 것처럼 보여요.
  const light = new THREE.PointLight(color, 0, 26, 2);
  light.position.y = lift + 6;
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: getGlowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }),
  );
  // 빛 번짐은 렌즈 아래쪽에 두어 판 위로 퍼지게 해요. 렌즈 한가운데에 겹치면 렌즈 색이 하얗게 바래요.
  glow.position.y = lift + 1;
  glow.layers.set(FX_LAYER); // 빛 번짐에는 윤곽선을 그리지 않아요.
  group.add(light, glow);

  // 꺼진 LED는 렌즈 색을 회색 쪽으로 흐리고 어둡게 해요. 켜진 LED보다 진해 보이면 켜짐과 꺼짐이 헷갈려요.
  const base = new THREE.Color(color);
  const OFF_GREY = new THREE.Color('#77736c');
  // 켜진 렌즈는 바탕색을 낮추고 빛(emissive)으로 밝혀요. 합이 1을 넘으면 톤 매핑에서 하얗게 바래요.
  const shade = (l: number) => lens.color.copy(base).lerp(OFF_GREY, 0.5 * (1 - l)).multiplyScalar(0.55 - 0.2 * l);
  shade(0);

  return {
    group,
    setLevel(level) {
      const l = THREE.MathUtils.clamp(level, 0, 1);
      shade(l);
      // 너무 세면 톤 매핑에서 색이 하얗게 바래요. 색이 남을 만큼만 빛나게 해요.
      lens.emissiveIntensity = l * GLOW_GAIN;
      lens.opacity = 0.82 + l * 0.15;
      light.intensity = l * 1400;
      glow.material.opacity = l * 0.6;
      // 번짐이 이웃 LED(신호등 모듈에서 약 11mm 옆)까지 닿으면 그 LED도 켜진 것처럼 물들어요.
      glow.scale.setScalar(8 + l * 15);
    },
    setColor(c) {
      base.set(c);
      shade(lens.emissiveIntensity / GLOW_GAIN);
      lens.emissive.set(c);
      light.color.set(c);
      glow.material.color.set(c);
    },
  };
}

// ───────────────────────── 저항 ─────────────────────────

const BAND_COLORS = ['#1b1b1b', '#7a4a21', '#d33a2c', '#ef8a1f', '#f2d22e', '#3a9a46', '#2f6fd6', '#8150c7', '#8d8d8d', '#f4f4f4'];

/** 양 끝이 볼록한 저항 몸통의 반지름 (y: -3.2 ~ 3.2) */
function resistorRadius(y: number): number {
  const t = Math.abs(y);
  if (t > 3.2) return 0;
  if (t > 2.9) return 1.3 * Math.sqrt(1 - ((t - 2.9) / 0.32) ** 2);
  if (t > 1.9) return 1.3;
  if (t > 1.5) return 1.3 - (0.22 * (1.9 - t)) / 0.4;
  return 1.08;
}

/** span: 두 다리 사이 거리(mm). 중심이 그룹 원점이고 x축으로 놓여요. */
export function createResistor(ohms: number, span = PITCH * 4): THREE.Group {
  const group = new THREE.Group();
  const y = 3.8;
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 64; i++) {
    const py = -3.2 + (6.4 * i) / 64;
    profile.push(new THREE.Vector2(resistorRadius(py), py));
  }
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), bodyMat);
  body.rotation.z = Math.PI / 2;
  body.position.y = y;
  group.add(body);

  const exp = Math.floor(Math.log10(ohms)) - 1;
  const digits = String(Math.round(ohms / 10 ** exp)).padStart(2, '0');
  const bands: [number, string][] = [
    [-2.35, BAND_COLORS[Number(digits[0])]],
    [-1.2, BAND_COLORS[Number(digits[1])]],
    [-0.3, BAND_COLORS[exp] ?? '#000'],
    [2.3, '#c9a227'],
  ];
  for (const [at, color] of bands) {
    const r = resistorRadius(at) + 0.025;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 0.55, 32, 1, true),
      new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: color === '#c9a227' ? 0.7 : 0 }),
    );
    band.rotation.z = Math.PI / 2;
    band.position.set(-at, y, 0);
    band.userData.noOutline = true;
    group.add(band);
  }

  // 다리: 수평으로 나와 둥글게 꺾여 구멍으로 들어가요.
  for (const sign of [-1, 1]) {
    const end = span / 2;
    const path = new THREE.CurvePath<THREE.Vector3>();
    path.add(new THREE.LineCurve3(new THREE.Vector3(sign * 3.1, y, 0), new THREE.Vector3(sign * (end - 1), y, 0)));
    path.add(
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(sign * (end - 1), y, 0),
        new THREE.Vector3(sign * end, y, 0),
        new THREE.Vector3(sign * end, y - 1, 0),
      ),
    );
    path.add(new THREE.LineCurve3(new THREE.Vector3(sign * end, y - 1, 0), new THREE.Vector3(sign * end, -0.5, 0)));
    const lead = new THREE.Mesh(new THREE.TubeGeometry(path, 32, 0.28, 8, false), mat.metal());
    lead.userData.noOutline = true;
    group.add(lead);
  }
  finish(group);
  return group;
}

// ───────────────────────── 가변저항(노브) ─────────────────────────

export interface Pot {
  group: THREE.Group;
  /** 0~1023 */
  setValue(value: number): void;
}

function knurledKnob(teeth = 24, outer = 4.9, inner = 4.5, height = 5): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = teeth * 2;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 2 ? inner : outer;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.3, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** 다리 3개가 x축으로 2.54mm 간격(왼쪽, 가운데=와이퍼, 오른쪽)이에요. */
export function createPot(): Pot {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(9.8, 5.5, 10, 2, 0.7), mat.trimmerBlue());
  base.position.y = 1.2 + 2.75;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 1.2, 32), mat.trimmerBlue());
  collar.position.y = 7.5;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.4, 20), mat.metal());
  shaft.position.y = 9;

  const knob = new THREE.Group();
  const cap = new THREE.Mesh(knurledKnob(), new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.5 }));
  const face = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.3, 40), new THREE.MeshStandardMaterial({ color: 0x33373e, roughness: 0.35 }));
  face.position.y = 5.3;
  face.userData.noOutline = true;
  const mark = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.35, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35 }),
  );
  mark.position.set(0, 5.5, -2.2);
  knob.add(cap, face, mark);
  knob.position.y = 10;

  const legGeo = new THREE.BoxGeometry(0.8, 1.8, 0.4);
  for (const x of [-PITCH, 0, PITCH]) {
    const l = new THREE.Mesh(legGeo, mat.metal());
    l.position.set(x, 0.3, 0);
    l.userData.noOutline = true;
    group.add(l);
  }
  group.add(base, collar, shaft, knob);
  finish(group);

  const SWEEP = THREE.MathUtils.degToRad(270);
  return {
    group,
    setValue(value) {
      knob.rotation.y = -(value / 1023 - 0.5) * SWEEP;
    },
  };
}
