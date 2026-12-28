import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { commentFreeFiles, findComments } from '../scripts/comments.mjs';

describe('주석', () => {
  it('코드에 주석이 없어요', () => {
    const found = commentFreeFiles().flatMap((file) =>
      findComments(file, readFileSync(file, 'utf8')).map((comment) => `${file}:${comment.line} ${comment.text.split('\n')[0]}`),
    );

    expect(found).toEqual([]);
  });

  it('스케치 안의 주석은 문자열이라 남겨요', () => {
    const lesson = 'export const code = `void loop() {\n  delay(1000); // 1초 기다리기\n}`;\n';

    expect(findComments('lesson.ts', lesson)).toEqual([]);
  });

  it('컴파일러에게 하는 말은 주석으로 세지 않아요', () => {
    const suppressed = '// @ts-expect-error\nconst count: number = "셋";\n';

    expect(findComments('suppressed.ts', suppressed)).toEqual([]);
  });
});
