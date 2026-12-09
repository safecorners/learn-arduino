import * as THREE from 'three';
import { createTextSprite, FONT, keepReadable } from './callout';
import { canvasTexture, mat } from './materials';
import { FX_LAYER } from './outlinePass';
import { finish } from './util';

// ───────────────────────── 시간 띠 (millis() 설명) ─────────────────────────

/** 시간 띠가 보여 주는 가장 늦은 시각(ms) */
export const STRIP_MS = 10_000;
/** 1초를 그리는 길이 */
const PER_SECOND = 10;
const LENGTH = (STRIP_MS / 1000) * PER_SECOND;
/** 띠의 폭과 두께. 눈금 앞에 여백을 두어 시작(0)과 끝의 숫자가 가장자리에 붙지 않아요. */
const WIDTH = 22;
const THICK = 1;
const MARGIN = 11;
/** 띠 위에 적는 눈금 숫자의 높이와 자리(띠 뒤쪽 가장자리에서의 거리). 숫자는 띠의 앞쪽에 적어서 깃발과 막대에 가려지지 않아요. */
const NUMBER_H = 6.1;
const NUMBER_AT = WIDTH - 3.6;
/** 막대와 깃발이 서는 줄(z). 띠의 뒤쪽 절반이에요. */
const LANE = -4.5;
/** 띠 앞 바닥에 적는 경과 시간 식의 글자 높이 */
const EQUATION_H = 5.2;
/** 경과 시간 막대의 높이 */
const BAR_H = 2.2;
const BAR_W = 6;

