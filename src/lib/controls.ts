import type { CircuitView } from '../circuit/types';
import { isVisible, type Lesson, type Param, type Values } from '../lessons/types';

/** 실험 값이 놓이는 자리 */
export interface Controls {
  /** 부품 id → 그 부품의 조작 카드에 놓이는 값 */
  byPart: Record<string, Param[]>;
  /** 수업 패널의 "스케치 값": 스케치를 바꾸는 값 */
  sketch: Param[];
  /** 측정 기록 안에 놓이는 값: 스케치에는 없는 기준값 */
  measure: Param[];
}

/** 이 값이 스케치(코드 템플릿이나 선택지의 코드 조각)에 들어가는지 */
function inSketch(lesson: Lesson, key: string): boolean {
  const slot = `{{${key}}}`;
  if (lesson.code?.includes(slot)) return true;
  return lesson.params.some((p) => p.type === 'choice' && p.options.some((o) => o.code?.includes(slot)));
}

/**
 * 지금 보이는 실험 값을 자리별로 나눠요.
 * - 부품을 조작하는 값(on)은 그 부품이 3D 화면에 있으면 조작 카드로 가요.
 * - 측정 기록의 기준값이 스케치에 들어가지 않으면 측정 기록 안에 놓여요.
 * - 나머지는 스케치 값이에요. 부품이 화면에 없을 때(3D를 못 띄웠을 때)도 값을 잃지 않게 여기로 와요.
 *
 * partIds: 3D 화면에 있는 부품의 id. 3D 화면이 없으면 null이에요.
 */
export function routeParams(
  lesson: Lesson,
  values: Values,
  view: CircuitView | undefined,
  partIds: readonly string[] | null,
): Controls {
  const controls: Controls = { byPart: {}, sketch: [], measure: [] };
  const thresholdKey = lesson.measure?.threshold?.key;
  for (const param of lesson.params) {
    if (!isVisible(param, values, view)) continue;
    if (param.on && partIds?.includes(param.on)) {
      (controls.byPart[param.on] ??= []).push(param);
    } else if (param.key === thresholdKey && !inSketch(lesson, param.key)) {
      controls.measure.push(param);
    } else {
      controls.sketch.push(param);
    }
  }
  return controls;
}
