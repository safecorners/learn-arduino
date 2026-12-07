import type { WireInfo, Wiring } from '../lessons/types';

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** 보드에 적힌 대로 핀 이름을 보여 줘요: D9 → 9번 핀, GND.2 → GND */
export function pinLabel(pin: string): string {
  const name = pin.replace(/\.\d+$/, '');
  const digital = name.match(/^D(\d+)$/);
  return digital ? `${digital[1]}번 핀` : name;
}

/**
 * 수업의 배선 정보(핀 배치)를 그려요.
 * 줄에 마우스를 올리거나 누르면 onPoint로 그 전선을 알려 줘서 3D 화면에서 핀을 가리켜요.
 */
export class WiringPanel {
  private wires: WireInfo[] = [];
  private hovered: number | null = null;
  private selected: number | null = null;

  constructor(
    private root: HTMLElement,
    private onPoint: (wire: WireInfo | null) => void,
  ) {}

  render(wiring: Wiring | undefined): void {
    this.wires = wiring?.wires ?? [];
    this.reset();
    if (!wiring) {
      this.root.replaceChildren();
      return;
    }

    const rows = wiring.wires
      .map(
        (w, i) => `<li>
          <button type="button" class="wire" data-index="${i}" aria-pressed="false" style="--wire: ${w.color}">
            <span class="wire-pin">${escape(pinLabel(w.pin))}</span>
            <span class="wire-line" aria-hidden="true"></span>
            <span class="wire-to">${escape(w.to)}</span>
            <span class="wire-note"><b>${escape(w.colorName)} 선</b> ${escape(w.note)}</span>
          </button>
        </li>`,
      )
      .join('');
    const c = wiring.connector;
    const connector = c
      ? `<figure class="connector">
          <figcaption>${escape(c.title)}</figcaption>
          <div class="plug" role="img" aria-label="왼쪽부터 ${escape(c.pins.map((p) => p.label).join(', '))}">
            ${c.pins
              .map(
                (p) => `<span class="plug-pin" style="--wire: ${p.color}">
                  <i class="plug-wire"></i><i class="plug-hole"></i><span class="plug-label">${escape(p.label)}</span>
                </span>`,
              )
              .join('')}
          </div>
          <p>${escape(c.caption)}</p>
        </figure>`
      : '';
    this.root.innerHTML = `<p class="wiring-intro">${escape(wiring.intro)}</p>
      <ul class="wires" aria-label="전선 목록">${rows}</ul>
      <p class="wiring-hint">줄을 누르면 3D 화면에서 그 핀을 가리켜요.</p>
      ${connector}`;

    for (const button of this.root.querySelectorAll<HTMLButtonElement>('.wire')) {
      const i = Number(button.dataset.index);
      const hover = (on: boolean) => () => {
        this.hovered = on ? i : this.hovered === i ? null : this.hovered;
        this.update();
      };
      button.addEventListener('pointerenter', hover(true));
      button.addEventListener('pointerleave', hover(false));
      button.addEventListener('focus', hover(true));
      button.addEventListener('blur', hover(false));
      button.addEventListener('click', () => {
        this.selected = this.selected === i ? null : i;
        this.update();
      });
    }
  }

  /** 고른 줄을 풀고 3D 표시를 지워요 (탭이나 수업이 바뀔 때). */
  reset(): void {
    this.hovered = this.selected = null;
    this.update();
  }

  private update(): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('.wire')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.index) === this.selected));
    }
    const i = this.hovered ?? this.selected;
    this.onPoint(i === null ? null : (this.wires[i] ?? null));
  }
}
