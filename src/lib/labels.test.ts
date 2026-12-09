import { describe, expect, it } from 'vitest';
import { LABEL_MODES, labelsOf } from './labels';

describe('3D 화면의 카드 표시', () => {
  it('고른 적이 없으면 부품이에요', () => {
    expect(labelsOf(null, true)).toBe('parts');
    expect(labelsOf(undefined, false)).toBe('parts');
  });

  it('저장해 둔 선택을 그대로 써요', () => {
    expect(labelsOf('parts', true)).toBe('parts');
    expect(labelsOf('wires', true)).toBe('wires');
    expect(labelsOf('off', true)).toBe('off');
  });

  it('점퍼선이 없는 화면에서는 배선 대신 부품을 보여 줘요 (저장해 둔 선택은 그대로 남아요)', () => {
    expect(labelsOf('wires', false)).toBe('parts');
    expect(labelsOf('off', false)).toBe('off');
  });

  it('알 수 없는 값은 부품으로 봐요', () => {
    expect(labelsOf('cards', true)).toBe('parts');
    expect(labelsOf(3, true)).toBe('parts');
  });

  it('고를 수 있는 것은 부품, 배선, 숨김 순서예요', () => {
    expect(LABEL_MODES.map((option) => option.label)).toEqual(['부품', '배선', '숨김']);
  });
});
