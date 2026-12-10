import * as THREE from 'three';
import { FONT } from './callout';
import { mat } from './materials';
import { finish } from './util';

// ───────────────────────── 상태 전이도 (상태머신 설명) ─────────────────────────

/** 문의 상태 */
export type DoorStateName = 'CLOSED' | 'OPEN';
/** 전이 화살표: 열기(CLOSED → OPEN), 닫기(OPEN → CLOSED), 시간 연장(OPEN → OPEN) */
export type Transition = 'open' | 'close' | 'extend';

/** 판의 크기(월드 단위). 그림은 이 크기의 캔버스에 그려요. */
const W = 132;
const H = 72;
/** 판 단위 하나의 월드 크기 */
const SIZE = 1.3;
/** 캔버스 해상도: 1 단위에 몇 픽셀 */
const PX = 12;
/** 판의 두께와 바닥에서 띄운 높이 */
const THICK = 1.4;
const LIFT = 5;
/** 기본 카메라 방향(stage.ts의 HOME_DIRECTION)에서 본 고도와 방위. 판이 화면을 똑바로 보게 기울여요. */
const ELEVATION = Math.atan2(0.95, Math.hypot(0.62, 1));
const AZIMUTH = Math.atan2(0.62, 1);

const INK = '#3a2f22';
const SOFT = '#6b5f4f';
const IDLE_ARROW = '#7d7163';
const FIRED = '#d9822b';
const FIRED_TEXT = '#b3611a';
const NOW_FILL = '#1f7f77';
const DISC_FILL = '#fbf6ea';
const PAPER = '#fbf6ea';

/** 상태 전이도가 보여 주는 값 */
export interface DiagramState {
  /** 시간 연장 규칙: OPEN에서 새 눌림이 오면 OPEN으로 돌아오는 자기 전이를 더해요. */
  extend: boolean;
  /** 지금 상태 (칠하는 원) */
  state: DoorStateName;
  /** 밝힐 화살표. 없으면 null이에요. */
  fired: Transition | null;
  /** 다음 상태 (주황 고리를 두르는 원). 없으면 두르지 않아요. */
  next?: DoorStateName | null;
  /** 문이 열려 있는 시간(ms): 닫는 화살표의 조건 "3초 경과"에 써요. */
  duration: number;
  /** 판 아래쪽에 적는 한 줄. tail은 뒤에 다른 색으로 이어 적어요. */
  note: { text: string; color?: string; tail?: { text: string; color: string } };
}

export interface StateDiagram {
  /** 판과 받침 */
  group: THREE.Group;
  /** 고른 표시(바닥 테두리)를 두르는 몸통: 판 아래의 받침. 판까지 다가가는 자리는 userData.reach예요. */
  body: THREE.Mesh;
  /** 카드가 덮지 않을 자리 (보이지 않는 상자). group과 같은 자리에 놓아요. */
  room: THREE.Mesh;
  show(state: DiagramState): void;
  dispose(): void;
}

/** 초 단위 글: 3000 → "3초", 2500 → "2.5초" */
const seconds = (ms: number) => `${Number((ms / 1000).toFixed(1))}초`;

/** 상태 원의 가운데(판 단위, 왼쪽 위가 0)와 반지름 */
const CLOSED_AT = { x: 35, y: 37 };
const OPEN_AT = { x: 83, y: 37 };
const R = 12;
const START_AT = { x: 9, y: 36 };

/**
 * 화면을 향해 비스듬히 세운 판에 그린 상태 전이도예요.
 * 왼쪽의 검은 점(시작)에서 CLOSED로, CLOSED와 OPEN 사이를 위·아래 화살표로 잇고,
 * 시간 연장 규칙에서는 OPEN의 오른쪽에 자기 전이를 더해요.
 * 지금 상태의 원을 칠하고, 지나간 화살표는 주황으로 밝혀요. 다음 상태에는 주황 고리를 둘러요.
 * 판은 기본 카메라 방향을 똑바로 보게 기울여서, 그림이 찌그러지지 않고 종이에 그린 것처럼 보여요.
 */
