import type { CircuitView } from '../circuit/types';
import { defaults, isVisible, type Lesson, type Param, type Values } from '../lessons/types';

/** 실험 값이 놓이는 자리 */
export interface Controls {
  /** 부품 id → 그 부품의 조작 카드에 놓이는 값: 그 부품만 조작하는 값(on)이 먼저, 그 부품과 짝인 스케치 값(pair)이 뒤 */
  byPart: Record<string, Param[]>;
  /** 놓일 조작 카드가 없어서 수업 패널에 남는 값. 3D 화면이 없거나, 값이 가리키는 부품이 그 화면에 없을 때예요. */
  sketch: Param[];
}

/** 이 값과 짝인 부품 가운데 3D 화면에 있는 첫 부품. 짝이 없거나 화면에 없으면 undefined예요. */
export function pairedPart(param: Param, partIds: readonly string[] | null): string | undefined {
  if (param.pair === undefined || !partIds) return undefined;
  const wanted = typeof param.pair === 'string' ? [param.pair] : param.pair;
  return wanted.find((id) => partIds.includes(id));
}

/**
 * 지금 보이는 실험 값을 자리별로 나눠요. 값 하나의 조절기는 한 곳에만 있어요.
 * - 부품을 조작하는 값(on)은 그 부품의 조작 카드로 가요.
 * - 부품과 짝인 스케치 값(pair)은 짝인 부품 가운데 화면에 있는 첫 부품의 조작 카드로 가요.
 * - 놓일 카드가 없는 값(3D를 못 띄웠거나, 가리킨 부품이 화면에 없음)만 잃지 않게 수업 패널에 남겨요.
 *
 * partIds: 3D 화면에 있는 부품의 id. 3D 화면이 없으면 null이에요.
 */
export function routeParams(lesson: Lesson, view: CircuitView | undefined, partIds: readonly string[] | null): Controls {
  const controls: Controls = { byPart: {}, sketch: [] };
  /** 부품과 짝인 값. 그 부품만 조작하는 값 뒤에 놓으려고 따로 모아요. */
  const paired: [part: string, param: Param][] = [];
  for (const param of lesson.params) {
    if (!isVisible(param, view)) continue;
    if (param.on && partIds?.includes(param.on)) {
      (controls.byPart[param.on] ??= []).push(param);
      continue;
    }
    const part = pairedPart(param, partIds);
    if (part) paired.push([part, param]);
    else controls.sketch.push(param);
  }
  for (const [part, param] of paired) (controls.byPart[part] ??= []).push(param);
  return controls;
}

/**
 * 수업 패널의 "기본값"이 되돌리는 값: 조작 카드에 놓인 값을 뺀 모두예요. 지금 보이지 않는 값도 들어가요.
 * 이 단추는 패널에 남은 값(Controls.sketch)이 있을 때만 보여요.
 */
export function panelKeys(lesson: Lesson, controls: Controls): string[] {
  const inCards = new Set(
    Object.values(controls.byPart)
      .flat()
      .map((param) => param.key),
  );
  return lesson.params.filter((param) => !inCards.has(param.key)).map((param) => param.key);
}

/** 값을 바꾼 곳: 수업 패널의 조절기, 3D 화면 위 조작 카드의 조절기 */
export type ChangedFrom = 'panel' | 'card';

/**
 * 값을 바꿨을 때 바뀐 코드 줄이 보이는 곳까지 스크롤할지 정해요.
 * ownScroller: 코드가 페이지와 따로 스크롤되는 영역(넓은 배치의 수업 패널) 안에 있는지.
 * 조작 카드에서 바꿨는데 페이지가 통째로 스크롤되는 배치(좁은 화면)라면 옮기지 않아요.
 * 페이지가 코드 쪽으로 끌려가면 방금 만지던 카드와 3D 화면이 화면 밖으로 나가요.
 */
export function followsChange(from: ChangedFrom, ownScroller: boolean): boolean {
  return from === 'panel' || ownScroller;
}

/** 적어 준 값만 기본값으로 되돌린 새 값을 돌려줘요. */
export function resetValues(lesson: Lesson, values: Values, keys: readonly string[]): Values {
  const base = defaults(lesson);
  const next = { ...values };
  for (const key of keys) next[key] = base[key];
  return next;
}
