/** 시뮬레이션 시간(ms)에 맞춰 작업을 예약하고 실행해요. */
export class Timeline {
  private queue: { at: number; fn: () => void }[] = [];

  at(time: number, fn: () => void): void {
    this.queue.push({ at: time, fn });
    this.queue.sort((a, b) => a.at - b.at);
  }

  run(now: number): void {
    while (this.queue.length && this.queue[0].at <= now) {
      this.queue.shift()!.fn();
    }
  }

  clear(): void {
    this.queue = [];
  }
}
