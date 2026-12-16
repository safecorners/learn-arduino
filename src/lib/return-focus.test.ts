import { describe, expect, it } from 'vitest';
import { returnButton, type ClosedBy } from './return-focus';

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
