import { isVisible, type Lesson, type Value, type Values } from '../lessons/types';

/** 수업의 파라미터를 슬라이더, 스위치, 선택 버튼으로 그려요. */
export class ParamPanel {
  private lesson: Lesson | null = null;
  /** 슬라이더마다 값 표시를 고치는 함수 */
  private ranges = new Map<string, (value: number) => void>();

  constructor(
    private root: HTMLElement,
    private onChange: (key: string, value: Value) => void,
  ) {}

  render(lesson: Lesson, values: Values): void {
    this.lesson = lesson;
    this.ranges.clear();
    this.root.replaceChildren();
    for (const p of lesson.params) {
      if (!isVisible(p, values)) continue;
      const row = document.createElement('div');
      row.className = 'param-row';
      row.dataset.param = p.key;
      const id = `param-${p.key}`;

      if (p.type === 'range') {
        const out = document.createElement('output');
        out.htmlFor = id;
        const show = (v: number) => (out.textContent = p.unit ? `${v} ${p.unit}` : String(v));
        show(Number(values[p.key]));
        row.innerHTML = `<label for="${id}">${p.label}</label>`;
        row.append(out);
        const input = document.createElement('input');
        Object.assign(input, { type: 'range', id, min: String(p.min), max: String(p.max), step: String(p.step) });
        input.value = String(values[p.key]);
        input.addEventListener('input', () => {
          show(Number(input.value));
          this.onChange(p.key, Number(input.value));
        });
        row.append(input);
        this.ranges.set(p.key, (v) => {
          if (Number(input.value) === v) return;
          input.value = String(v);
          show(v);
        });
      } else if (p.type === 'toggle') {
        row.innerHTML = `<label class="switch"><input type="checkbox" id="${id}"><span>${p.label}</span></label>`;
        const input = row.querySelector('input')!;
        input.checked = Boolean(values[p.key]);
        input.addEventListener('change', () => this.onChange(p.key, input.checked));
      } else {
        const legend = document.createElement('span');
        legend.className = 'param-label';
        legend.id = id;
        legend.textContent = p.label;
        const group = document.createElement('div');
        group.className = 'segmented';
        group.setAttribute('role', 'radiogroup');
        group.setAttribute('aria-labelledby', id);
        const note = document.createElement('p');
        note.className = 'param-note';
        for (const o of p.options) {
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'radio');
          const selected = values[p.key] === o.value;
          b.setAttribute('aria-checked', String(selected));
          if (o.color) b.style.setProperty('--swatch', o.color);
          b.textContent = o.label;
          b.addEventListener('click', () => this.onChange(p.key, o.value));
          group.append(b);
          if (selected && o.note) note.textContent = o.note;
        }
        row.append(legend, group);
        if (note.textContent) row.append(note);
      }
      this.root.append(row);
    }
  }

  /**
   * 슬라이더를 끄는 도중에 맞물린 다른 값이 바뀌면 그 슬라이더만 고쳐요.
   * 전체를 다시 그리면 끌던 슬라이더를 놓치기 때문이에요.
   */
  sync(values: Values): void {
    for (const [key, set] of this.ranges) set(Number(values[key]));
  }

  /** 코드의 값 버튼을 누르면 해당 조절기로 이동해요. */
  focus(key: string): void {
    const row = this.root.querySelector<HTMLElement>(`.param-row[data-param="${key}"]`);
    if (!row || !this.lesson) return;
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    row.querySelector<HTMLElement>('input, button')?.focus();
    row.classList.remove('is-pulse');
    void row.offsetWidth;
    row.classList.add('is-pulse');
  }
}
