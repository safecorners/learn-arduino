import './style.css';
import { lessons } from './lessons';
import { defaults, type Lesson, type Rig, type SimIO, type Value, type Values } from './lessons/types';
import { Stage } from './scene/stage';
import { Runner } from './sim/runner';
import { load, save } from './store';
import { CodePanel, sketchSource } from './ui/codePanel';
import { PinReadout, SerialMonitor } from './ui/monitor';
import { ParamPanel } from './ui/params';
import { pinLabel, WiringPanel } from './ui/wiring';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const stage = new Stage($<HTMLCanvasElement>('scene'));
const serial = new SerialMonitor($('serial-lines'), $('serial-status'));
const pins = new PinReadout($('pin-readout'));
const params = new ParamPanel($('param-list'), (key, value) => setValue(key, value));
const code = new CodePanel($('code'), (key) => params.focus(key));
// 배선 표에서 고른 전선의 보드 핀을 3D 화면에서 가리켜요.
const wiring = new WiringPanel($('panel-wiring'), (wire) => stage.markPin(wire?.pin ?? null, wire ? pinLabel(wire.pin) : ''));

let txTimer = 0;
const io: SimIO = {
  log(line) {
    serial.log(line);
    // 시리얼로 보낼 때 보드의 TX LED가 깜빡여요.
    stage.board.led('TX').setLevel(1);
    clearTimeout(txTimer);
    txTimer = window.setTimeout(() => stage.board.led('TX').setLevel(0), 40);
  },
  highlight: (snippet, nth) => code.highlight(snippet, nth),
  pin(name, level, mode) {
    pins.set(name, level, mode);
    // 보드의 L LED는 13번 핀과 연결되어 있어요.
    if (name === 'D13') stage.board.led('L').setLevel(level);
  },
};

const runBtn = $<HTMLButtonElement>('run-sketch');
const runner = new Runner(io, {
  onState(state) {
    serial.setState(state);
    runBtn.textContent = state === 'idle' ? '▶ 실행' : '■ 멈춤';
    runBtn.classList.toggle('is-running', state !== 'idle');
    if (state === 'idle') {
      pins.clear();
      stage.board.led('L').setLevel(0);
    }
  },
  onClear: () => serial.clear(),
  onStarted: () => markDone(current.id),
});
stage.setTick((now, dt) => runner.tick(now, dt));

// ───────── 상태 ─────────

const savedValues = load<Record<string, Values>>('values', {});
const done = new Set(load<string[]>('done', []));
let current: Lesson = lessons[0];
let values: Values = {};
let rig: Rig | null = null;
let saveTimer = 0;

function open(id: string): void {
  const lesson = lessons.find((l) => l.id === id) ?? lessons[0];
  runner.setRig(null);
  rig?.dispose();
  stage.clearLesson();
  stage.setView(lesson.view ?? 'bench');

  current = lesson;
  values = { ...defaults(lesson), ...savedValues[lesson.id] };
  rig = lesson.mount(stage, values);
  runner.setRig(rig);

  $('lesson-title').textContent = `${lessons.indexOf(lesson) + 1}. ${lesson.title}`;
  $('lesson-summary').textContent = lesson.summary;
  $('lesson-tips').innerHTML = lesson.tips.map((t) => `<li>${t}</li>`).join('');
  // 배선이 없는 수업(보드만 쓰는 수업)은 탭을 숨겨요.
  $('info-tabs').hidden = !lesson.wiring;
  wiring.render(lesson.wiring);
  selectTab('tab-overview');
  $('panel').scrollTop = 0; // 이전 수업에서 내려 둔 위치를 되돌려요.
  params.render(lesson, values);
  code.render(lesson, values);
  serial.clear();
  pins.clear();
  renderLessonList();
  if (location.hash !== `#${lesson.id}`) history.replaceState(null, '', `#${lesson.id}`);
}

function setValue(key: string, value: Value): void {
  values = { ...values, [key]: value };
  current.constrain?.(values, key);
  savedValues[current.id] = values;
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => save('values', savedValues), 400);

  rig?.setValues(values, key);
  code.render(current, values, key);
  // 슬라이더를 끄는 도중에는 다시 그리지 않고, 맞물려 바뀐 값만 고쳐요. 선택이 바뀌면 보일 항목이 달라질 수 있어요.
  if (current.params.find((p) => p.key === key)?.type === 'range') params.sync(values);
  else params.render(current, values);
}

