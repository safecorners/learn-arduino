import type { CircuitView } from '../circuit/types';
import { defaults, isVisible, type Lesson, type Param, type Values } from '../lessons/types';

export interface Controls {
  byPart: Record<string, Param[]>;
  sketch: Param[];
}

export function pairedPart(param: Param, stagePartIds: readonly string[] | null): string | undefined {
  if (param.pair === undefined || !stagePartIds) return undefined;
  const wanted = typeof param.pair === 'string' ? [param.pair] : param.pair;
  return wanted.find((id) => stagePartIds.includes(id));
}

export function routeParams(lesson: Lesson, view: CircuitView | undefined, stagePartIds: readonly string[] | null): Controls {
  const controls: Controls = { byPart: {}, sketch: [] };
  const paired: [part: string, param: Param][] = [];
  for (const param of lesson.params) {
    if (!isVisible(param, view)) continue;
    if (param.on && stagePartIds?.includes(param.on)) {
      (controls.byPart[param.on] ??= []).push(param);
      continue;
    }
    const part = pairedPart(param, stagePartIds);
    if (part) paired.push([part, param]);
    else controls.sketch.push(param);
  }
  for (const [part, param] of paired) (controls.byPart[part] ??= []).push(param);
  return controls;
}

export function panelKeys(lesson: Lesson, controls: Controls): string[] {
  const inCards = new Set(
    Object.values(controls.byPart)
      .flat()
      .map((param) => param.key),
  );
  return lesson.params.filter((param) => !inCards.has(param.key)).map((param) => param.key);
}

export type ChangedFrom = 'panel' | 'card';

export function followsChange(from: ChangedFrom, codeHasOwnScroller: boolean): boolean {
  return from === 'panel' || codeHasOwnScroller;
}

export function resetValues(lesson: Lesson, values: Values, keys: readonly string[]): Values {
  const base = defaults(lesson);
  const next = { ...values };
  for (const key of keys) next[key] = base[key];
  return next;
}
