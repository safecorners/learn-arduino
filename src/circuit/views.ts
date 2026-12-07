import { isCircuitLesson, type Lesson, type Wiring } from '../lessons/types';
import type { StageView } from '../scene/stage';
import { planWiring } from './plan';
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

/** 배선 탭에 보여 줄 배선. 이 보기에 점퍼선이 없으면(보드만 쓰면) 없어요. */
export function wiringOf(lesson: Lesson, view: CircuitView | undefined): Wiring | undefined {
  if (!isCircuitLesson(lesson)) return lesson.wiring;
  if (!view) return undefined;
  const plan = planWiring(lesson.circuit, view);
  return plan.wires.length ? plan : undefined;
}

/** 보기 전환 단추의 이름. 모듈 보기에 꽂을 부품이 없는 수업은 "보드만"이에요. */
export function viewLabel(lesson: Lesson, view: CircuitView): string {
  if (view === 'breadboard') return '브레드보드';
  return wiringOf(lesson, view) ? '모듈' : '보드만';
}

/** 3D 화면의 구도: 브레드보드 보기는 bench, 모듈 보기는 direct, 부품이 없으면 보드만 크게 */
export function stageViewOf(lesson: Lesson, view: CircuitView | undefined): StageView {
  if (!isCircuitLesson(lesson)) return lesson.view ?? 'bench';
  if (view === 'breadboard') return 'bench';
  return wiringOf(lesson, view) ? 'direct' : 'board';
}
