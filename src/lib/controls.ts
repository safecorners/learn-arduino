import type { CircuitView } from '../circuit/types';
import { defaults, isVisible, type Lesson, type Param, type Values } from '../lessons/types';

/** 실험 값이 놓이는 자리 */
export interface Controls {
  /** 부품 id → 그 부품의 조작 카드에 놓이는 값: 그 부품만 조작하는 값(on)이 먼저, 그 부품과 짝인 스케치 값(pair)이 뒤 */
  byPart: Record<string, Param[]>;
  /** 수업 패널의 "스케치 값": 스케치를 바꾸는 값. 부품과 짝인 값은 여기에도, 그 부품의 조작 카드에도 있어요. */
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

/** 이 값과 짝인 부품 가운데 3D 화면에 있는 첫 부품. 짝이 없거나 화면에 없으면 undefined예요. */
export function pairedPart(param: Param, partIds: readonly string[] | null): string | undefined {
  if (param.pair === undefined || !partIds) return undefined;
  const wanted = typeof param.pair === 'string' ? [param.pair] : param.pair;
  return wanted.find((id) => partIds.includes(id));
}

/**
 * 지금 보이는 실험 값을 자리별로 나눠요.
 * - 부품을 조작하는 값(on)은 그 부품이 3D 화면에 있으면 조작 카드로 가요.
 * - 측정 기록의 기준값이 스케치에 들어가지 않으면 측정 기록 안에 놓여요.
 * - 나머지는 스케치 값이에요. 부품이 화면에 없을 때(3D를 못 띄웠을 때)도 값을 잃지 않게 여기로 와요.
 * - 스케치 값 가운데 부품과 짝인 값(pair)은 그 부품이 화면에 있으면 조작 카드에도 놓여요. 값은 하나이고 조절기만 둘이에요.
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
  /** 부품과 짝인 값. 그 부품만 조작하는 값 뒤에 놓으려고 따로 모아요. */
  const paired: [part: string, param: Param][] = [];
  for (const param of lesson.params) {
    if (!isVisible(param, values, view)) continue;
    if (param.on && partIds?.includes(param.on)) {
      (controls.byPart[param.on] ??= []).push(param);
      continue;
    }
    if (param.key === thresholdKey && !inSketch(lesson, param.key)) controls.measure.push(param);
    else controls.sketch.push(param);
    const part = pairedPart(param, partIds);
    if (part) paired.push([part, param]);
  }
  for (const [part, param] of paired) (controls.byPart[part] ??= []).push(param);
  return controls;
}

/**
 * 수업 패널의 "기본값"이 되돌리는 값: 조작 카드에만 있는 값을 뺀 모두예요.
 * 부품과 짝인 스케치 값, 측정 기록의 기준값, 지금 보이지 않는 값도 들어가요.
 */
export function panelKeys(lesson: Lesson, controls: Controls): string[] {
  const inPanel = new Set([...controls.sketch, ...controls.measure].map((param) => param.key));
  const cardOnly = new Set(
    Object.values(controls.byPart)
      .flat()
      .map((param) => param.key)
      .filter((key) => !inPanel.has(key)),
  );
  return lesson.params.filter((param) => !cardOnly.has(param.key)).map((param) => param.key);
}

/** 값을 바꾼 곳: 수업 패널의 조절기(3D에서 끈 값도 여기), 3D 화면 위 조작 카드의 조절기 */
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

/**
 * 적어 준 값만 기본값으로 되돌린 새 값을 돌려줘요.
 * 먼저 모두 기본값으로 바꾼 뒤에 맞물린 값(constrain)을 고쳐요. 하나씩 되돌리면서 고치면 아직 되돌리지 않은
 * 값에 맞추느라 방금 되돌린 값이 다시 밀려요 (시간 띠: 지금 시각을 되돌렸는데 옛 켠 시각에 맞춰 도로 올라감).
 * 되돌린 값은 기본값 그대로이고, 되돌리지 않은 값이 그것과 어긋나면 그쪽이 따라와요.
 */
export function resetValues(lesson: Lesson, values: Values, keys: readonly string[]): Values {
  const base = defaults(lesson);
  const next = { ...values };
  for (const key of keys) next[key] = base[key];
  for (const key of keys) lesson.constrain?.(next, key);
  return next;
}
