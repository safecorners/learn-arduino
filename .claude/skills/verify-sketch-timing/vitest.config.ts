import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const SLOW_MACHINE_TIMEOUT_MS = 300_000;

export default defineConfig({
  root,
  resolve: { alias: { '@': fileURLToPath(new URL('../../../src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['.claude/skills/verify-sketch-timing/check/**/*.check.ts'],
    testTimeout: SLOW_MACHINE_TIMEOUT_MS,
    reporters: ['verbose'],
    silent: false,
  },
});