export function createStateDiagram(): StateDiagram {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = W * PX;
  canvas.height = H * PX;
  const g = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  // 판: 앞면에만 그림, 나머지는 나무 테두리 색
  const edge = mat.flat('#cdb68c');
  const board = new THREE.Mesh(new THREE.BoxGeometry(W, H, THICK), [
    edge,
    edge,
    edge,
    edge,
    // 그림은 조명에 흐려지지 않게 빛을 받지 않는 재질로 칠해요. 종이에 인쇄한 색 그대로 보여요.
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
    mat.flat('#b89f74'),
  ]);
  // 판의 아래 가장자리 가운데를 축으로 뒤로 눕혀요. 그림의 단위보다 조금 크게 세워 글자가 읽히게 해요.
  const tilt = new THREE.Group();
  tilt.scale.setScalar(SIZE);
  board.position.set(0, H / 2, 0);
  tilt.add(board);
  tilt.rotation.x = -(Math.PI / 2 - ELEVATION);
  tilt.position.y = LIFT;
  // 받침: 판 아래의 낮은 받침대와 뒤의 버팀대
  const base = new THREE.Mesh(new THREE.BoxGeometry(W * SIZE * 0.7, LIFT, 8), mat.flat('#8a7354'));
  base.position.set(0, LIFT / 2, 0);
  const stand = new THREE.Group();
  stand.add(tilt, base);
  stand.rotation.y = AZIMUTH;
  group.add(stand);
  finish(group);

  // 설명 카드의 점: 판의 왼쪽 위 귀퉁이(제목 왼쪽). 그림을 가로지르는 점선이 생기지 않아요.
  group.updateMatrixWorld(true);
  base.userData.anchor = board.localToWorld(new THREE.Vector3(-W / 2 + 2, H / 2 - 2, THICK / 2));
  // 조작 카드를 열 때 다가가는 자리: 기울인 판 전체 (보이지 않는 상자). 고른 표시는 받침에만 둘러요.
  // 기울인 판을 감싸는 상자는 화면에서 판보다 훨씬 크게 잡혀요. 판의 가운데에 판보다 작은 상자를 두어,
  // 화면에 비치는 크기가 판과 비슷해지게 해요.
  const whole = new THREE.Box3().setFromObject(stand);
  const reach = new THREE.Mesh(new THREE.BoxGeometry(W * SIZE, H * SIZE * 0.8, 2));
  whole.getCenter(reach.position);
  reach.rotation.y = AZIMUTH;
  reach.visible = false;
  group.add(reach);
  base.userData.reach = reach;
  // 고른 표시(바닥의 테두리)는 판 앞을 가로질러 그림을 가려서 두르지 않아요.
  base.userData.noFrame = true;

  // 판 위의 빈 자리: 실행하는 동안 화면 오른쪽 위에 뜨는 핀 표시가 판의 윗줄을 덮지 않게, 장면을 맞출 때 판 위를 조금 비워요.
  const headroom = new THREE.Mesh(new THREE.BoxGeometry(W * SIZE * 0.6, 2, 2));
  headroom.position.copy(board.localToWorld(new THREE.Vector3(W * 0.2, H / 2 + 14, 0)));
  headroom.visible = false;
  headroom.userData.fit = true;
  group.add(headroom);

  // 카드가 덮지 않을 자리: 기울인 판이 차지하는 상자
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const room = new THREE.Mesh(new THREE.BoxGeometry(size.x + 4, size.y + 2, size.z + 4));
  box.getCenter(room.position);
  room.visible = false;
  room.userData.noOutline = true;
  room.userData.vital = true;

  // ── 그리기 (캔버스 단위 = 판 단위 × PX) ──
  const u = (v: number) => v * PX;
  const font = (size: number, weight = 700) => `${weight} ${u(size)}px ${FONT}`;

  const text = (s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 700) => {
    g.font = font(size, weight);
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(s, u(x), u(y));
  };
  /** "조건 / 할 일": 조건은 진하게, 할 일은 옅게. 가운데 맞춤이에요. */
  const pair = (condition: string, action: string, x: number, y: number, lit: boolean, size = 5.1) => {
    g.font = font(size);
    const head = `${condition} / `;
    const a = g.measureText(head).width;
    g.font = font(size, 600);
    const b = g.measureText(action).width;
    const left = u(x) - (a + b) / 2;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    // 밝힌 화살표의 글은 옅은 주황 바탕 위에 적어요.
    if (lit) {
      g.fillStyle = 'rgba(217, 130, 43, 0.16)';
      roundRect(left - u(1.2), u(y - size * 0.8), a + b + u(2.4), u(size * 1.6), u(1));
      g.fill();
    }
    g.font = font(size);
    g.fillStyle = lit ? FIRED_TEXT : INK;
    g.fillText(head, left, u(y));
    g.font = font(size, 600);
    g.fillStyle = lit ? FIRED_TEXT : SOFT;
    g.fillText(action, left + a, u(y));
  };
  const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  /** 화살촉: (x, y)에서 각 angle 쪽을 가리켜요. */
  const head = (x: number, y: number, angle: number, color: string, scale = 1) => {
    const len = 3.4 * scale;
    const half = 1.7 * scale;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(u(x), u(y));
    g.lineTo(u(x - len * Math.cos(angle) + half * Math.sin(angle)), u(y - len * Math.sin(angle) - half * Math.cos(angle)));
    g.lineTo(u(x - len * Math.cos(angle) - half * Math.sin(angle)), u(y - len * Math.sin(angle) + half * Math.cos(angle)));
    g.closePath();
    g.fill();
  };
  /** 2차 베지어 화살표 (from → to, 조절점 c) */
  const curve = (from: [number, number], c: [number, number], to: [number, number], lit: boolean) => {
    const color = lit ? FIRED : IDLE_ARROW;
    g.strokeStyle = color;
    g.lineWidth = u(lit ? 1.1 : 0.7);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(u(from[0]), u(from[1]));
    g.quadraticCurveTo(u(c[0]), u(c[1]), u(to[0]), u(to[1]));
    g.stroke();
    head(to[0], to[1], Math.atan2(to[1] - c[1], to[0] - c[0]), color, lit ? 1.25 : 1);
  };
  /** 3차 베지어 화살표 (자기 전이) */
  const loop = (from: [number, number], c1: [number, number], c2: [number, number], to: [number, number], lit: boolean) => {
    const color = lit ? FIRED : IDLE_ARROW;
    g.strokeStyle = color;
    g.lineWidth = u(lit ? 1.1 : 0.7);
    g.beginPath();
    g.moveTo(u(from[0]), u(from[1]));
    g.bezierCurveTo(u(c1[0]), u(c1[1]), u(c2[0]), u(c2[1]), u(to[0]), u(to[1]));
    g.stroke();
    head(to[0], to[1], Math.atan2(to[1] - c2[1], to[0] - c2[0]), color, lit ? 1.25 : 1);
  };
  const disc = (at: { x: number; y: number }, name: DoorStateName, korean: string, now: boolean, next: boolean) => {
    if (next) {
      g.strokeStyle = FIRED;
      g.lineWidth = u(1.1);
      g.setLineDash([u(1.6), u(1.1)]);
      g.beginPath();
      g.arc(u(at.x), u(at.y), u(R + 2.4), 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    g.fillStyle = now ? NOW_FILL : DISC_FILL;
    g.strokeStyle = INK;
    g.lineWidth = u(0.6);
    g.beginPath();
    g.arc(u(at.x), u(at.y), u(R), 0, Math.PI * 2);
    g.fill();
    g.stroke();
    text(name, at.x, at.y - 2, 5.6, now ? '#ffffff' : INK);
    text(korean, at.x, at.y + 4.2, 4.3, now ? '#d9f0ec' : SOFT, 'center', 600);
  };

  const draw = ({ extend, state, fired, next = null, duration, note }: DiagramState) => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, canvas.width, canvas.height);
    // 옅은 모눈
    g.strokeStyle = '#ece2cc';
    g.lineWidth = u(0.12);
    for (let x = 4; x < W; x += 4) {
      g.beginPath();
      g.moveTo(u(x), 0);
      g.lineTo(u(x), u(H));
      g.stroke();
    }
    for (let y = 4; y < H; y += 4) {
      g.beginPath();
      g.moveTo(0, u(y));
      g.lineTo(u(W), u(y));
      g.stroke();
    }
    // 제목
    // 제목과 규칙은 왼쪽 위에 적어요. 오른쪽 위는 화면의 핀 표시가 덮을 수 있어요.
    text('상태 전이도', 8, 5, 4.6, INK, 'left');
    g.font = font(4.6);
    const titleW = g.measureText('상태 전이도').width / PX;
    text(extend ? '· 규칙: 시간 연장' : '· 규칙: 기본', 8 + titleW + 2, 5, 4.4, extend ? FIRED_TEXT : SOFT, 'left', 600);

    // 시작점 → CLOSED
    g.fillStyle = '#1c1813';
    g.beginPath();
    g.arc(u(START_AT.x), u(START_AT.y), u(2.1), 0, Math.PI * 2);
    g.fill();
    text('시작', START_AT.x, START_AT.y + 5.8, 4.2, SOFT, 'center', 600);
    curve([START_AT.x + 2.6, START_AT.y], [(START_AT.x + CLOSED_AT.x - R) / 2, START_AT.y], [CLOSED_AT.x - R - 0.6, CLOSED_AT.y], false);

    // CLOSED → OPEN (위), OPEN → CLOSED (아래)
    const mid = (CLOSED_AT.x + OPEN_AT.x) / 2;
    curve([CLOSED_AT.x + 6, CLOSED_AT.y - R + 1.6], [mid, CLOSED_AT.y - 26], [OPEN_AT.x - 6.6, OPEN_AT.y - R + 1.2], fired === 'open');
    curve([OPEN_AT.x - 6, OPEN_AT.y + R - 1.6], [mid, OPEN_AT.y + 26], [CLOSED_AT.x + 6.6, CLOSED_AT.y + R - 1.2], fired === 'close');
    pair('새 버튼 눌림', '문 열기, 시작 시각 기록', mid, 12.4, fired === 'open');
    pair(extend ? `새 눌림 없이 ${seconds(duration)} 경과` : `${seconds(duration)} 경과`, '문 닫기', mid, 58.6, fired === 'close');

    // OPEN → OPEN (오른쪽 고리)
    if (extend) {
      const x = OPEN_AT.x + R - 1;
      loop([x, OPEN_AT.y - 5], [x + 20, OPEN_AT.y - 16], [x + 20, OPEN_AT.y + 16], [x + 0.6, OPEN_AT.y + 5.2], fired === 'extend');
      // 고리 오른쪽 위에 두 줄로
      const lit = fired === 'extend';
      if (lit) {
        g.fillStyle = 'rgba(217, 130, 43, 0.16)';
        roundRect(u(W - 33), u(12), u(31.5), u(12.4), u(1));
        g.fill();
      }
      text('새 버튼 눌림 /', W - 3, 15.4, 4.6, lit ? FIRED_TEXT : INK, 'right');
      text('시작 시각 갱신', W - 3, 21.2, 4.6, lit ? FIRED_TEXT : SOFT, 'right', 600);
    }

    disc(CLOSED_AT, 'CLOSED', '닫힘', state === 'CLOSED', next === 'CLOSED');
    disc(OPEN_AT, 'OPEN', '열림', state === 'OPEN', next === 'OPEN');

    // 아래쪽의 한 줄
    g.fillStyle = 'rgba(58, 47, 34, 0.07)';
    g.fillRect(0, u(H - 9), u(W), u(9));
    g.font = font(5.2);
    const headW = g.measureText(note.text).width;
    const tailW = note.tail ? g.measureText(note.tail.text).width : 0;
    const left = u(W / 2) - (headW + tailW) / 2;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = note.color ?? INK;
    g.fillText(note.text, left, u(H - 4.5));
    if (note.tail) {
      g.fillStyle = note.tail.color;
      g.fillText(note.tail.text, left + headW, u(H - 4.5));
    }
    texture.needsUpdate = true;
  };

  return {
    group,
    body: base,
    room,
    show: draw,
    dispose() {
      texture.dispose();
    },
  };
}
