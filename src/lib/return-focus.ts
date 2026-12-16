/** 코드의 값 단추 하나. 값을 바꾸면 단추가 새로 그려져서, 요소 대신 어느 값의 몇 번째 단추인지(0부터)로 들고 있어요. */
export interface CodeButton {
  key: string;
  nth: number;
}

/** 조작 카드를 닫은 방법: Esc, 카드의 닫기 단추, 3D의 빈 곳 */
export type ClosedBy = 'escape' | 'button' | 'stage';

/** 조작 카드를 닫는 순간의 일. 카드와 함께 초점도 사라져서(body로 떨어져요) 닫은 뒤에는 알 수 없어요. */
export interface Closing {
  by: ClosedBy;
  /** 초점이 카드 안에 있었는지 */
  focusInside: boolean;
  /** 카드를 연 값 단추. 3D나 이름표에서 열었으면 null이에요. */
  opened: CodeButton | null;
}

/**
 * 조작 카드를 닫은 뒤 초점을 돌려줄 값 단추예요. 없으면(null) 그 부품의 이름표나 점으로 가요.
 * 카드 안에서 Esc나 닫기 단추로 닫았을 때만 돌려줘요. 3D 화면을 만지고 있었다면 코드로 끌고 가지 않아요.
 */
export function returnButton({ by, focusInside, opened }: Closing): CodeButton | null {
  return by !== 'stage' && focusInside ? opened : null;
}
