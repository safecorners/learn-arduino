import { BOARD, BOARD_PARTS, BREADBOARD } from '../lessons/board-parts';
import { isCircuitLesson, type Lesson, type PartInfo, type Wiring } from '../lessons/types';
import type { StageView } from '../scene/stage';
import { planWiring } from './plan';
import { CIRCUIT_VIEWS, type CircuitView } from './types';

export function viewsOf(lesson: Lesson): CircuitView[] {
  if (!isCircuitLesson(lesson)) return [];
  const supported = lesson.views ?? CIRCUIT_VIEWS;
  return CIRCUIT_VIEWS.filter((view) => supported.includes(view));
}

export function resolveView(lesson: Lesson, preferred: CircuitView | null): CircuitView | undefined {
  if (!isCircuitLesson(lesson)) return undefined;
  const supported = lesson.views ?? CIRCUIT_VIEWS;
  const defaultView = supported[0];
  return preferred && supported.includes(preferred) ? preferred : defaultView;
}

export function wiringOf(lesson: Lesson, view: CircuitView | undefined): Wiring | undefined {
  if (!isCircuitLesson(lesson) || !view) return undefined;
  const plan = planWiring(lesson.circuit, view);
  return plan.wires.length ? plan : undefined;
}

export function viewLabel(lesson: Lesson, view: CircuitView): string {
  if (view === 'breadboard') return '브레드보드';
  return wiringOf(lesson, view) ? '모듈' : '보드만';
}

export function stageViewOf(lesson: Lesson, view: CircuitView | undefined): StageView {
  if (!isCircuitLesson(lesson)) return lesson.view ?? 'bench';
  if (view === 'breadboard') return 'bench';
  return wiringOf(lesson, view) ? 'direct' : 'board';
}

export function partsOf(lesson: Lesson, view: CircuitView | undefined): PartInfo[] {
  if (!isCircuitLesson(lesson)) return lesson.parts ?? [BOARD];
  const shown = view ?? 'module';
  const devices = Object.entries(lesson.circuit).flatMap(([id, spec]): PartInfo[] => {
    const { card, intro } = spec.footprint(shown);
    return card ? [{ id, ...card, detail: intro || undefined }] : [];
  });
  const stage = stageViewOf(lesson, view);
  const usesBoardLed = lesson.code?.includes('LED_BUILTIN');
  if (stage === 'board') return usesBoardLed ? [BOARD, BOARD_PARTS.led, ...devices] : [BOARD, ...devices];
  return stage === 'bench' ? [BOARD, BREADBOARD, ...devices] : [BOARD, ...devices];
}
