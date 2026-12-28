import { useSyncExternalStore } from 'react';
import type { CircuitView } from '@/circuit/types';
import type { Values } from '@/lessons/types';
import type { LabelMode } from './labels';
import type { Layout } from './layout';
import type { CheckState, LessonId } from './progress';

const PREFIX = 'arduino-lab:';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function tryWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {}
}

export interface PersistentStore<T> {
  get(): T;
  getServerSnapshot(): T;
  set(value: T): void;
  subscribe(listener: () => void): () => void;
}

function createPersistentStore<T>(key: string, fallback: T, saveDebounceMs = 0): PersistentStore<T> {
  let cached: { value: T } | null = null;
  let timer = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => (cached ??= { value: read(key, fallback) }).value,
    getServerSnapshot: () => fallback,
    set(value) {
      cached = { value };
      clearTimeout(timer);
      if (saveDebounceMs) timer = window.setTimeout(() => tryWrite(key, value), saveDebounceMs);
      else tryWrite(key, value);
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

export const savedValues = createPersistentStore<Record<LessonId, Values>>('values', {}, 400);
export const savedStartedLessons = createPersistentStore<LessonId[]>('done', []);
export const savedChecks = createPersistentStore<CheckState>('checks', {});
export const savedView = createPersistentStore<CircuitView | null>('view', null);
export const savedLayout = createPersistentStore<Partial<Layout> | null>('layout', null);

export const savedLabels = createPersistentStore<LabelMode | null>('labels', null);

export const savedFlow = createPersistentStore<boolean | null>('flow', null);

export function flowOf(saved: unknown): boolean {
  return saved !== false;
}

export function usePersistent<T>(store: PersistentStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
