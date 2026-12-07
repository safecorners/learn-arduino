import type { PinMode } from '../lessons/types';
import type { RunState } from '../sim/runner';

const MAX_LINES = 60;

export class SerialMonitor {
  constructor(
    private lines: HTMLElement,
    private status: HTMLElement,
  ) {}

  log(text: string): void {
    const div = document.createElement('div');
    div.textContent = text;
    this.lines.append(div);
    while (this.lines.children.length > MAX_LINES) this.lines.firstChild?.remove();
    this.lines.scrollTop = this.lines.scrollHeight;
  }

  clear(): void {
    this.lines.replaceChildren();
  }

  setState(state: RunState): void {
    this.status.textContent = { idle: '대기', uploading: '업로드 중', running: '실행 중' }[state];
    this.status.dataset.state = state;
  }
}

/** 3D 화면 위에 핀 상태를 보여 줘요. */
export class PinReadout {
  private rows = new Map<string, HTMLElement>();

  constructor(private root: HTMLElement) {}

  set(name: string, level: number, mode: PinMode): void {
    let row = this.rows.get(name);
    if (!row) {
      row = document.createElement('li');
      this.rows.set(name, row);
      this.root.append(row);
    }
    const text =
      mode === 'digital'
        ? level ? 'HIGH' : 'LOW'
        : mode === 'pwm'
          ? `PWM ${Math.round(level * 255)}`
          : mode === 'servo'
            ? // Servo 라이브러리의 펄스 길이: 0° = 0.544ms, 180° = 2.4ms
              `${Math.round(level * 180)}° · ${(0.544 + level * 1.856).toFixed(2)} ms`
            : `${(level * 5).toFixed(2)} V`;
    row.innerHTML = `<b>${name}</b><span class="meter"><i style="width:${(level * 100).toFixed(1)}%"></i></span><span>${text}</span>`;
    row.dataset.on = String(level > 0);
    row.dataset.mode = mode;
  }

  clear(): void {
    this.rows.clear();
    this.root.replaceChildren();
  }
}
