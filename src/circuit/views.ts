import { BOARD, BOARD_PARTS, BREADBOARD } from '../lessons/board-parts';
import { isCircuitLesson, type Lesson, type PartInfo, type Wiring } from '../lessons/types';
import type { StageView } from '../scene/stage';
import { planWiring, usesBreadboard } from './plan';
import { CIRCUIT_VIEWS, type CircuitView } from './types';

/** 수업이 지원하는 보기를 화면에 보여 주는 순서로. 회로를 선언하지 않은 수업은 없어요. */
export function viewsOf(lesson: Lesson): CircuitView[] {
  if (!isCircuitLesson(lesson)) return [];
  const supported = lesson.views ?? CIRCUIT_VIEWS;
  return CIRCUIT_VIEWS.filter((view) => supported.includes(view));
}

/** 이 수업에서 쓸 보기: 저장해 둔 선택을 수업이 지원하면 그것, 아니면 수업의 기본 보기 */
export function resolveView(lesson: Lesson, preferred: CircuitView | null): CircuitView | undefined {
  if (!isCircuitLesson(lesson)) return undefined;
  const supported = lesson.views ?? CIRCUIT_VIEWS;
  return preferred && supported.includes(preferred) ? preferred : supported[0];
}

/** 배선 카드로 보여 줄 배선. 이 보기에 점퍼선이 없으면(보드만 쓰면) 없어요. */
export function wiringOf(lesson: Lesson, view: CircuitView | undefined): Wiring | undefined {
  if (!isCircuitLesson(lesson)) return lesson.wiring;
  if (!view) return undefined;
  const plan = planWiring(lesson.circuit, view);
  return plan.wires.length ? plan : undefined;
}

/** 회로에 소리를 내는 장치(능동부저)가 있는지. 있으면 도구 막대에 소리 단추를 보여 줘요. */
export function hasSound(lesson: Lesson): boolean {
  return isCircuitLesson(lesson) && Object.values(lesson.circuit).some((spec) => spec.sound);
}

/** 3D 화면 위에 붙이는 판(상태 전이도)의 이름. 실험 값의 on이 이 이름이면 그 판 안에서 골라요. */
export function panelsOf(lesson: Lesson): string[] {
  return isCircuitLesson(lesson) ? Object.keys(lesson.circuit).filter((name) => lesson.circuit[name].panel) : [];
}

/** 회로에 상태 전이도가 있는지. 있으면 3D 화면 위에 전이도 판을 붙여요. */
export function hasStateDiagram(lesson: Lesson): boolean {
  return isCircuitLesson(lesson) && Object.values(lesson.circuit).some((spec) => spec.panel === 'state-diagram');
}

/** 보기 전환 단추의 이름. 모듈 보기에 꽂을 부품이 없는 수업은 "보드만"이에요. */
export function viewLabel(lesson: Lesson, view: CircuitView): string {
  if (view === 'breadboard') return '브레드보드';
  return wiringOf(lesson, view) ? '모듈' : '보드만';
}

/**
 * 3D 화면의 구도: 브레드보드 보기는 bench, 모듈 보기는 direct, 부품이 없으면 보드만 크게.
 * 모듈 보기라도 브레드보드의 구멍을 쓰는 선(전원 레일)이 있으면 bench예요.
 */
export function stageViewOf(lesson: Lesson, view: CircuitView | undefined): StageView {
  if (!isCircuitLesson(lesson)) return lesson.view ?? 'bench';
  if (view === 'breadboard') return 'bench';
  if (!view) return 'board';
  const plan = planWiring(lesson.circuit, view);
  if (!plan.wires.length) return 'board';
  return usesBreadboard(plan) ? 'bench' : 'direct';
}

/**
 * 3D 화면에 놓이는 부품: 설명 카드와 조작 카드가 이 목록에서 나와요.
 * 회로를 선언한 수업은 보드, (브레드보드), 그리고 이 보기에 부품이 있는 장치예요. 장치의 id는 회로에 적은 이름이에요.
 * 보드만 쓰는 보기에서는 스케치가 L LED(LED_BUILTIN)를 쓸 때 그 LED를 함께 가리켜요.
 */
export function partsOf(lesson: Lesson, view: CircuitView | undefined): PartInfo[] {
  if (!isCircuitLesson(lesson)) return lesson.parts ?? [BOARD];
  const shown = view ?? 'module';
  const devices = Object.entries(lesson.circuit).flatMap(([id, spec]): PartInfo[] => {
    const { card, intro } = spec.footprint(shown);
    return card ? [{ id, ...card, detail: intro || undefined }] : [];
  });
  const stage = stageViewOf(lesson, view);
  if (stage === 'board') return lesson.code?.includes('LED_BUILTIN') ? [BOARD, BOARD_PARTS.led, ...devices] : [BOARD, ...devices];
  return stage === 'bench' ? [BOARD, BREADBOARD, ...devices] : [BOARD, ...devices];
}