// ───────── 수업 정보 탭 (개요 / 배선) ─────────

const tabs = [...document.querySelectorAll<HTMLButtonElement>('#info-tabs [role="tab"]')];

function selectTab(id: string): void {
  for (const tab of tabs) {
    const selected = tab.id === id;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')!).hidden = !selected;
  }
  // 배선 탭을 떠나면 3D 화면의 핀 표시도 지워요.
  if (id !== 'tab-wiring') wiring.reset();
}

/**
 * 실행하면 실행 중인 코드 줄이 보이도록 오른쪽 패널을 내려요.
 * 값을 계속 바꿀 수 있게 "실험 값"은 화면에 남기고, 위로는 올리지 않아요.
 */
function revealSketch(): void {
  const panel = $('panel');
  const view = panel.getBoundingClientRect();
  const hidden = $('sketch').getBoundingClientRect().bottom - view.bottom;
  const room = $('params').getBoundingClientRect().top - view.top;
  const top = Math.min(hidden, room);
  if (top <= 0) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  panel.scrollBy({ top, behavior: calm ? 'auto' : 'smooth' });
}

function markDone(id: string): void {
  if (done.has(id)) return;
  done.add(id);
  save('done', [...done]);
  renderLessonList();
}

function renderLessonList(): void {
  $('lesson-list').innerHTML = lessons
    .map(
      (l, i) => `<li>
        <button type="button" data-lesson="${l.id}" aria-current="${l === current}" class="${done.has(l.id) ? 'is-done' : ''}">
          <span class="num">${done.has(l.id) ? '✓' : i + 1}</span>${l.title}
        </button>
      </li>`,
    )
    .join('');
  // 좁은 화면에서는 목록을 옆으로 밀어 보니까, 지금 수업이 보이는 곳까지 옮겨요.
  const list = $('lesson-list');
  const item = list.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
  if (item && list.scrollWidth > list.clientWidth) {
    list.scrollLeft = item.offsetLeft - list.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
  }
  const total = lessons.length;
  $('progress-text').textContent = `${done.size}/${total}`;
  $('progress-fill').style.width = `${(done.size / total) * 100}%`;
  const bar = $('progress-bar');
  bar.setAttribute('aria-valuemax', String(total));
  bar.setAttribute('aria-valuenow', String(done.size));
}

function step(delta: number): void {
  const i = lessons.indexOf(current);
  const next = lessons[(i + delta + lessons.length) % lessons.length];
  location.hash = next.id;
}

// ───────── 이벤트 ─────────

$('lesson-list').addEventListener('click', (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>('[data-lesson]')?.dataset.lesson;
  if (id) location.hash = id;
});
$('prev-lesson').addEventListener('click', () => step(-1));
$('next-lesson').addEventListener('click', () => step(1));
runBtn.addEventListener('click', () => {
  runner.toggle();
  if (runner.state !== 'idle') revealSketch();
});
$('info-tabs').addEventListener('click', (e) => {
  const tab = (e.target as HTMLElement).closest<HTMLElement>('[role="tab"]');
  if (tab) selectTab(tab.id);
});
$('info-tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
  selectTab(next.id);
  next.focus();
  e.preventDefault();
});
$('reset-view').addEventListener('click', () => stage.resetView());
$('reset-values').addEventListener('click', () => {
  delete savedValues[current.id];
  save('values', savedValues);
  values = defaults(current);
  rig?.setValues(values);
  params.render(current, values);
  code.render(current, values);
});
$('copy-code').addEventListener('click', async (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  try {
    await navigator.clipboard.writeText(sketchSource(current, values));
    btn.textContent = '복사됨';
  } catch {
    btn.textContent = '복사 실패';
  }
  setTimeout(() => (btn.textContent = '복사'), 1200);
});
window.addEventListener('hashchange', () => open(location.hash.slice(1)));
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
  if (e.key === 'r' || e.key === 'R') stage.resetView();
});

open(location.hash.slice(1));
