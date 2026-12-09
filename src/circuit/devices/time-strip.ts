import * as THREE from 'three';
import { createTimeStrip, STRIP_MS, type StripState, type TimeStrip } from '../../scene/time-strip';
import type { DeviceSpec, Footprint } from '../types';

export interface TimeStripOptions {
  /** 시간 띠를 놓는 자리 (띠 가운데, 월드 좌표 x, z) */
  spot?: [number, number];
  /** 지금 시각을 담는 실험 값. 3D에서 주황 깃발을 끌면 이 값이 바뀌어요. */
  nowKey?: string;
  /** 시각을 바꾸면 따라 바뀌는 부품(장치 이름). 조작 카드를 열 때 이 부품도 화면에 남겨요. */
  watch?: string[];
}

/** 시간 띠의 조작: 수업 동작이 실험 값에서 정한 시각을 보여 줘요. */
export interface TimeStripHandle {
  show(state: StripState): void;
  /** 지금 보여 주는 값 (테스트용) */
  readonly state: StripState;
}

/** 깃발을 끌 때 시각이 바뀌는 단위(ms) */
const DRAG_STEP = 100;

/**
 * millis()의 시간을 눈으로 보는 시간 띠예요. 보드에 잇는 부품이 아니라 선이 없고, 두 보기에서 같은 자리에 놓여요.
 * 켠 시각과 지금 시각의 깃발, 그 사이의 경과 시간 막대, 기다릴 시간이 끝나는 점선을 그려요.
 */
export function timeStrip({ spot = [0, 54], nowKey = 'now', watch = [] }: TimeStripOptions = {}): DeviceSpec<TimeStripHandle> {
  const footprint: Footprint = {
    leads: [],
    legs: [],
    intro: '',
    card: {
      name: '시간 띠',
      icon: 'clock',
      about: '0~10초의 시각을 그린 띠예요. 주황 깃발을 끌거나 지금 시각을 바꿔 보세요.',
    },
    standalone: true,
  };

  return {
    footprint: () => footprint,
    create: () => {
      let state: StripState = { changedAt: 0, now: 0, wait: 0 };
      let view: TimeStrip | null = null;
      return {
        handle: {
          show(next) {
            state = { ...next };
            view?.show(state);
          },
          get state() {
            return state;
          },
        },
        reset() {},
        build(_view, env) {
          const strip = createTimeStrip();
          strip.group.position.set(spot[0], 0, spot[1]);
          strip.labels.position.copy(strip.group.position);
          env.overlay(strip.labels);
          // 카드는 띠(몸통)를 가리키고, 띠와 글자의 자리(room)는 덮지 않아요.
          const object = new THREE.Group();
          strip.room.position.add(strip.group.position);
          strip.reach.position.add(strip.group.position);
          object.add(strip.group, strip.room, strip.reach);
          // 설명 카드의 점은 띠의 왼쪽 끝, 숫자 줄에서 0의 왼쪽에 찍어요. 깃발 이름과 눈금 숫자, 띠 앞의 식을 덮지 않고,
          // 아래의 설명 카드로 가는 점선도 0을 지나지 않아요.
          strip.group.userData.anchor = new THREE.Vector3(spot[0] + strip.x(0) - 9.5, 1, spot[1] + 7);
          strip.group.userData.focusWith = watch;
          strip.group.userData.wide = true;
          view = strip;
          strip.show(state);

          let grabbed = 0;
          env.draggable({
            object: strip.nowFlag,
            label: '지금 시각 · 끌어서 시간을 흘려 보내요',
            start() {
              grabbed = state.now;
            },
            drag(delta) {
              const perMs = (strip.x(1000) - strip.x(0)) / 1000;
              const next = Math.round((grabbed + delta.x / perMs) / DRAG_STEP) * DRAG_STEP;
              const clamped = Math.min(STRIP_MS, Math.max(state.changedAt, next));
              if (clamped !== state.now) env.setValue(nowKey, clamped);
            },
          });
          return { object, body: strip.group };
        },
      };
    },
  };
}
