import { describe, expect, it } from 'vitest';
import { layoutOf, OPEN_LAYOUT } from './layout';

describe('화면 틀의 접은 상태', () => {
  it('저장한 적이 없으면 목록과 패널이 모두 펴져 있어요', () => {
    expect(layoutOf(null)).toEqual(OPEN_LAYOUT);
    expect(layoutOf(undefined)).toEqual({ nav: true, panel: true });
  });

  it('접어 둔 것을 그대로 읽어요', () => {
    expect(layoutOf({ nav: false, panel: true })).toEqual({ nav: false, panel: true });
    expect(layoutOf({ nav: false, panel: false })).toEqual({ nav: false, panel: false });
  });

  it('일부만 저장되어 있으면 나머지는 펴 둬요', () => {
    expect(layoutOf({ panel: false })).toEqual({ nav: true, panel: false });
    expect(layoutOf({})).toEqual(OPEN_LAYOUT);
  });

  it('엉뚱한 값은 펴진 것으로 봐요', () => {
    expect(layoutOf('closed')).toEqual(OPEN_LAYOUT);
    expect(layoutOf(0)).toEqual(OPEN_LAYOUT);
    expect(layoutOf({ nav: 'no', panel: 0 })).toEqual(OPEN_LAYOUT);
    expect(layoutOf([false, false])).toEqual(OPEN_LAYOUT);
  });
});
