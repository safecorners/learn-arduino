/** 한 상황에서 읽은 값: 횟수와 범위 */
export interface Range {
  count: number;
  min: number;
  max: number;
}

/** 측정 기록: 상황 id → 읽은 값 */
export type MeasureRecord = Readonly<Record<string, Range>>;
export const NO_RECORD: MeasureRecord = {};

/** 한 상황을 이만큼은 읽어야 범위로 쳐요 (원본의 "3번 이상 기록"). */
export const ENOUGH = 3;

/** 읽은 값 하나를 그 상황의 줄에 더해요. */
export function addSample(record: MeasureRecord, row: string, value: number): MeasureRecord {
  const now = record[row];
  const next: Range = now
    ? { count: now.count + 1, min: Math.min(now.min, value), max: Math.max(now.max, value) }
    : { count: 1, min: value, max: value };
  return { ...record, [row]: next };
}

/**
 * 기준값이 두 상황의 범위 사이에 있는지.
 * - need: 아직 덜 읽은 상황이 있어요 (rows: 더 읽어야 하는 상황).
 * - overlap: 두 범위가 겹쳐서 사이가 없어요.
 * - between / outside: 기준값이 low보다 크고 high보다 작은지.
 */
export type Verdict =
  | { kind: 'need'; rows: string[] }
  | { kind: 'overlap' }
  | { kind: 'between' | 'outside'; low: number; high: number };

export function judge(record: MeasureRecord, between: readonly [string, string], threshold: number): Verdict {
  const missing = between.filter((row) => (record[row]?.count ?? 0) < ENOUGH);
  if (missing.length) return { kind: 'need', rows: missing };
  const [a, b] = between.map((row) => record[row]);
  const [lower, upper] = a.min <= b.min ? [a, b] : [b, a];
  if (lower.max >= upper.min) return { kind: 'overlap' };
  const low = lower.max;
  const high = upper.min;
  return { kind: threshold > low && threshold < high ? 'between' : 'outside', low, high };
}
