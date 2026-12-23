#!/usr/bin/env node
// 아두이노 랩을 띄우고, 사용자처럼 조작하고, 증거를 남기는 도우미예요.
// 쓰는 법은 ../SKILL.md에 있어요. 이 파일은 프로젝트의 의존성을 쓰지 않아요.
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
// playwright-core는 프로젝트에 넣지 않아요. 프로젝트 밖의 캐시에 한 번만 깔아요.
const CACHE = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'verify-arduino-lab');
const PW_VERSION = '1.61.0';
const READY_PATH = '/lessons/board';
const READY_TEXT = '보드 알아보기';
// 헤드리스에서도 WebGL 장면이 그려지게 하는 실행 옵션이에요. macOS에서만 확인했어요.
const GPU_ARGS =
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

/** next dev가 적어 둔 잠금 파일에서 이 체크아웃의 개발 서버를 찾아요. 없거나 죽었으면 null이에요. */
function devServer() {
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
  const entry = join(CACHE, 'node_modules/playwright-core/package.json');
  if (!existsSync(entry)) throw new Error(`playwright-core가 없어요. 먼저 실행하세요: node ${process.argv[1]} setup`);
  const { chromium } = createRequire(entry)('playwright-core');
  return chromium;
}

async function openBrowser({ headed = false } = {}) {
  const chromium = await loadPlaywright();
  if (!existsSync(chromium.executablePath())) {
    throw new Error(`Chromium이 없어요. 먼저 실행하세요: node ${process.argv[1]} setup --browser`);
  }
  // 전체 브라우저를 새 헤드리스로 띄워요. headless shell은 WebGL 장면을 그리지 못할 수 있어요.
  return chromium.launch({ executablePath: chromium.executablePath(), headless: !headed, args: GPU_ARGS });
}

// ───────────── 명령 ─────────────

async function setup(flags) {
  mkdirSync(CACHE, { recursive: true });
  if (!existsSync(join(CACHE, 'package.json'))) writeFileSync(join(CACHE, 'package.json'), '{"private":true}\n');
  const installed = readJson(join(CACHE, 'node_modules/playwright-core/package.json'))?.version;
  if (installed !== PW_VERSION) {
    console.log(`playwright-core@${PW_VERSION}을 ${CACHE}에 깔아요.`);
    execFileSync('npm', ['install', `playwright-core@${PW_VERSION}`, '--no-audit', '--no-fund'], { cwd: CACHE, stdio: 'inherit' });
  }
  const chromium = await loadPlaywright();
  if (existsSync(chromium.executablePath())) return console.log(`준비됐어요. 브라우저: ${chromium.executablePath()}`);
  if (!flags.browser) {
    console.log('Chromium이 캐시에 없어요. 내려받으려면(150MB쯤): node ' + process.argv[1] + ' setup --browser');
    process.exitCode = 1;
    return;
  }
  execFileSync('node', [join(CACHE, 'node_modules/playwright-core/cli.js'), 'install', 'chromium'], { stdio: 'inherit' });
}

async function launch() {
  mkdirSync(WORK, { recursive: true });
  if (!existsSync(join(ROOT, 'node_modules/next'))) throw new Error('의존성이 없어요. 먼저 npm install을 실행하세요.');
  const running = devServer();
  if (running) {
    // 이 체크아웃에는 next dev가 하나만 뜰 수 있어요. 이미 떠 있으면 그대로 쓰고, 끌 때도 건드리지 않아요.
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
    const server = devServer();
    if (server && (await answers(server.url))) {
      writeFileSync(STATE, JSON.stringify({ ...server, devPid: server.pid, ours: true, group: child.pid }, null, 2));
      return console.log(`개발 서버를 띄웠어요: ${server.url} (기록: ${LOG})`);
    }
    if (!alive(child.pid) && !devServer()) break;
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
  const server = devServer();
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
    process.kill(-state.group, 'SIGTERM'); // 이 도우미가 띄운 프로세스 묶음만 꺼요.
    for (let i = 0; i < 20 && alive(state.devPid); i++) await sleep(250);
    console.log(`띄웠던 개발 서버를 껐어요 (pid ${state.devPid}).`);
  } else {
    console.log(state.ours ? '서버가 이미 꺼져 있어요.' : '빌려 쓴 서버라서 끄지 않아요.');
  }
  rmSync(STATE, { force: true });
  console.log(`증거는 남아 있어요: ${join(WORK, 'evidence')}`);
}

/** 1초 동안 requestAnimationFrame이 몇 번 도는지 세요. 가려진 창에서는 1쯤으로 떨어져요. */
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

