import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * 스케치 시간 검사만 돌리는 설정이에요. npm test(src의 테스트)와 따로 돌아서, 알려진 발견이 npm run check를 막지 않아요.
 *   npx vitest run --config .claude/skills/verify-sketch-timing/vitest.config.ts
 */
const root = fileURLToPath(new URL('../../..', import.meta.url));

export default defineConfig({
  root,
  resolve: { alias: { '@': fileURLToPath(new URL('../../../src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['.claude/skills/verify-sketch-timing/check/**/*.check.ts'],
    // 수업 하나에 실행이 백만 번을 넘어요. 느린 기계에서도 끝나게 넉넉히 둬요.
    testTimeout: 300_000,
    // 통과해도 몇 번 돌렸는지와 알려진 발견을 늘 보여 줘요.
    reporters: ['verbose'],
    silent: false,
  },
});
