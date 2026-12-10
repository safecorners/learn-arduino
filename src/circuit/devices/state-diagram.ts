import * as THREE from 'three';
import { createStateDiagram, type DiagramState, type StateDiagram } from '../../scene/state-diagram';
import type { DeviceSpec, Footprint } from '../types';

export interface StateDiagramOptions {
  /** 전이도를 놓는 자리 (받침 가운데, 월드 좌표 x, z) */
  spot?: [number, number];
  /** 상태가 바뀌면 따라 움직이는 부품(장치 이름). 조작 카드를 열 때 이 부품도 화면에 남겨요. */
  watch?: string[];
}

/** 상태 전이도의 조작: 수업 동작이 정한 상태와 화살표를 보여 줘요. */
export interface StateDiagramHandle {
  show(state: DiagramState): void;
  /** 지금 보여 주는 값 (테스트용) */
  readonly state: DiagramState;
}

const EMPTY: DiagramState = { extend: false, state: 'CLOSED', fired: null, next: null, duration: 3000, note: { text: '' } };

/**
 * 문의 상태머신을 그린 상태 전이도예요. 화면을 향해 비스듬히 세운 판이에요.
 * 보드에 잇는 부품이 아니라 선이 없고, 두 보기에서 같은 자리에 놓여요. 지금 상태를 칠하고, 지나간 전이의 화살표를 밝혀요.
 */
export function stateDiagram({ spot = [-30, -150], watch = [] }: StateDiagramOptions = {}): DeviceSpec<StateDiagramHandle> {
  const footprint: Footprint = {
    leads: [],
    legs: [],
    intro: '',
    card: {
      name: '상태 전이도',
      icon: 'states',
      about: '문의 두 상태(CLOSED, OPEN)와 그 사이를 옮기는 규칙이에요. 칠한 원이 지금 상태예요.',
    },
    standalone: true,
  };

  return {
    footprint: () => footprint,
    create: () => {
      let state: DiagramState = EMPTY;
      let view: StateDiagram | null = null;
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
        build() {
          const diagram = createStateDiagram();
          diagram.group.position.set(spot[0], 0, spot[1]);
          const object = new THREE.Group();
          diagram.room.position.add(diagram.group.position);
          object.add(diagram.group, diagram.room);
          // 판의 점(왼쪽 위 귀퉁이)도 판과 함께 옮겨요.
          diagram.body.userData.anchor?.add(diagram.group.position);
          diagram.body.userData.focusWith = watch;
          view = diagram;
          diagram.show(state);
          return { object, body: diagram.body };
        },
      };
    },
  };
}
