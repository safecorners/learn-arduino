import { useSyncExternalStore } from 'react';
import type { CircuitView } from '@/circuit/types';
import type { Values } from '@/lessons/types';
import type { LabelMode } from './labels';
import type { Layout } from './layout';
import type { CheckState } from './progress';

const PREFIX = 'arduino-lab:';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 저장 공간이 없거나 막혀 있어도 앱은 계속 동작해요.
  }
}

/** localStorage에 남기는 값. 서버에서 그릴 때는 fallback을 써서 화면이 어긋나지 않게 해요. */
export interface PersistentStore<T> {
  get(): T;
  getServer(): T;
  set(value: T): void;
  subscribe(listener: () => void): () => void;
}

/** saveDelay(ms): 슬라이더처럼 연달아 바뀌는 값은 마지막 값만 저장해요. */
function createPersistentStore<T>(key: string, fallback: T, saveDelay = 0): PersistentStore<T> {
  let cached: { value: T } | null = null; // 처음 읽을 때 한 번만 localStorage를 열어요.
  let timer = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => (cached ??= { value: read(key, fallback) }).value,
    getServer: () => fallback,
    set(value) {
      cached = { value };
      clearTimeout(timer);
      if (saveDelay) timer = window.setTimeout(() => write(key, value), saveDelay);
      else write(key, value);
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** 수업마다 사용자가 바꿔 둔 실험 값 */
export const savedValues = createPersistentStore<Record<string, Values>>('values', {}, 400);
/** 한 번이라도 실행해 본 수업의 id */
export const doneLessons = createPersistentStore<string[]>('done', []);
/** 수업마다 체크해 둔 확인 항목의 id */
export const savedChecks = createPersistentStore<CheckState>('checks', {});
/** 고른 회로 보기(모듈, 브레드보드). 모든 수업이 함께 써요. 고른 적이 없으면 수업의 기본 보기를 써요. */
export const savedView = createPersistentStore<CircuitView | null>('view', null);
/**
 * 수업 목록과 수업 패널을 접었는지, 실행 기록의 높이. 고친 적이 없으면 null이에요.
 * 읽을 때는 layoutOf()를 거쳐요 (일부만 저장되어 있어도 되게).
 */
export const savedLayout = createPersistentStore<Partial<Layout> | null>('layout', null);

/** 3D 화면의 이름표 표시(부품, 배선, 숨김). 모든 수업이 함께 써요. 읽을 때는 labelsOf()를 거쳐요. */
export const savedLabels = createPersistentStore<LabelMode | null>('labels', null);

/** 점퍼선의 전류 흐름(구슬과 신호 꼬리표)을 보여 줄지. 모든 수업이 함께 써요. 고른 적이 없으면 null이고, 읽을 때는 flowOf()를 거쳐요. */
export const savedFlow = createPersistentStore<boolean | null>('flow', null);

/** 전류 흐름을 보여 줄지: 끈 적이 없으면(처음이거나 저장된 값이 깨졌으면) 켜져 있어요. */
export function flowOf(saved: unknown): boolean {
  return saved !== false;
}

export function usePersistent<T>(store: PersistentStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.getServer);
}
