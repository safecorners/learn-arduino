import type { Rig, SimIO } from '../lessons/types';

export type RunState = 'idle' | 'uploading' | 'running';

interface RunnerHooks {
  onState(state: RunState): void;
  onClear(): void;
  onStarted(): void;
}

/** idle → uploading → running 상태 머신. 업로드는 연출이고, 실제 동작은 Rig가 만들어요. */
export class Runner {
  state: RunState = 'idle';
  private rig: Rig | null = null;
  private timers: number[] = [];

  constructor(
    private io: SimIO,
    private hooks: RunnerHooks,
  ) {}

  setRig(rig: Rig | null): void {
    this.stop();
    this.rig = rig;
  }

  toggle(): void {
    if (this.state === 'idle') this.run();
    else this.stop();
  }

  run(): void {
    if (this.state !== 'idle' || !this.rig) return;
    this.setState('uploading');
    this.hooks.onClear();
    this.io.log('스케치 컴파일 중…');
    this.later(450, () => this.io.log('보드에 업로드 중…'));
    this.later(1000, () => {
      this.io.log('업로드 완료.');
      this.setState('running');
      this.rig?.start(this.io);
      this.hooks.onStarted();
    });
  }

  stop(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (this.state === 'running') this.rig?.stop();
    if (this.state !== 'idle') this.setState('idle');
    this.io.highlight(null);
  }

  tick(now: number, dt: number): void {
    if (this.state === 'running') this.rig?.update(now, dt);
    else this.rig?.idle?.(dt);
  }

  private later(ms: number, fn: () => void): void {
    this.timers.push(window.setTimeout(fn, ms));
  }

  private setState(state: RunState): void {
    this.state = state;
    this.hooks.onState(state);
  }
}