/** 여정이 쓰는 조작이에요. 모두 사용자가 하는 일(주소 열기, 누르기, 화면 읽기)이에요. */
function labFor(page, baseUrl) {
  const lab = {
    baseUrl,
    /** 수업을 열고 3D 화면에 부품 카드가 놓일 때까지 기다려요. */
    async open(lessonId) {
      await page.goto(`${baseUrl}/lessons/${lessonId}`, { waitUntil: 'load' });
      await page.waitForSelector('#scene', { timeout: 60_000 });
      await page.waitForSelector('.callouts .callout.is-placed', { timeout: 30_000 });
      await page.waitForTimeout(600); // 카드가 제자리로 미끄러져 가는 동안은 찍거나 누르지 않아요.
    },
    /** 실행 기록에 지금 보이는 줄 */
    serial: () => page.locator('#serial-lines > *').allInnerTexts(),
    /** 실행 상태: idle, uploading, running */
    runState: () => page.locator('#serial-status').getAttribute('data-state'),
    /** 핀 표시의 글 (예: "13 HIGH"). 스케치가 멈춰 있으면 빈 글이에요. */
    pins: async () => ((await page.locator('#pin-readout').count()) ? (await page.locator('#pin-readout').innerText()).trim() : ''),
    /** 지금 보이는 스케치의 줄 */
    code: () => page.locator('#code .line').evaluateAll((lines) => lines.map((line) => line.getAttribute('data-text') ?? '')),
    /** 브라우저에 저장된 값: arduino-lab:* */
    storage: () =>
      page.evaluate(() =>
        Object.fromEntries(
          Object.keys(localStorage)
            .filter((key) => key.startsWith('arduino-lab:'))
            .map((key) => [key, JSON.parse(localStorage.getItem(key))]),
        ),
      ),
    /** 부품의 점이나 카드를 눌러 조작 카드를 열어요. */
    async inspect(partId) {
      await page.locator(`.callout[data-id="${partId}"]`).click();
      await page.waitForSelector('#inspector', { timeout: 5_000 });
    },
    /** ms 동안 핀 표시가 바뀐 때를 적어요: [{ at, text }] (at은 시작한 뒤의 ms) */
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
    /** 점퍼선에 지금 보이는 신호 꼬리표의 글 (예: ["5 V", "GND"]). 글이 있고 자리를 잡은 것만 세요. */
    tags: () => page.locator('.signal-tag.is-placed').evaluateAll((tags) => tags.map((tag) => tag.textContent).filter(Boolean).sort()),
    /**
     * 브라우저에 저장된 값 하나가 test를 만족할 때까지 기다렸다가 돌려줘요. 실험 값은 조금 늦게 저장돼요.
     * 끝내 만족하지 않으면 마지막에 읽은 값을 돌려줘요(확인은 여정이 해요).
     */
    async stored(key, test, timeout = 3_000) {
      let value;
      for (let waited = 0; waited <= timeout; waited += 100) {
        value = (await lab.storage())[key];
        if (test(value)) break;
        await page.waitForTimeout(100);
      }
      return value;
    },
    /**
     * 부품의 점 둘레(한 변 size px)를 찍어 둬요. LED가 켜졌는지는 3D 그림에만 있어서,
     * 같은 시점에서 찍은 두 장을 glow()로 견줘서 확인해요.
     */
    async snap(partId, size = 120) {
      const box = await page.locator(`.hotspot[data-id="${partId}"]`).boundingBox();
      const clip = { x: Math.round(box.x + box.width / 2 - size / 2), y: Math.round(box.y + box.height / 2 - size / 2), width: size, height: size };
      return (await page.screenshot({ clip })).toString('base64');
    },
    /**
     * before보다 after에서 불빛이 생긴 픽셀을 세요: 더 밝아지고 색도 더 짙어진 픽셀만요. { count, r, g, b }
     * 흰 꼬리표나 구슬, 사라진 전선은 거의 세지 않아요. r, g, b는 그 픽셀들의 평균 색이에요(없으면 0).
     * 잰 값: 브레드보드의 LED와 신호등 모듈은 켜지면 1000쯤, 꺼지면 200 아래. 보드의 L LED는 켜지면 38, 꺼지면 0.
     */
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
            const [max0, min0] = [Math.max(p[i], p[i + 1], p[i + 2]), Math.min(p[i], p[i + 1], p[i + 2])];
            const [max1, min1] = [Math.max(q[i], q[i + 1], q[i + 2]), Math.min(q[i], q[i + 1], q[i + 2])];
            if (max1 - max0 < 24 || max1 - min1 - (max0 - min0) < 24) continue;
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
  const server = devServer();
  const baseUrl = flags['base-url'] ?? (state && server && state.devPid === server.pid ? server.url : null);
  if (!baseUrl) throw new Error('이 실행이 확인한 서버가 없어요. launch와 doctor를 먼저 실행하세요.');
  const name = basename(file).replace(/\.mjs$/, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const out = resolve(flags.out ?? join(WORK, 'evidence', `${stamp}-${name}`));
  mkdirSync(out, { recursive: true });

  const [width, height] = (flags.viewport ?? '1440x900').split('x').map(Number);
  const browser = await openBrowser({ headed: Boolean(flags.headed) });
  // 새 컨텍스트는 localStorage가 비어 있어요. 사용자의 브라우저에 저장된 진도를 건드리지 않아요.
  const context = await browser.newContext({ viewport: { width, height }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const report = { journey: name, baseUrl, head: git('rev-parse', '--short', 'HEAD'), startedAt: new Date().toISOString(), checks: [], notes: {}, files: [], console: [] };
  // favicon.ico의 404는 앱에 아이콘 파일이 없어서 늘 나요. 그 밖의 오류는 모두 적어요.
  const allowed = ['/favicon.ico'];
  const logError = (line) => allowed.some((part) => line.includes(part)) || report.console.push(line);
  page.on('console', (msg) => msg.type() === 'error' && logError(`${msg.text()} (${msg.location().url})`));
  page.on('pageerror', (error) => logError(`pageerror: ${error.message}`));

  const proof = {
    dir: out,
    /** 확인 하나를 적어요. 틀려도 여정은 이어 가고, 끝에 실패로 보고해요. */
    check(label, ok, detail) {
      report.checks.push({ label, ok: Boolean(ok), detail });
      console.log(`${ok ? '✓' : '✗'} ${label}${detail === undefined ? '' : ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
    },
    note: (label, value) => (report.notes[label] = value),
    /** 일부러 내는 오류(예: 없는 주소의 404)를 미리 알려요. 그 글이 든 콘솔 오류는 세지 않아요. */
    allowConsole: (part) => allowed.push(part),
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
