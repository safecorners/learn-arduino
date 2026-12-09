/**
 * 씨앗이 정해진 난수(mulberry32)예요. 0 이상 1 미만의 수를 차례로 돌려줘요.
 * 같은 씨앗이면 늘 같은 순서라서, 센서값의 흔들림이나 접점 튐을 테스트에서도 똑같이 볼 수 있어요.
 */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
