const near = (value, target, slack = 70) => Math.abs(value - target) <= slack;
const EMPTY_SCENE_SPOT = { x: 12, y: 12 };
const MEET_INTERVAL_MS = 100;

function completePhasesMs(seen) {
  const out = { HIGH: [], LOW: [] };
  for (let i = 1; i < seen.length - 1; i++) {
    const level = seen[i].text.includes('HIGH') ? 'HIGH' : 'LOW';
    out[level].push(seen[i + 1].at - seen[i].at);
  }
  return out;
}

export default async function ({ page, lab, proof }) {
  await lab.open('blink');
  proof.check('처음에는 대기 상태', (await lab.runState()) === 'idle' && (await lab.pins()) === '');
  const dark = await lab.snap('board-led');
  await proof.shot('1-before');

  await page.click('#run-sketch');
  proof.check('실행을 누르면 업로드 중', (await lab.runState()) === 'uploading');
  await page.waitForSelector('#serial-status[data-state="running"]', { timeout: 5_000 });
  proof.check('단추가 "■ 멈춤"으로 바뀜', (await page.locator('#run-sketch').innerText()) === '■ 멈춤');
  const seen = await lab.watchPins(3_300);
  proof.save('pin-changes', seen);
  const { HIGH, LOW } = completePhasesMs(seen);
  proof.check('13번 핀이 0.2초 HIGH, 0.8초 LOW로 되풀이', HIGH.length >= 2 && HIGH.every((ms) => near(ms, 200)) && LOW.every((ms) => near(ms, 800)), { HIGH, LOW });

  await page.waitForFunction(() => document.querySelector('#pin-readout')?.textContent.includes('HIGH'));
  const lit = await lab.glow(dark, await lab.snap('board-led'));
  await proof.shot('2-running-high');
  proof.check('HIGH일 때 보드의 L LED가 켜져 보임', lit.count >= 20, lit);
  const active = await page.locator('#code .line.is-active').getAttribute('data-text');
  proof.check('실행 중인 줄을 강조', Boolean(active), active);
  const lines = await lab.serial();
  proof.save('serial', lines);
  proof.check(
    '실행 기록에 업로드 안내와 핀이 바뀐 것이 순서대로 남음',
    ['스케치 컴파일 중…', '보드에 업로드 중…', '업로드 완료.', 'LED_BUILTIN(13) → HIGH', 'LED_BUILTIN(13) → LOW'].every((line, i) => lines[i] === line),
    lines.slice(0, 5),
  );

  await page.click('#run-sketch');
  proof.check('멈추면 대기로 돌아가고 핀 표시가 비워짐', (await lab.runState()) === 'idle' && (await lab.pins()) === '');
  const stopped = (await lab.serial()).length;
  await page.waitForTimeout(1_200);
  const off = await lab.glow(dark, await lab.snap('board-led'));
  proof.check('멈추면 L LED가 꺼져 보임', off.count <= 5, off);
  proof.check('멈춘 뒤에는 실행 기록이 늘지 않음', (await lab.serial()).length === stopped);
  const storage = await lab.storage();
  proof.check('실행해 본 수업으로 저장됨 (arduino-lab:done)', storage['arduino-lab:done']?.includes('blink'), storage['arduino-lab:done']);
  proof.check('진도가 1/4', (await page.locator('#progress-text').innerText()) === '1/4');

  await page.locator('#scene').click({ position: EMPTY_SCENE_SPOT });
  await page.keyboard.press('Space');
  await page.waitForSelector('#serial-status[data-state="running"]', { timeout: 5_000 });
  proof.check('Space로 실행', true);
  await page.keyboard.press('Space');
  proof.check('Space로 멈춤', (await lab.runState()) === 'idle');

  await lab.inspect('board-led');
  await page.click('#run-from-part');
  await page.waitForSelector('#serial-status[data-state="running"]', { timeout: 5_000 });
  proof.check('조작 카드의 단추도 "■ 멈춤"으로 바뀜', (await page.locator('#run-from-part').innerText()) === '■ 멈춤');
  await proof.shot('3-running-from-card');
  await page.click('#run-from-part');
  proof.check('조작 카드에서 멈춤', (await lab.runState()) === 'idle');

  await lab.open('meet');
  await page.locator('#code .code-param[data-param="interval"]').first().click();
  await page.waitForSelector('#inspector');
  await page.locator('#card-param-interval').focus();
  await page.keyboard.press('Home');
  proof.check('meet: 간격을 100 ms로 줄임', (await page.locator('output[for="card-param-interval"]').innerText()) === '100 ms');
  await page.click('#run-from-part');
  await page.waitForSelector('#serial-status[data-state="running"]', { timeout: 5_000 });
  const beats = (await lab.watchPins(3_300)).slice(1).map((change) => change.at);
  const late = beats.map((at, k) => at - beats[0] - k * MEET_INTERVAL_MS);
  proof.save('meet-pin-changes', { beats, late });
  proof.check('meet: 30번 넘게 깜빡여도 밀린 시간이 한 프레임(40ms) 안', beats.length >= 31 && late.every((ms) => Math.abs(ms) <= 40), { changes: beats.length, last: late.at(-1) });
  const meetLines = (await lab.serial()).slice(3, 7);
  proof.check(
    'meet: 실행 기록에 HIGH, LOW가 번갈아 남음',
    meetLines.join('|') === ['HIGH', 'LOW', 'HIGH', 'LOW'].map((level) => `LED_BUILTIN(13) → ${level}`).join('|'),
    meetLines,
  );
  await page.click('#run-from-part');
  proof.check('meet: 조작 카드에서 멈춤', (await lab.runState()) === 'idle');
}
