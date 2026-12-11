/**
 * 스케치가 보는 시계예요. now는 지금 실행 중인 코드의 시각(ms)이에요.
 * 화면의 프레임 시간과 따로 가서, 테스트에서는 원하는 만큼 빨리 돌릴 수 있어요.
 */
export class SimClock {
  now = 0;
  /**
   * 화면이 그린 데까지 흐른 시각(ms). 코드는 이 시각까지 실행돼 있어요.
   */
  frame = 0;

  reset(): void {
    this.now = 0;
    this.frame = 0;
  }
}