/** 기다릴 시간이 끝나는 자리(점선과 그 이름). 깃발, 막대와 다른 색이라 따로 보여요. */
const DEADLINE_COLOR = '#7a4bb0';
const CHANGED_COLOR = '#1f7f77';
const NOW_COLOR = '#d9822b';
const WAITING = '#3aa99f';
/** 기다릴 시간이 지난 뒤의 막대: 빨간불이 꺼졌으니 빨강이 아닌 회색으로 칠해요. */
const PASSED = '#9a9188';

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
    // 눈금은 띠의 뒤쪽 가장자리에서 시작해요.
    for (let ms = 0; ms <= STRIP_MS; ms += 100) {
      const px = (MARGIN + (ms / 1000) * PER_SECOND) * s;
      const tick = ms % 1000 === 0 ? 5 : ms % 500 === 0 ? 3.4 : 2;
      g.beginPath();
      g.moveTo(px, 0);
      g.lineTo(px, tick * s);
      g.stroke();
    }
    // 2초마다 숫자(ms): 띠 위에 적어서, 떠 있는 깃발 글자와 겹치지 않아요.
    g.fillStyle = '#3a2f22';
    g.font = `700 ${NUMBER_H * s}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let ms = 0; ms <= STRIP_MS; ms += 2000) g.fillText(String(ms), (MARGIN + (ms / 1000) * PER_SECOND) * s, NUMBER_AT * s);
  });
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(full, THICK, WIDTH),
    [mat.flat('#e8dcc0'), mat.flat('#e8dcc0'), new THREE.MeshStandardMaterial({ map: face, roughness: 0.85 }), mat.flat('#e8dcc0'), mat.flat('#e8dcc0'), mat.flat('#e8dcc0')],
  );
  strip.position.y = THICK / 2;
  group.add(strip);

  // 오른쪽 끝의 단위
  const unit = createTextSprite('millis() (ms)', 3, '#6b5f4f');
  // 띠의 오른쪽 끝에서 오른쪽으로 적어요. 크게 그려지는 작은 화면에서도 10000 눈금을 덮지 않아요.
  unit.center.x = 0;
  unit.position.set(x(STRIP_MS) + MARGIN + 1, THICK + 0.5, 0);
  keepReadable(unit, 17);
  labels.add(unit);

  // 경과 시간 막대: 켠 시각에서 지금 시각까지
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, BAR_H, BAR_W), new THREE.MeshStandardMaterial({ color: WAITING, roughness: 0.6 }));
  bar.position.set(0, THICK + BAR_H / 2, LANE);
  group.add(bar);

  // 기다릴 시간이 끝나는 자리: 띠를 가로지르는 점선
  const dash = new THREE.Group();
  // 앞쪽의 눈금 숫자는 덮지 않게, 띠의 뒤쪽에서 막대 앞까지만 그어요.
  for (let i = 0; i * 2.65 <= WIDTH / 2 + LANE + BAR_W / 2 - 1; i++) {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.7), mat.flat(DEADLINE_COLOR));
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
  changedFlag.position.z = LANE - 2;
  const nowFlag = flag(NOW_COLOR);
  nowFlag.position.z = LANE + 2;
  group.add(changedFlag, nowFlag);
  finish(group);

  // 카드가 덮지 않을 자리: 띠와 깃발, 둘레의 글자까지. 보이지 않는 상자예요.
  const room = new THREE.Mesh(new THREE.BoxGeometry(full + 22, 24, WIDTH + 24));
  room.position.set(9, 12, 5);
  room.visible = false;
  room.userData.noOutline = true;
  room.userData.vital = true;

  // 바뀌는 글자: 값이 바뀔 때마다 새로 만들어요.
  let dynamic: THREE.Sprite[] = [];
  /** align: 글자의 어느 쪽을 at에 맞출지 (0 왼쪽 끝, 0.5 가운데, 1 오른쪽 끝) */
  const say = (text: string, color: string, at: THREE.Vector3, height = 3.4, minPx = 20, align = 0.5) => {
    const sprite = createTextSprite(text, height, color);
    sprite.position.copy(at);
    sprite.center.x = align;
    keepReadable(sprite, minPx);
    labels.add(sprite);
    dynamic.push(sprite);
  };
  // 바닥의 글자: 띠 앞의 경과 시간 식과 불빛, 띠 뒤의 점선 이름. 띠와 나란히 눕혀 적어요.
  // 떠 있는 글자는 비스듬한 띠의 가장자리나 설명 카드와 겹쳐요.
  let floor: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  /** lines를 바닥에 적어요. 왼쪽 끝이 left, 앞뒤 가운데가 z예요. 돌려받은 너비로 자리를 다시 맞출 수 있어요. */
  /** tail: 줄 끝에 다른 색으로 이어 적는 글자 */
  const writeFloor = (
    lines: { text: string; color: string; size: number; tail?: { text: string; color: string } }[],
    left: number,
    z: number,
    align: 'left' | 'center' = 'left',
    y = 0.08,
  ) => {
    const s = 24;
    const measure = document.createElement('canvas').getContext('2d')!;
    const widths = lines.map(({ text, size, tail }) => {
      measure.font = `800 ${size * s}px ${FONT}`;
      return measure.measureText(text + (tail?.text ?? '')).width / s;
    });
    const w = Math.max(...widths) + 2;
    const h = lines.reduce((sum, line) => sum + line.size * 1.3, 0) + 1;
    const map = canvasTexture(w, h, s, (g) => {
      g.textBaseline = 'middle';
      let y = 0.5;
      lines.forEach(({ text, color, size, tail }, i) => {
        g.font = `800 ${size * s}px ${FONT}`;
        g.fillStyle = color;
        const from = align === 'center' ? ((w - widths[i]) / 2) * s : s;
        g.fillText(text, from, (y + size * 0.65) * s);
        if (tail) {
          g.fillStyle = tail.color;
          g.fillText(tail.text, from + g.measureText(text).width, (y + size * 0.65) * s);
        }
        y += size * 1.3;
      });
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.layers.set(FX_LAYER); // 바닥의 글자판에는 윤곽선을 그리지 않아요.
    mesh.position.set(align === 'center' ? left : left + w / 2, y, z);
    group.add(mesh);
    floor.push(mesh);
    return { mesh, w, h };
  };
  const clear = () => {
    for (const sprite of dynamic) {
      labels.remove(sprite);
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
    dynamic = [];
    for (const mesh of floor) {
      group.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    floor = [];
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
      // 깃발의 글자: 깃발 바로 위에. 두 깃발이 가까우면 켠 시각은 깃발에서 왼쪽 위로, 지금 시각은 깃발 머리의 오른쪽 옆에
      // 적어요. 화면이 작아 글자가 크게 그려져도 서로 덮지 않아요.
      const close = to - from < 45;
      if (close) {
        say(`changedAt ${changedAt}`, CHANGED_COLOR, new THREE.Vector3(from + 7, THICK + 18.5, LANE - 2), 3.4, 20, 1);
        // 같은 높이에서 켠 시각의 이름은 왼쪽으로, 지금 시각의 이름은 오른쪽으로 뻗어서 겹치지 않아요.
        // 낮게 두면 띠 뒤쪽의 점선 이름과 부딪혀요.
        say(`now ${now}`, NOW_COLOR, new THREE.Vector3(Math.max(to, from + 12), THICK + 18.5, LANE + 2), 3.4, 20, 0);
      } else {
        say(`changedAt ${changedAt}`, CHANGED_COLOR, new THREE.Vector3(from + 3.5, THICK + 18.5, LANE - 2));
        say(`now ${now}`, NOW_COLOR, new THREE.Vector3(to + 3.5, THICK + 18.5, LANE + 2));
      }
      // 띠 앞 바닥의 식: 지난 시간과 기다릴 시간의 비교 (코드의 if와 같아요)
      // 띠 앞 바닥: 지난 시간과 기다릴 시간의 비교 (코드의 if와 같아요)
      const { mesh, w, h } = writeFloor(
        // 기다릴 시간은 점선과 같은 색이에요.
        [
          {
            text: `now − changedAt = ${elapsed}ms ${passed ? '≥' : '<'} `,
            color: passed ? '#5b5147' : '#1f6f68',
            size: EQUATION_H,
            tail: { text: `${wait}ms`, color: DEADLINE_COLOR },
          },
        ],
        0,
        0,
      );
      // 왼쪽 끝을 켠 시각에 맞추되, 띠의 길이 안에 들어오게 해요. 띠 밖으로 나가면 띠를 확대할 때 장면이 그만큼 작아져요.
      const left = Math.max(-LENGTH / 2 - MARGIN, Math.min(from - 2, LENGTH / 2 + MARGIN - w));
      mesh.position.set(left + w / 2, 0.08, WIDTH / 2 + h / 2 + 1.5);
      // 점선의 이름: 띠 뒤쪽 가장자리에서 점선의 오른쪽으로 적어요(왼쪽은 막대가 지나가요). 주황 깃발이 점선 바로 위에
      // 서 있으면 깃발 머리 너머에서 시작해요. 띠의 끝 가까이에서만 왼쪽으로 적어요.
      if (dash.visible) {
        const left = end > STRIP_MS - 1800;
        const gap = now >= end - 200 && now <= end + 800 ? 8 : 1;
        say(`changedAt + ${wait}`, DEADLINE_COLOR, new THREE.Vector3(x(end) + (left ? -1 : gap), THICK, -WIDTH / 2 - 2), 3.2, 18, left ? 1 : 0);
      }
    },
    dispose() {
      clear();
    },
  };
}
