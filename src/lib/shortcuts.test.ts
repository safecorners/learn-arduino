import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createShortcutHub, focusOf, NARROW_QUERY, shortcutOf, steerOf, type FocusTarget, type KeyInput, type Where } from './shortcuts';

const free: Where = { focus: 'none', pageScrolls: false };
const onControl: Where = { focus: 'control', pageScrolls: false };
const inScroller: Where = { focus: 'scroll', pageScrolls: false };
const inText: Where = { focus: 'text', pageScrolls: false };
const narrow: Where = { focus: 'none', pageScrolls: true };

/** 글자 키는 자판의 자리(code)와 찍히는 글자(key)를 함께 보내요. */
const letter = (ch: string) => ({ key: ch, code: `Key${ch.toUpperCase()}` });
/** 조절기와 스크롤에 쓰는 키: 방향키, Home, Space */
const NAVIGATION = [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home'];

describe('단축키: 수업 옮기기', () => {
  it('[는 이전 수업, ]는 다음 수업이에요', () => {
    expect(shortcutOf({ key: '[', code: 'BracketLeft' }, free)).toEqual({ type: 'lesson', step: -1 });
    expect(shortcutOf({ key: ']', code: 'BracketRight' }, free)).toEqual({ type: 'lesson', step: 1 });
  });

  it('숫자 키로는 옮기지 않아요', () => {
    for (const digit of '0123456789') expect(shortcutOf({ key: digit, code: `Digit${digit}` }, free)).toBeNull();
  });

  it('슬라이더나 단추에 초점이 있어도 들어요', () => {
    expect(shortcutOf({ key: ']' }, onControl)).toEqual({ type: 'lesson', step: 1 });
  });

  it('[ 와 ]를 AltGr이나 Option과 함께 쳐야 하는 자판에서도 들어요', () => {
    // 윈도우의 AltGr은 Ctrl+Alt로 와요.
    expect(shortcutOf({ key: '[', code: 'Digit8', ctrlKey: true, altKey: true }, free)).toEqual({ type: 'lesson', step: -1 });
    expect(shortcutOf({ key: ']', code: 'Digit6', altKey: true }, free)).toEqual({ type: 'lesson', step: 1 });
    // 스페인어 · 이탈리아어 자판은 [ 자리의 글쇠를 AltGr과 함께 눌러야 [가 찍혀요. 자리로는 가리지 않아요.
    expect(shortcutOf({ key: '[', code: 'BracketLeft', ctrlKey: true, altKey: true }, free)).toEqual({ type: 'lesson', step: -1 });
    expect(shortcutOf({ key: ']', code: 'BracketRight', ctrlKey: true, altKey: true }, free)).toEqual({ type: 'lesson', step: 1 });
    // Ctrl만, ⌘와 함께면 브라우저의 것이에요.
    expect(shortcutOf({ key: ']', ctrlKey: true }, free)).toBeNull();
    expect(shortcutOf({ key: ']', metaKey: true }, free)).toBeNull();
    expect(shortcutOf({ key: ']', altKey: true, metaKey: true }, free)).toBeNull();
  });
});

describe('단축키: 3D 시점', () => {
  it('W A S D와 방향키는 보는 자리를 옮겨요', () => {
    expect(shortcutOf(letter('w'), free)).toEqual({ type: 'steer', axis: 'y', sign: 1 });
    expect(shortcutOf(letter('s'), free)).toEqual({ type: 'steer', axis: 'y', sign: -1 });
    expect(shortcutOf(letter('a'), free)).toEqual({ type: 'steer', axis: 'x', sign: -1 });
    expect(shortcutOf(letter('d'), free)).toEqual({ type: 'steer', axis: 'x', sign: 1 });
    expect(shortcutOf({ key: 'ArrowUp', code: 'ArrowUp' }, free)).toEqual(shortcutOf(letter('w'), free));
    expect(shortcutOf({ key: 'ArrowDown', code: 'ArrowDown' }, free)).toEqual(shortcutOf(letter('s'), free));
    expect(shortcutOf({ key: 'ArrowLeft', code: 'ArrowLeft' }, free)).toEqual(shortcutOf(letter('a'), free));
    expect(shortcutOf({ key: 'ArrowRight', code: 'ArrowRight' }, free)).toEqual(shortcutOf(letter('d'), free));
  });

  it('Q와 E는 서로 반대로 돌려요', () => {
    expect(shortcutOf(letter('q'), free)).toEqual({ type: 'steer', axis: 'turn', sign: 1 });
    expect(shortcutOf(letter('e'), free)).toEqual({ type: 'steer', axis: 'turn', sign: -1 });
  });

  it('+와 −는 확대하고 축소해요. Shift 없이 누른 =와 숫자판도 받아요', () => {
    const zoomIn = { type: 'steer', axis: 'zoom', sign: 1 };
    const zoomOut = { type: 'steer', axis: 'zoom', sign: -1 };
    expect(shortcutOf({ key: '+', code: 'Equal', shiftKey: true }, free)).toEqual(zoomIn);
    expect(shortcutOf({ key: '=', code: 'Equal' }, free)).toEqual(zoomIn);
    expect(shortcutOf({ key: '+', code: 'NumpadAdd' }, free)).toEqual(zoomIn);
    expect(shortcutOf({ key: '-', code: 'Minus' }, free)).toEqual(zoomOut);
    expect(shortcutOf({ key: '-', code: 'NumpadSubtract' }, free)).toEqual(zoomOut);
  });

  it('R과 Home은 처음 시점으로 돌려요', () => {
    expect(shortcutOf(letter('r'), free)).toEqual({ type: 'reset' });
    expect(shortcutOf({ key: 'R', code: 'KeyR', shiftKey: true }, free)).toEqual({ type: 'reset' });
    expect(shortcutOf({ key: 'Home', code: 'Home' }, free)).toEqual({ type: 'reset' });
  });

  it('한글 입력 상태에서도 글자 키를 자판의 자리로 알아봐요', () => {
    expect(shortcutOf({ key: 'ㅈ', code: 'KeyW' }, free)).toEqual({ type: 'steer', axis: 'y', sign: 1 });
    expect(shortcutOf({ key: 'Process', code: 'KeyR' }, free)).toEqual({ type: 'reset' });
  });

  it('자판 배열이 달라도 한 동작에 글쇠는 하나예요: 자리가 있으면 찍힌 글자는 보지 않아요', () => {
    // AZERTY: W가 적힌 글쇠는 Z 자리에, Z가 적힌 글쇠는 W 자리에 있어요.
    expect(shortcutOf({ key: 'w', code: 'KeyZ' }, free)).toBeNull();
    expect(shortcutOf({ key: 'z', code: 'KeyW' }, free)).toEqual({ type: 'steer', axis: 'y', sign: 1 });
  });

  it('자리를 모르는 키는 찍힌 글자로 알아봐요', () => {
    expect(shortcutOf({ key: 'W' }, free)).toEqual({ type: 'steer', axis: 'y', sign: 1 });
    expect(shortcutOf({ key: 'w', code: '' }, free)).toEqual({ type: 'steer', axis: 'y', sign: 1 });
  });
});

describe('단축키: 실행', () => {
  it('Space는 실행하고 멈춰요', () => {
    expect(shortcutOf({ key: ' ', code: 'Space' }, free)).toEqual({ type: 'run' });
    expect(shortcutOf({ key: 'Spacebar' }, free)).toEqual({ type: 'run' });
  });
});

describe('단축키: 전류 흐름', () => {
  it('F는 전류 흐름을 켜고 꺼요. Shift와 함께 눌러도 같아요', () => {
    expect(shortcutOf(letter('f'), free)).toEqual({ type: 'flow' });
    expect(shortcutOf({ key: 'F', code: 'KeyF', shiftKey: true }, free)).toEqual({ type: 'flow' });
  });

  it('한글 입력 상태에서도 자판의 자리로 알아봐요', () => {
    expect(shortcutOf({ key: 'ㄹ', code: 'KeyF' }, free)).toEqual({ type: 'flow' });
    expect(shortcutOf({ key: 'Process', code: 'KeyF' }, free)).toEqual({ type: 'flow' });
  });

  it('조절기나 스크롤되는 영역에 초점이 있어도, 좁은 배치에서도 들어요', () => {
    for (const where of [onControl, inScroller, narrow]) expect(shortcutOf(letter('f'), where)).toEqual({ type: 'flow' });
  });

  it('글 쓰는 칸과 ⌘ · Ctrl · Alt 조합에서는 양보해요 (⌘F, Ctrl+F는 브라우저의 찾기)', () => {
    expect(shortcutOf(letter('f'), inText)).toBeNull();
    expect(shortcutOf({ ...letter('f'), metaKey: true }, free)).toBeNull();
    expect(shortcutOf({ ...letter('f'), ctrlKey: true }, free)).toBeNull();
    expect(shortcutOf({ ...letter('f'), altKey: true }, free)).toBeNull();
    expect(shortcutOf({ ...letter('f'), ctrlKey: true, shiftKey: true }, free)).toBeNull();
  });
});

describe('단축키가 양보하는 곳', () => {
  it('Ctrl, ⌘, Alt와 함께 누른 키는 단축키가 아니에요', () => {
    expect(shortcutOf({ ...letter('r'), metaKey: true }, free)).toBeNull();
    expect(shortcutOf({ ...letter('r'), ctrlKey: true }, free)).toBeNull();
    expect(shortcutOf({ ...letter('w'), altKey: true }, free)).toBeNull();
    expect(shortcutOf({ key: '=', ctrlKey: true }, free)).toBeNull();
    expect(shortcutOf({ key: '-', altKey: true }, free)).toBeNull();
    expect(shortcutOf({ key: ' ', metaKey: true }, free)).toBeNull();
    expect(shortcutOf({ key: 'ArrowLeft', altKey: true }, free)).toBeNull();
  });

  it('글을 쓰는 칸에서는 어떤 키도 단축키가 아니에요', () => {
    for (const input of [letter('w'), letter('r'), { key: '[' }, { key: ' ' }, { key: 'ArrowUp' }, { key: 'Home' }, { key: '+' }]) {
      expect(shortcutOf(input, inText)).toBeNull();
    }
  });

  it('조절기에 초점이 있으면 Space, 방향키, Home은 그 조절기의 키예요', () => {
    for (const key of NAVIGATION) expect(shortcutOf({ key }, onControl), key).toBeNull();
  });

  it('스크롤되는 영역(수업 패널, 실행 기록)에서는 Space, 방향키, Home이 그 영역을 스크롤해요', () => {
    for (const key of NAVIGATION) expect(shortcutOf({ key }, inScroller), key).toBeNull();
  });

  it('조절기나 스크롤되는 영역에 초점이 있어도 글자와 기호 키는 들어요', () => {
    for (const where of [onControl, inScroller]) {
      expect(shortcutOf(letter('w'), where)).toEqual({ type: 'steer', axis: 'y', sign: 1 });
      expect(shortcutOf(letter('r'), where)).toEqual({ type: 'reset' });
      expect(shortcutOf({ key: '-' }, where)).toEqual({ type: 'steer', axis: 'zoom', sign: -1 });
      expect(shortcutOf({ key: '[' }, where)).toEqual({ type: 'lesson', step: -1 });
    }
  });

  it('페이지가 스크롤되는 좁은 배치에서는 방향키, Space, Home을 페이지 스크롤에 맡겨요', () => {
    for (const key of NAVIGATION) expect(shortcutOf({ key }, narrow), key).toBeNull();
  });

  it('좁은 배치에서도 글자 키와 기호 키는 들어요', () => {
    expect(shortcutOf(letter('a'), narrow)).toEqual({ type: 'steer', axis: 'x', sign: -1 });
    expect(shortcutOf(letter('r'), narrow)).toEqual({ type: 'reset' });
    expect(shortcutOf({ key: '[' }, narrow)).toEqual({ type: 'lesson', step: -1 });
    expect(shortcutOf({ key: '+' }, narrow)).toEqual({ type: 'steer', axis: 'zoom', sign: 1 });
  });

  it('Shift와 함께 누른 방향키, Home, Space는 고른 글을 넓히거나 위로 스크롤하는 키예요', () => {
    for (const key of NAVIGATION) expect(shortcutOf({ key, shiftKey: true }, free), key).toBeNull();
  });

  it('그 밖의 키는 단축키가 아니에요', () => {
    for (const key of ['Enter', 'Tab', 'Escape', 'x', 'z', 'End', 'PageDown', 'PageUp']) expect(shortcutOf({ key }, free)).toBeNull();
  });

  it('좁은 배치의 조건이 스타일(globals.css)의 조건과 같아요', () => {
    const css = readFileSync(fileURLToPath(new URL('../app/globals.css', import.meta.url)), 'utf8');
    expect(css).toContain(`@media ${NARROW_QUERY}`);
  });
});

describe('누르고 있는 시점 키 모으기', () => {
  const up = { axis: 'y', sign: 1 } as const;
  const down = { axis: 'y', sign: -1 } as const;
  const right = { axis: 'x', sign: 1 } as const;

  it('누른 키가 없으면 움직이지 않아요', () => {
    expect(steerOf([])).toBeNull();
  });

  it('축마다 따로 모아서 대각선으로도 움직여요', () => {
    expect(steerOf([up, right])).toEqual({ x: 1, y: 1, turn: 0, zoom: 0 });
    expect(steerOf([{ axis: 'turn', sign: -1 }, { axis: 'zoom', sign: 1 }])).toEqual({ x: 0, y: 0, turn: -1, zoom: 1 });
  });

  it('같은 쪽 키(W와 ↑)는 여럿이어도 빨라지지 않아요', () => {
    expect(steerOf([up, up])).toEqual({ x: 0, y: 1, turn: 0, zoom: 0 });
  });

  it('반대쪽 키를 함께 누르면 그 축은 멈춰요. 누른 순서와 상관없어요', () => {
    expect(steerOf([up, down])).toBeNull();
    expect(steerOf([up, up, down])).toBeNull();
    expect(steerOf([down, up, up])).toBeNull();
    expect(steerOf([up, down, right])).toEqual({ x: 1, y: 0, turn: 0, zoom: 0 });
  });
});

describe('초점이 있는 곳의 종류', () => {
  const el = (tagName: string, more: Partial<FocusTarget> & { attrs?: Record<string, string> } = {}): FocusTarget => {
    const { attrs = {}, ...rest } = more;
    return { tagName, getAttribute: (name) => attrs[name] ?? null, parentElement: null, ...rest };
  };

  it('글을 쓰는 칸', () => {
    expect(focusOf(el('TEXTAREA'))).toBe('text');
    expect(focusOf(el('INPUT', { type: 'text' }))).toBe('text');
    expect(focusOf(el('INPUT', { type: 'number' }))).toBe('text');
    expect(focusOf(el('INPUT'))).toBe('text');
    expect(focusOf(el('DIV', { isContentEditable: true }))).toBe('text');
    expect(focusOf(el('SELECT'))).toBe('text');
  });

  it('Space와 방향키를 스스로 쓰는 조절기', () => {
    expect(focusOf(el('BUTTON'))).toBe('control');
    expect(focusOf(el('INPUT', { type: 'range' }))).toBe('control');
    expect(focusOf(el('INPUT', { type: 'checkbox' }))).toBe('control');
    expect(focusOf(el('INPUT', { type: 'radio' }))).toBe('control');
    expect(focusOf(el('A', { attrs: { href: '/lessons/blink' } }))).toBe('control');
    expect(focusOf(el('DIV', { attrs: { role: 'tab' } }))).toBe('control');
    expect(focusOf(el('DIV', { attrs: { role: 'separator' } }))).toBe('control');
    expect(focusOf(el('SUMMARY'))).toBe('control');
  });

  it('단추 안의 글자에서 일어난 키도 그 단추의 것이에요', () => {
    const button = el('BUTTON');
    expect(focusOf(el('SPAN', { parentElement: button }))).toBe('control');
  });

  it('글 쓰는 칸 안의 단추 모양보다 글 쓰는 칸이 먼저예요', () => {
    const editable = el('DIV', { isContentEditable: true });
    expect(focusOf(el('SPAN', { attrs: { role: 'button' }, parentElement: editable }))).toBe('text');
  });

  it('그 밖의 곳', () => {
    expect(focusOf(el('BODY'))).toBe('none');
    expect(focusOf(el('CANVAS'))).toBe('none');
    expect(focusOf(el('A'))).toBe('none');
    expect(focusOf(el('SECTION', { attrs: { role: 'dialog' } }))).toBe('none');
    expect(focusOf(null)).toBe('none');
    expect(focusOf(undefined)).toBe('none');
  });
});

describe('단축키를 한곳에서 듣고 나눠 주기', () => {
  /** 창을 흉내 내요: keydown을 듣는 쪽의 목록과, 키를 누르는 press() */
  function fakeWindow(where: Where = free) {
    const listeners: ((event: KeyboardEvent) => void)[] = [];
    const hub = createShortcutHub(
      {
        addEventListener: (_, listener) => void listeners.push(listener),
        removeEventListener: (_, listener) => void listeners.splice(listeners.indexOf(listener), 1),
      },
      () => where,
    );
    const press = (input: KeyInput & { repeat?: boolean; defaultPrevented?: boolean }) => {
      const event = { defaultPrevented: false, repeat: false, ...input, preventDefault: () => void (event.defaultPrevented = true) };
      for (const listener of [...listeners]) listener(event as unknown as KeyboardEvent);
      return event;
    };
    return { hub, listeners, press };
  }

  it('구독한 종류의 단축키만 오고, 받은 키는 기본 동작을 막아요', () => {
    const { hub, press } = fakeWindow();
    const got: string[] = [];
    hub.on('run', () => got.push('run'));
    hub.on('lesson', (shortcut) => got.push(`lesson ${shortcut.step}`));
    expect(press({ key: ' ' }).defaultPrevented).toBe(true);
    expect(press({ key: ']' }).defaultPrevented).toBe(true);
    expect(got).toEqual(['run', 'lesson 1']);
  });

  it('받는 쪽이 없는 단축키와 단축키가 아닌 키는 건드리지 않아요', () => {
    const { hub, press } = fakeWindow();
    hub.on('lesson', () => {});
    // 스케치가 없는 수업은 실행 키를 받지 않아요. Space가 하던 일을 그대로 해요.
    expect(press({ key: ' ' }).defaultPrevented).toBe(false);
    // 점퍼선이 없는 화면은 전류 흐름 키를 받지 않아요.
    expect(press(letter('f')).defaultPrevented).toBe(false);
    expect(press({ key: 'Enter' }).defaultPrevented).toBe(false);
    expect(press({ ...letter('r'), metaKey: true }).defaultPrevented).toBe(false);
  });

  it('양보하는 곳에서는 받는 쪽에 오지 않아요', () => {
    const { hub, press } = fakeWindow(onControl);
    let runs = 0;
    hub.on('run', () => runs++);
    expect(press({ key: ' ' }).defaultPrevented).toBe(false);
    expect(runs).toBe(0);
  });

  it('다른 곳이 이미 쓴 키(defaultPrevented)는 단축키로 듣지 않아요', () => {
    const { hub, press } = fakeWindow();
    let runs = 0;
    hub.on('run', () => runs++);
    press({ key: ' ', defaultPrevented: true });
    expect(runs).toBe(0);
  });

  it('되풀이되는 키도 넘겨줘요. 한 번만 들을지는 받는 쪽이 정해요', () => {
    const { hub, press } = fakeWindow();
    const repeats: boolean[] = [];
    hub.on('run', (_, event) => repeats.push(event.repeat));
    press({ key: ' ' });
    expect(press({ key: ' ', repeat: true }).defaultPrevented).toBe(true);
    expect(repeats).toEqual([false, true]);
  });

  it('한 종류를 여럿이 받을 수 있고, 그만 받으면 그쪽에만 오지 않아요', () => {
    const { hub, press } = fakeWindow();
    const got: string[] = [];
    const stopA = hub.on('lesson', () => got.push('a'));
    hub.on('lesson', () => got.push('b'));
    press({ key: '[' });
    stopA();
    stopA();
    press({ key: '[' });
    expect(got).toEqual(['a', 'b', 'b']);
  });

  it('받는 쪽이 하나도 없으면 창의 keydown을 듣지 않아요', () => {
    const { hub, listeners } = fakeWindow();
    expect(listeners).toHaveLength(0);
    const stopRun = hub.on('run', () => {});
    const stopSteer = hub.on('steer', () => {});
    expect(listeners).toHaveLength(1);
    stopRun();
    expect(listeners).toHaveLength(1);
    stopSteer();
    expect(listeners).toHaveLength(0);
    hub.on('reset', () => {});
    expect(listeners).toHaveLength(1);
  });
});
