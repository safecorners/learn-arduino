#!/usr/bin/env node
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const WORK = join(ROOT, '.verify/arduino-lab');
const STATE = join(WORK, 'server.json');
const LOG = join(WORK, 'server.log');
const LOCK = join(ROOT, '.next/dev/lock');
const PLAYWRIGHT_INSTALL_DIR = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'verify-arduino-lab');
const PW_VERSION = '1.61.0';
const READY_PATH = '/lessons/board';
const READY_TEXT = '보드 알아보기';
const CALLOUT_SETTLE_MS = 600;
const WEBGL_BROWSER_ARGS =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};

function runningDevServer() {
  const lock = readJson(LOCK);
  if (!lock || !lock.pid || !alive(lock.pid)) return null;
  const url = lock.appUrl ?? lock.url ?? (lock.port ? `http://localhost:${lock.port}` : null);
  return url ? { pid: lock.pid, url: String(url).replace(/\/$/, '') } : null;
}

async function answers(url) {
  try {
    const res = await fetch(url + READY_PATH, { signal: AbortSignal.timeout(20_000) });
    return res.status === 200 && (await res.text()).includes(READY_TEXT);
  } catch {
    return false;
  }
}

async function loadPlaywright() {
  const entry = join(PLAYWRIGHT_INSTALL_DIR, 'node_modules/playwright-core/package.json');
  if (!existsSync(entry)) throw new Error(`playwright-core가 없어요. 먼저 실행하세요: node ${process.argv[1]} setup`);
  const { chromium } = createRequire(entry)('playwright-core');
  return chromium;
}

async function openBrowser({ headed = false } = {}) {
  const chromium = await loadPlaywright();
  const fullChromiumPath = chromium.executablePath();
  if (!existsSync(fullChromiumPath)) {
    throw new Error(`Chromium이 없어요. 먼저 실행하세요: node ${process.argv[1]} setup --browser`);
  }
  return chromium.launch({ executablePath: fullChromiumPath, headless: !headed, args: WEBGL_BROWSER_ARGS });
}

async function setup(flags) {
  mkdirSync(PLAYWRIGHT_INSTALL_DIR, { recursive: true });
  if (!existsSync(join(PLAYWRIGHT_INSTALL_DIR, 'package.json'))) writeFileSync(join(PLAYWRIGHT_INSTALL_DIR, 'package.json'), '{"private":true}\n');
  const installed = readJson(join(PLAYWRIGHT_INSTALL_DIR, 'node_modules/playwright-core/package.json'))?.version;
  if (installed !== PW_VERSION) {
    console.log(`playwright-core@${PW_VERSION}을 ${PLAYWRIGHT_INSTALL_DIR}에 깔아요.`);
    execFileSync('npm', ['install', `playwright-core@${PW_VERSION}`, '--no-audit', '--no-fund'], { cwd: PLAYWRIGHT_INSTALL_DIR, stdio: 'inherit' });
  }
  const chromium = await loadPlaywright();
  if (existsSync(chromium.executablePath())) return console.log(`준비됐어요. 브라우저: ${chromium.executablePath()}`);
  if (!flags.browser) {
    console.log('Chromium이 캐시에 없어요. 내려받으려면(150MB쯤): node ' + process.argv[1] + ' setup --browser');
    process.exitCode = 1;
    return;
  }
  execFileSync('node', [join(PLAYWRIGHT_INSTALL_DIR, 'node_modules/playwright-core/cli.js'), 'install', 'chromium'], { stdio: 'inherit' });
}

