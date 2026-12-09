import * as THREE from 'three';
import { createTextSprite, keepReadable } from './callout';
import { canvasTexture, mat } from './materials';
import { finish } from './util';

// ───────────────────────── 시간 띠 (millis() 설명) ─────────────────────────

/** 시간 띠가 보여 주는 가장 늦은 시각(ms) */
export const STRIP_MS = 10_000;
/** 1초를 그리는 길이 */
const PER_SECOND = 11;
const LENGTH = (STRIP_MS / 1000) * PER_SECOND;
/** 띠의 폭과 두께. 눈금 앞에 여백을 두어 시작(0)과 끝이 가장자리에 붙지 않아요. */
const WIDTH = 16;
const THICK = 1;
const MARGIN = 5;
/** 경과 시간 막대의 높이 */
const BAR_H = 2.2;
const BAR_W = 6;

/** 깃발이나 점선에서 이만큼(ms) 안의 눈금 숫자는 숨겨요 */
const TICK_GAP = 1100;
const CHANGED_COLOR = '#1f7f77';
const NOW_COLOR = '#d9822b';
const WAITING = '#3aa99f';
const PASSED = '#e06c4f';

/** 시간 띠가 보여 주는 값 */
export interface StripState {
  /** 불을 켠 시각(ms) */
  changedAt: number;
  /** 지금 시각(ms) */
  now: number;
  /** 기다릴 시간(ms) */
  wait: number;
}

export interface TimeStrip {
  /** 띠와 깃발 기둥 */
  group: THREE.Group;
  /** 카드가 덮지 않을 자리 (보이지 않는 상자). group과 같은 자리에 놓아요. */
  room: THREE.Mesh;
  /** 맨 위에 덮어 그리는 글자. group과 같은 자리에 놓고 Stage.overlay에 넣어요. */
  labels: THREE.Group;
  /** 끌어서 지금 시각을 바꾸는 깃발 */
  nowFlag: THREE.Object3D;
  /** 시각 → 띠의 x 좌표 (띠의 왼쪽 끝이 0ms) */
  x(ms: number): number;
  show(state: StripState): void;
  dispose(): void;
}

/**
 * 바닥에 누운 시간 띠예요. 왼쪽이 0ms이고 오른쪽으로 10초까지 눈금이 있어요.
 * 켠 시각(청록)과 지금 시각(주황)에 깃발을 세우고, 둘 사이를 경과 시간 막대로 칠해요.
 * 기다릴 시간이 끝나는 자리에는 점선을 그어요. 막대는 그 점선을 넘으면 색이 바뀌어요.
 */
