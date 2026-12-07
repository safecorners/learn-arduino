import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * 테스트는 Node에서 돌아요. 3D 부품(WebGL, 캔버스)은 만들지 않고,
 * 수업 데이터, 배선 계획, 수업 동작처럼 화면 없이 확인할 수 있는 것만 봐요.
 */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