async function launch() {
  mkdirSync(WORK, { recursive: true });
  if (!existsSync(join(ROOT, 'node_modules/next'))) throw new Error('의존성이 없어요. 먼저 npm install을 실행하세요.');
  const running = runningDevServer();
  if (running) {
    if (!(await answers(running.url))) throw new Error(`개발 서버(pid ${running.pid}, ${running.url})가 답하지 않아요. doctor로 확인하세요.`);
    const mine = readJson(STATE);
    const ours = mine?.ours === true && mine.devPid === running.pid;
    writeFileSync(STATE, JSON.stringify({ ...running, devPid: running.pid, ours, group: ours ? mine.group : null }, null, 2));
    return console.log(`${ours ? '이 도우미가 띄운' : '이미 떠 있는'} 개발 서버를 써요: ${running.url}`);
  }
  const out = openSync(LOG, 'w');
  const child = spawn('npm', ['run', 'dev'], { cwd: ROOT, detached: true, stdio: ['ignore', out, out] });
  child.unref();
  for (let waited = 0; waited < 120_000; waited += 500) {
    await sleep(500);
    const server = runningDevServer();
    if (server && (await answers(server.url))) {
      writeFileSync(STATE, JSON.stringify({ ...server, devPid: server.pid, ours: true, group: child.pid }, null, 2));
      return console.log(`개발 서버를 띄웠어요: ${server.url} (기록: ${LOG})`);
    }
    if (!alive(child.pid) && !runningDevServer()) break;
  }
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {}
  throw new Error(`개발 서버가 준비되지 않았어요. 기록을 보세요: ${LOG}`);
}

async function doctor() {
  const rows = [];
  const row = (ok, label, detail = '') => rows.push({ ok, label, detail });
  const state = readJson(STATE);
  const server = runningDevServer();
  row(existsSync(join(ROOT, 'node_modules/next')), '의존성(node_modules)');
  row(Boolean(server), '이 체크아웃의 개발 서버(.next/dev/lock)', server ? `pid ${server.pid}, ${server.url}` : 'launch를 먼저 실행하세요');
  row(Boolean(state && server && state.devPid === server.pid), 'launch가 적어 둔 서버와 같은 서버', state ? (state.ours ? '이 도우미가 띄움' : '다른 곳에서 띄운 것을 빌려 씀') : 'server.json 없음');
  if (server) row(await answers(server.url), `${READY_PATH}가 200이고 "${READY_TEXT}"가 있음`);
  const dirty = git('status', '--porcelain').split('\n').filter(Boolean).length;
  row(true, '서버가 보여 주는 코드', `${git('rev-parse', '--short', 'HEAD')} + 커밋하지 않은 파일 ${dirty}개 (개발 서버는 작업 폴더를 그대로 보여 줘요)`);
  let browser = null;
  try {
    browser = await openBrowser();
    row(true, 'playwright-core와 Chromium', `playwright-core ${PW_VERSION}`);
    if (server) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(server.url + READY_PATH, { waitUntil: 'load' });
      const webgl = await page
        .waitForSelector('#scene', { timeout: 60_000 })
        .then(() => true)
        .catch(() => false);
      row(webgl && (await page.locator('.stage-error').count()) === 0, '3D 화면(WebGL)이 뜸');
      const fps = await framesPerSecond(page);
      row(fps >= 30, '프레임 수가 시간 확인에 충분함(30 이상)', `${fps} fps`);
    }
  } catch (error) {
    row(false, 'playwright-core와 Chromium', error.message);
  } finally {
    await browser?.close();
  }
  for (const { ok, label, detail } of rows) console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (rows.some((r) => !r.ok)) process.exitCode = 1;
}

async function stop() {
  const state = readJson(STATE);
  if (!state) return console.log('launch가 적어 둔 서버가 없어요.');
  if (state.ours && state.group && alive(state.group)) {
    process.kill(-state.group, 'SIGTERM');
    for (let i = 0; i < 20 && alive(state.devPid); i++) await sleep(250);
    console.log(`띄웠던 개발 서버를 껐어요 (pid ${state.devPid}).`);
  } else {
    console.log(state.ours ? '서버가 이미 꺼져 있어요.' : '빌려 쓴 서버라서 끄지 않아요.');
  }
  rmSync(STATE, { force: true });
  console.log(`증거는 남아 있어요: ${join(WORK, 'evidence')}`);
}

