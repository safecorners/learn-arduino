import { describe, expect, it } from 'vitest';
import { cardAfter, returnButton, type ClosedBy } from './return-focus';

const second = { key: 'interval', nth: 1 };

describe('조작 카드를 닫은 뒤 초점을 돌려줄 값 단추', () => {
  it.each<ClosedBy>(['escape', 'button'])('%s로 닫았고 초점이 카드 안에 있었으면 누른 그 단추로 돌아가요', (by) => {
    expect(returnButton({ by, focusInside: true, opened: second })).toEqual({ key: 'interval', nth: 1 });
  });

  it.each<ClosedBy>(['escape', 'button'])('%s로 닫았어도 초점이 카드 밖에 있었으면 코드로 끌고 가지 않아요', (by) => {
    expect(returnButton({ by, focusInside: false, opened: second })).toBeNull();
  });

  it.each([true, false])('3D의 빈 곳을 눌러 닫았으면 값 단추로 가지 않아요 (초점이 카드 안에 있었는지: %s)', (focusInside) => {
    expect(returnButton({ by: 'stage', focusInside, opened: second })).toBeNull();
  });

  it.each<ClosedBy>(['escape', 'button', 'stage'])('값 단추로 열지 않은 카드는 %s로 닫아도 돌아갈 값 단추가 없어요', (by) => {
    expect(returnButton({ by, focusInside: true, opened: null })).toBeNull();
    expect(returnButton({ by, focusInside: false, opened: null })).toBeNull();
  });
});

describe('카드를 닫으면 이어서 보여 줄 카드', () => {
  it('목록에서 고른 설명 카드를 닫으면, 목록이 든 카드로 돌아가 그 항목에 초점을 줘요', () => {
    expect(cardAfter({ part: 'board:U2', back: { card: 'board', kind: 'reg3' } })).toEqual({ part: 'board', pickedKind: 'reg3' });
    expect(cardAfter({ part: 'board:C1', back: { card: 'small-parts', kind: 'capacitor' } })).toEqual({ part: 'small-parts', pickedKind: 'capacitor' });
  });

  it('돌아온 목록을 한 번 더 닫으면 카드가 없어져요', () => {
    const list = cardAfter({ part: 'board:U2', back: { card: 'board', kind: 'reg3' } });
    expect(list && cardAfter(list)).toBeNull();
  });

  it('3D나 이름표, 코드의 값 단추로 연 카드는 닫으면 카드가 없어요', () => {
    expect(cardAfter({ part: 'board:U2' })).toBeNull();
    expect(cardAfter({ part: 'led', from: second })).toBeNull();
    expect(cardAfter(null)).toBeNull();
  });
});
