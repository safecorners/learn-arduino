import { mkdir, readFile, writeFile } from 'node:fs/promises';

const days = process.argv.slice(2);
if (!days.length || days.some((day) => !/^[1-9]$/.test(day))) {
  console.error('사용법: node scripts/sync-sketches.mjs <일차(1~9)> [<일차> …]');
  process.exit(1);
}

const docs = new URL('../docs/10days-arduino/', import.meta.url);
const out = new URL('../src/lessons/__fixtures__/sketches/', import.meta.url);
const SAMPLE = /<CodeSample filename="([a-z0-9_]+\.ino)">\s*```cpp\n([\s\S]*?)\n```\s*<\/CodeSample>/g;

await mkdir(out, { recursive: true });
for (const day of days) {
  const name = `day-0${day}.mdx`;
  const source = await readFile(new URL(name, docs), 'utf8');
  const samples = [...source.matchAll(SAMPLE)];
  if (!samples.length) console.warn(`${name}: 스케치가 없어요.`);
  for (const [, file, code] of samples) {
    await writeFile(new URL(file, out), `${code}\n`);
    console.log(`${day}일차 ${file}`);
  }
}
