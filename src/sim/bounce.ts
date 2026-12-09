/**
 * 접점 튐이에요. 기계식 버튼은 접점이 닿거나 떨어지는 짧은 순간에 값이 몇 번 오가요.
 *
 * 버튼을 누르거나 뗀 뒤 값이 뒤집히는 시각들(ms, 오름차순)을 돌려줘요.
 * 한 번 튀면 두 번 뒤집혀서(새 값 → 옛 값 → 새 값), 다 지나면 새 값에 머물러요.
 * 시각은 1ms 단위이고 모두 windowMs 안이에요. windowMs가 2보다 작으면 튀지 않아요.
 */
export function bounceTrain(windowMs: number, bounces: number, random: () => number): number[] {
  const room = Math.max(0, Math.floor(windowMs));
  const flips = Math.min(Math.max(0, Math.floor(bounces)), Math.floor(room / 2)) * 2;
  const times = new Set<number>();
  while (times.size < flips) times.add(1 + Math.floor(random() * room));
  return [...times].sort((a, b) => a - b);
}

/** 누르거나 뗀 뒤 elapsed(ms)가 지났을 때, 값이 옛 값으로 튀어 있는지 */
export function bouncedBack(train: readonly number[], elapsed: number): boolean {
  return train.filter((at) => at <= elapsed).length % 2 === 1;
}
