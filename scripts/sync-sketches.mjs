// 원본 수업(10days-arduino)의 MDX에서 스케치를 뽑아 src/lessons/__fixtures__/sketches/에 저장해요.
// 테스트가 "기본값을 채운 수업 코드 = 원본 스케치"인지 이 파일들과 비교해요.
//
// 사용법: node scripts/sync-sketches.mjs <10days-arduino-teacher 경로> <일차> [<일차> …]
// 예:     node scripts/sync-sketches.mjs ../../lessons/10days-arduino-teacher 1
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [root, ...days] = process.argv.slice(2);
if (!root || !days.length) {
  console.error('사용법: node scripts/sync-sketches.mjs <10days-arduino-teacher 경로> <일차> [<일차> …]');
  process.exit(1);
}

const out = fileURLToPath(new URL('../src/lessons/__fixtures__/sketches/', import.meta.url));
// 원본 저장소의 scripts/check-content.mjs와 같은 모양으로 찾아요.
const SAMPLE = /<CodeSample filename="([a-z0-9_]+\.ino)">\s*```cpp\n([\s\S]*?)\n```\s*<\/CodeSample>/g;

await mkdir(out, { recursive: true });
for (const day of days) {
  const file = path.join(root, 'web/content', `day-${String(day).padStart(2, '0')}.mdx`);
  const source = await readFile(file, 'utf8');
  const samples = [...source.matchAll(SAMPLE)];
  if (!samples.length) console.warn(`${file}: 스케치가 없어요.`);
  for (const [, name, code] of samples) {
    await writeFile(path.join(out, name), `${code}\n`);
    console.log(`${day}일차 ${name}`);
  }
}
