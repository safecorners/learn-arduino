import type { DeviceSpec, Footprint } from '../types';

/** 문의 상태 */
export type DoorStateName = 'CLOSED' | 'OPEN';
/** 전이 화살표: 열기(CLOSED → OPEN), 닫기(OPEN → CLOSED), 시간 연장(OPEN → OPEN) */
export type Transition = 'open' | 'close' | 'extend';

/** 상태 전이도가 보여 주는 값 */
export interface DiagramState {
  /** 시간 연장 규칙: OPEN에서 새 눌림이 오면 OPEN으로 돌아오는 자기 전이를 더해요. */
  extend: boolean;
  /** 지금 상태 (칠하는 원) */
  state: DoorStateName;
  /** 밝힐 화살표. 없으면 null이에요. */
  fired: Transition | null;
  /** 다음 상태 (주황 점선 고리를 두르는 원). 없으면 두르지 않아요. */
  next?: DoorStateName | null;
  /** 문이 열려 있는 시간(ms): 닫는 화살표의 조건 "3초 경과"에 써요. */
  duration: number;
  /** 아랫줄에 적는 한 줄. tail은 뒤에 다른 색으로 이어 적어요. */
  note: { text: string; color?: string; tail?: { text: string; color: string } };
}

/** 상태 전이도의 조작: 수업 동작이 정한 상태와 화살표를 보여 줘요. */
export interface StateDiagramHandle {
  show(state: DiagramState): void;
  /** 지금 보여 주는 값 (테스트용) */
  readonly state: DiagramState;
}

const EMPTY: DiagramState = { extend: false, state: 'CLOSED', fired: null, next: null, duration: 3000, note: { text: '' } };

// ── 3D 화면 위의 전이도 판(StateDiagramPanel)으로 값을 넘기는 창구. 한 화면에 수업 하나만 열려 있어요. ──
let current: DiagramState = EMPTY;
const listeners = new Set<() => void>();

/** 전이도 판이 지금 값을 읽어요 (useSyncExternalStore). */
export const diagramSnapshot = (): DiagramState => current;
export function watchDiagram(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function publish(state: DiagramState) {
  current = state;
  for (const listener of listeners) listener();
}

/**
 * 문의 상태머신을 그린 상태 전이도예요. 3D 부품이 아니라 3D 화면 위에 붙인 판(StateDiagramPanel)에 그려서,
 * 3D 화면의 크기와 상관없이 글자를 읽을 수 있어요. 선이 없고 두 보기에서 같아요.
 * 지금 상태를 칠하고, 지나간 전이의 화살표를 밝혀요.
 */
export function stateDiagram(): DeviceSpec<StateDiagramHandle> {
  const footprint: Footprint = { leads: [], legs: [], intro: '' };
  return {
    footprint: () => footprint,
    panel: 'state-diagram',
    create: () => {
      let state: DiagramState = EMPTY;
      publish(state);
      return {
        handle: {
          show(next) {
            state = { ...next };
            publish(state);
          },
          get state() {
            return state;
          },
        },
        reset() {},
        build: () => null,
      };
    },
  };
}