function framesPerSecond(page) {
  return page.evaluate(
    () =>
      new Promise((done) => {
        let frames = 0;
        const start = performance.now();
        const tick = (now) => (now - start >= 1000 ? done(frames) : (frames++, requestAnimationFrame(tick)));
        requestAnimationFrame(tick);
      }),
  );
}

function labFor(page, baseUrl) {
  const lab = {
    baseUrl,
    async open(lessonId) {
      await page.goto(`${baseUrl}/lessons/${lessonId}`, { waitUntil: 'load' });
      await page.waitForSelector('#scene', { timeout: 60_000 });
      await page.waitForSelector('.callouts .callout.is-placed', { timeout: 30_000 });
      await page.waitForTimeout(CALLOUT_SETTLE_MS);
    },
    serial: () => page.locator('#serial-lines > *').allInnerTexts(),
    runState: () => page.locator('#serial-status').getAttribute('data-state'),
    pins: async () => ((await page.locator('#pin-readout').count()) ? (await page.locator('#pin-readout').innerText()).trim() : ''),
    code: () => page.locator('#code .line').evaluateAll((lines) => lines.map((line) => line.getAttribute('data-text') ?? '')),
    storage: () =>
      page.evaluate(() =>
        Object.fromEntries(
          Object.keys(localStorage)
            .filter((key) => key.startsWith('arduino-lab:'))
            .map((key) => [key, JSON.parse(localStorage.getItem(key))]),
        ),
      ),
    async inspect(partId) {
      await page.locator(`.callout[data-id="${partId}"]`).click();
      await page.waitForSelector('#inspector', { timeout: 5_000 });
    },
    watchPins: (ms) =>
      page.evaluate(
        (duration) =>
          new Promise((done) => {
            const seen = [];
            const start = performance.now();
            const read = () => document.querySelector('#pin-readout')?.textContent?.trim() ?? '';
            const tick = (now) => {
              const text = read();
              if (seen.at(-1)?.text !== text) seen.push({ at: Math.round(now - start), text });
              if (now - start >= duration) done(seen);
              else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }),
        ms,
      ),
    tags: () => page.locator('.signal-tag.is-placed').evaluateAll((tags) => tags.map((tag) => tag.textContent).filter(Boolean).sort()),
    async stored(key, test, timeout = 3_000) {
      let lastRead;
      for (let waited = 0; waited <= timeout; waited += 100) {
        lastRead = (await lab.storage())[key];
        if (test(lastRead)) break;
        await page.waitForTimeout(100);
      }
      return lastRead;
    },
    async snap(partId, sidePx = 120) {
      const box = await page.locator(`.hotspot[data-id="${partId}"]`).boundingBox();
      const clip = { x: Math.round(box.x + box.width / 2 - sidePx / 2), y: Math.round(box.y + box.height / 2 - sidePx / 2), width: sidePx, height: sidePx };
      return (await page.screenshot({ clip })).toString('base64');
    },
    glow: (before, after) =>
      page.evaluate(
        async ([first, second]) => {
          const pixels = async (data) => {
            const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
            const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
            ctx.drawImage(bitmap, 0, 0);
            return ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
          };
          const [p, q] = [await pixels(first), await pixels(second)];
          if (p.length !== q.length) throw new Error('크기가 다른 두 장은 견줄 수 없어요.');
          let count = 0;
          const sum = [0, 0, 0];
          for (let i = 0; i < p.length; i += 4) {
            const [maxBefore, minBefore] = [Math.max(p[i], p[i + 1], p[i + 2]), Math.min(p[i], p[i + 1], p[i + 2])];
            const [maxAfter, minAfter] = [Math.max(q[i], q[i + 1], q[i + 2]), Math.min(q[i], q[i + 1], q[i + 2])];
            const brightnessGain = maxAfter - maxBefore;
            const colorfulnessGain = maxAfter - minAfter - (maxBefore - minBefore);
            if (brightnessGain < 24 || colorfulnessGain < 24) continue;
            count++;
            for (let c = 0; c < 3; c++) sum[c] += q[i + c];
          }
          const [r, g, b] = sum.map((total) => (count ? Math.round(total / count) : 0));
          return { count, r, g, b };
        },
        [before, after],
      ),
    fps: () => framesPerSecond(page),
  };
  return lab;
}

async function drive(file, flags) {
  if (!file) throw new Error('여정 파일을 적어 주세요: drive <journey.mjs>');
  const state = readJson(STATE);
  const server = runningDevServer();
  const baseUrl = flags['base-url'] ?? (state && server && state.devPid === server.pid ? server.url : null);
  if (!baseUrl) throw new Error('이 실행이 확인한 서버가 없어요. launch와 doctor를 먼저 실행하세요.');
  const name = basename(file).replace(/\.mjs$/, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const out = resolve(flags.out ?? join(WORK, 'evidence', `${stamp}-${name}`));
  mkdirSync(out, { recursive: true });

  const [width, height] = (flags.viewport ?? '1440x900').split('x').map(Number);
  const browser = await openBrowser({ headed: Boolean(flags.headed) });
  const context = await browser.newContext({ viewport: { width, height }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const report = { journey: name, baseUrl, head: git('rev-parse', '--short', 'HEAD'), startedAt: new Date().toISOString(), checks: [], notes: {}, files: [], console: [] };
  const expectedErrors = ['/favicon.ico'];
  const logUnlessExpected = (line) => expectedErrors.some((part) => line.includes(part)) || report.console.push(line);
  page.on('console', (msg) => msg.type() === 'error' && logUnlessExpected(`${msg.text()} (${msg.location().url})`));
  page.on('pageerror', (error) => logUnlessExpected(`pageerror: ${error.message}`));

  const proof = {
    dir: out,
    check(label, ok, detail) {
      report.checks.push({ label, ok: Boolean(ok), detail });
      console.log(`${ok ? '✓' : '✗'} ${label}${detail === undefined ? '' : ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
    },
    note: (label, value) => (report.notes[label] = value),
    allowConsole: (part) => expectedErrors.push(part),
    async shot(label, selector) {
      const path = join(out, `${label}.png`);
      await (selector ? page.locator(selector).screenshot({ path }) : page.screenshot({ path }));
      report.files.push(`${label}.png`);
    },
    save(label, value) {
      const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
      const fileName = typeof value === 'string' ? `${label}.txt` : `${label}.json`;
      writeFileSync(join(out, fileName), text + '\n');
      report.files.push(fileName);
    },
  };

  let crashed = null;
  try {
    const journey = (await import(pathToFileURL(resolve(file)).href)).default;
    await journey({ page, context, lab: labFor(page, baseUrl), proof });
  } catch (error) {
    crashed = error;
    await page.screenshot({ path: join(out, 'crash.png') }).catch(() => {});
  } finally {
    await browser.close();
  }
  if (crashed) report.checks.push({ label: '여정이 끝까지 감', ok: false, detail: crashed.message });
  proof.check('콘솔 오류 없음', report.console.length === 0, report.console.length ? report.console.slice(0, 5) : undefined);
  report.ok = report.checks.every((check) => check.ok);
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`${report.ok ? '통과' : '실패'}: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} · 증거: ${out}`);
  if (crashed) console.error(crashed);
  if (!report.ok) process.exitCode = 1;
}

const [command, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith('--')) args.push(rest[i]);
  else if (rest[i + 1] === undefined || rest[i + 1].startsWith('--')) flags[rest[i].slice(2)] = true;
  else flags[rest[i].slice(2)] = rest[++i];
}
const commands = { setup: () => setup(flags), launch, doctor, stop, drive: () => drive(args[0], flags) };
if (!commands[command]) {
  console.log('쓰는 법: lab.mjs <setup [--browser] | launch | doctor | drive <journey.mjs> [--out 폴더] [--viewport 1440x900] [--headed] | stop>');
  process.exit(command ? 1 : 0);
}
commands[command]().catch((error) => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