export function createTimeStrip(): TimeStrip {
  const group = new THREE.Group();
  const labels = new THREE.Group();
  const x = (ms: number) => -LENGTH / 2 + (Math.min(Math.max(ms, 0), STRIP_MS) / 1000) * PER_SECOND;

  // 띠: 100ms마다 짧은 눈금, 1초마다 긴 눈금
  const full = LENGTH + MARGIN * 2;
  const face = canvasTexture(full, WIDTH, 16, (g, s) => {
    g.fillStyle = '#f6eedb';
    g.fillRect(0, 0, full * s, WIDTH * s);
    g.strokeStyle = '#3a2f22';
    g.lineWidth = 0.18 * s;
    for (let ms = 0; ms <= STRIP_MS; ms += 100) {
      const px = (MARGIN + (ms / 1000) * PER_SECOND) * s;
      const tick = ms % 1000 === 0 ? 5 : ms % 500 === 0 ? 3.4 : 2;
      g.beginPath();
      g.moveTo(px, WIDTH * s);
      g.lineTo(px, (WIDTH - tick) * s);
      g.stroke();
    }
  });
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(full, THICK, WIDTH),
    [mat.flat('#e8dcc0'), mat.flat('#e8dcc0'), new THREE.MeshStandardMaterial({ map: face, roughness: 0.85 }), mat.flat('#e8dcc0'), mat.flat('#e8dcc0'), mat.flat('#e8dcc0')],
  );
  strip.position.y = THICK / 2;
  group.add(strip);

  // 2초마다 숫자(ms), 오른쪽 끝에 단위. 깃발이나 점선 가까이의 숫자는 그 글자와 겹치지 않게 숨겨요.
  const ticks: { ms: number; label: THREE.Sprite }[] = [];
  for (let ms = 0; ms <= STRIP_MS; ms += 2000) {
    const label = createTextSprite(String(ms), 3.2, '#3a2f22');
    label.position.set(x(ms), THICK + 0.5, -WIDTH / 2 - 3.5);
    keepReadable(label, 18);
    labels.add(label);
    ticks.push({ ms, label });
  }
  const unit = createTextSprite('millis() (ms)', 3, '#6b5f4f');
  unit.position.set(x(STRIP_MS) + 15, THICK + 0.5, -WIDTH / 2 - 3.5);
  keepReadable(unit, 17);
  labels.add(unit);

  // 경과 시간 막대: 켠 시각에서 지금 시각까지
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, BAR_H, BAR_W), new THREE.MeshStandardMaterial({ color: WAITING, roughness: 0.6 }));
  bar.position.set(0, THICK + BAR_H / 2, 0);
  group.add(bar);

  // 기다릴 시간이 끝나는 자리: 띠를 가로지르는 점선
  const dash = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 1.6), mat.flat('#3a2f22'));
    piece.position.set(0, THICK + 0.15, -WIDTH / 2 + 1.4 + i * 2.65);
    dash.add(piece);
  }
  group.add(dash);

  // 깃발: 기둥과 머리
  const flag = (color: string) => {
    const pole = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 15, 10), mat.flat('#4a4036'));
    stick.position.y = THICK + 7.5;
    const head = new THREE.Mesh(new THREE.BoxGeometry(7, 4.6, 0.6), mat.flat(color));
    head.position.set(3.5, THICK + 12.6, 0);
    pole.add(stick, head);
    return pole;
  };
  const changedFlag = flag(CHANGED_COLOR);
  changedFlag.position.z = -2;
  const nowFlag = flag(NOW_COLOR);
  nowFlag.position.z = 2;
  group.add(changedFlag, nowFlag);
  finish(group);

  // 카드가 덮지 않을 자리: 띠와 깃발, 둘레의 글자까지. 보이지 않는 상자예요.
  const room = new THREE.Mesh(new THREE.BoxGeometry(full + 22, 24, WIDTH + 20));
  room.position.set(9, 12, 3);
  room.visible = false;
  room.userData.noOutline = true;
  room.userData.vital = true;

  // 바뀌는 글자: 값이 바뀔 때마다 새로 만들어요.
  let dynamic: THREE.Sprite[] = [];
  const say = (text: string, color: string, at: THREE.Vector3, height = 3.4, minPx = 20) => {
    const sprite = createTextSprite(text, height, color);
    sprite.position.copy(at);
    keepReadable(sprite, minPx);
    labels.add(sprite);
    dynamic.push(sprite);
  };
  const clear = () => {
    for (const sprite of dynamic) {
      labels.remove(sprite);
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
    dynamic = [];
  };

  return {
    group,
    room,
    labels,
    nowFlag,
    x,
    show({ changedAt, now, wait }) {
      const from = x(changedAt);
      const to = x(Math.max(now, changedAt));
      const elapsed = Math.max(0, now - changedAt);
      const passed = elapsed >= wait;

      changedFlag.position.x = from;
      nowFlag.position.x = to;
      bar.visible = to - from > 0.05;
      bar.scale.x = Math.max(0.05, to - from);
      bar.position.x = (from + to) / 2;
      (bar.material as THREE.MeshStandardMaterial).color.set(passed ? PASSED : WAITING);
      const end = changedAt + wait;
      dash.visible = end <= STRIP_MS;
      dash.position.x = x(end);

      clear();
      // 깃발의 글자: 두 깃발이 가까우면 켠 시각은 왼쪽, 지금 시각은 오른쪽으로 비켜요.
      const close = to - from < 26;
      say(`changedAt ${changedAt}`, CHANGED_COLOR, new THREE.Vector3(from - (close ? 7 : 0), THICK + 20, -2));
      say(`now ${now}`, NOW_COLOR, new THREE.Vector3(to + (close ? 7 : 0), THICK + 20, 2));
      // 경과 시간: 막대 앞쪽에
      say(`now − changedAt = ${elapsed}ms`, passed ? PASSED : '#1f6f68', new THREE.Vector3((from + to) / 2, THICK + BAR_H + 1, WIDTH / 2 + 10), 3.8, 23);
      if (dash.visible) say(`+${wait}ms`, '#3a2f22', new THREE.Vector3(x(end), THICK + 0.5, -WIDTH / 2 - 3.5), 3, 17);
      const marks = [changedAt, now, ...(dash.visible ? [end] : [])];
      for (const { ms, label } of ticks) label.visible = marks.every((mark) => Math.abs(mark - ms) >= TICK_GAP);
    },
    dispose() {
      clear();
    },
  };
}
