/** 능동부저 소리의 높이(Hz). 흔한 능동부저는 2~2.5kHz에서 울려요. */
export const BUZZER_HZ = 2300;
/** 소리의 크기 (0~1). 교실에서 여러 대가 함께 울려도 견딜 만하게 작게 둬요. */
export const VOLUME = 0.05;
/** 켜고 끌 때 음량을 바꾸는 시간(초). 바로 바꾸면 딸깍 소리가 나요. */
const RAMP = 0.005;

/** Speaker가 쓰는 Web Audio의 일부. 테스트에서는 가짜를 넣어요. */
export interface AudioOut {
  readonly currentTime: number;
  readonly state: string;
  resume(): Promise<void>;
  /** 소리의 크기를 t초부터 바꿔요. */
  ramp(volume: number, at: number, over: number): void;
}

/** 브라우저의 AudioContext로 사각파 하나를 늘 돌려 두고, 크기만 켜고 꺼요. */
function webAudio(): AudioOut | null {
  const Context = typeof window === 'undefined' ? undefined : window.AudioContext;
  if (!Context) return null;
  const ctx = new Context();
  const tone = ctx.createOscillator();
  tone.type = 'square';
  tone.frequency.value = BUZZER_HZ;
  // 사각파의 날카로운 배음을 조금 깎아요.
  const soften = ctx.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 5000;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  tone.connect(soften).connect(gain).connect(ctx.destination);
  tone.start();
  return {
    get currentTime() {
      return ctx.currentTime;
    },
    get state() {
      return ctx.state;
    },
    resume: () => ctx.resume(),
    ramp(volume, at, over) {
      gain.gain.cancelScheduledValues(at);
      gain.gain.setValueAtTime(gain.gain.value, at);
      gain.gain.linearRampToValueAtTime(volume, at + over);
    },
  };
}

/**
 * 화면의 스피커예요. 소리를 내는 곳(부저의 핀)이 하나라도 켜져 있고 음소거가 아니면 소리가 나요.
 * 브라우저는 사용자가 누르기 전에는 소리를 막아서, "실행"을 누를 때 unlock()으로 소리 장치를 깨워요.
 */
export class Speaker {
  private out: AudioOut | null = null;
  private readonly on = new Set<string>();
  private muted = false;
  private loud = false;

  constructor(private readonly open: () => AudioOut | null = webAudio) {}

  /** 지금 소리가 나야 하는지 */
  get audible(): boolean {
    return this.on.size > 0 && !this.muted;
  }

  /** 사용자가 누른 직후에 불러요. 소리 장치를 만들거나 깨워요. */
  unlock(): void {
    try {
      this.out ??= this.open();
      if (this.out && this.out.state === 'suspended') void this.out.resume().catch(() => {});
    } catch {
      // 소리를 낼 수 없는 브라우저여도 3D의 물결은 그대로 보여요.
      this.out = null;
    }
    this.apply();
  }

  /** source의 소리를 켜거나 꺼요. */
  set(source: string, on: boolean): void {
    if (on) this.on.add(source);
    else this.on.delete(source);
    this.apply();
  }

  /** 모든 소리를 꺼요 (멈춤, 수업 옮기기). */
  silence(): void {
    this.on.clear();
    this.apply();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.apply();
  }

  private apply(): void {
    const loud = this.audible;
    if (loud === this.loud || !this.out) {
      if (!this.out) this.loud = false;
      return;
    }
    this.loud = loud;
    this.out.ramp(loud ? VOLUME : 0, this.out.currentTime, RAMP);
  }
}

/** 앱 전체가 함께 쓰는 스피커 */
export const speaker = new Speaker();
