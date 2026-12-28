export class SimClock {
  now = 0;
  frame = 0;

  reset(): void {
    this.now = 0;
    this.frame = 0;
  }
}
