const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SCENE_RETURN_MS = 900;
const EMPTY_SCENE_SPOT = { x: 12, y: 12 };

export default async function ({ page, lab, proof }) {
  let dark = null;
  async function lookWithCardClosed() {
    if (await page.locator('#inspector').count()) await page.keyboard.press('Escape');
    await page.waitForTimeout(SCENE_RETURN_MS);
    const shot = await lab.snap('lamp');
    dark ??= shot;
    return { tags: await lab.tags(), glow: (await lab.glow(dark, shot)).count };
  }
  async function changeBoardValue(change) {
    await lab.inspect('board');
    await change();
  }
  const togglePower = () => page.locator('#inspector label.switch', { hasText: 'USB 전원' }).click();
  const cut = (label) => page.locator('#inspector [role="radio"]', { hasText: label }).click();

  await lab.open('circuit');
  proof.check('스케치가 없는 수업이라 실행 단추가 없음', (await page.locator('#run-sketch').count()) === 0);
  const off = await lookWithCardClosed();
  proof.check('처음에는 전원이 꺼져 있어 꼬리표가 없음', same(off.tags, []), off.tags);
  await proof.shot('1-power-off');

  await changeBoardValue(togglePower);
  const stored = await lab.stored('arduino-lab:values', (saved) => saved?.circuit?.power === true);
  proof.check('전원 값이 저장됨 (arduino-lab:values)', stored?.circuit?.power === true, stored);
  const on = await lookWithCardClosed();
  proof.check('전원을 켜면 두 선에 5 V와 GND 꼬리표', same(on.tags, ['5 V', 'GND']), on.tags);
  proof.check('LED가 켜져 보임', on.glow >= 400, on.glow);
  await proof.shot('2-power-on');

  await changeBoardValue(() => cut('GND 선 빼기'));
  const note = await page.locator('#inspector .param-note').innerText();
  proof.check('안내 글이 돌아갈 길이 없다고 알려 줌', note.includes('돌아갈 길이 없어서'), note);
  const noGnd = await lookWithCardClosed();
  proof.check('GND 선을 빼면 5 V 꼬리표만 남음', same(noGnd.tags, ['5 V']), noGnd.tags);
  proof.check('LED가 꺼져 보임 (GND 선)', noGnd.glow <= 200, noGnd.glow);
  await proof.shot('3-gnd-unplugged');

  await changeBoardValue(() => cut('5V 선 빼기'));
  const no5v = await lookWithCardClosed();
  proof.check('5V 선을 빼면 GND 꼬리표만 남음', same(no5v.tags, ['GND']), no5v.tags);
  proof.check('LED가 꺼져 보임 (5V 선)', no5v.glow <= 200, no5v.glow);

  await changeBoardValue(() => cut('모두 연결'));
  const again = await lookWithCardClosed();
  proof.check('다시 모두 이으면 켜지고 꼬리표가 둘', same(again.tags, ['5 V', 'GND']) && again.glow >= 400, again);

  await page.click('#flow-toggle');
  await page.waitForTimeout(500);
  proof.check('"전류 흐름"을 끄면 꼬리표가 사라짐', same(await lab.tags(), []) && (await page.locator('#flow-toggle').getAttribute('aria-pressed')) === 'false');
  proof.check('고른 것이 저장됨 (arduino-lab:flow)', (await lab.storage())['arduino-lab:flow'] === false, (await lab.storage())['arduino-lab:flow']);
  proof.check('구슬과 꼬리표만 꺼지고 LED는 켜진 그대로', (await lookWithCardClosed()).glow >= 400);
  await page.locator('#scene').click({ position: EMPTY_SCENE_SPOT });
  await page.keyboard.press('f');
  await page.waitForTimeout(700);
  proof.check('F로 다시 켬', (await page.locator('#flow-toggle').getAttribute('aria-pressed')) === 'true' && same(await lab.tags(), ['5 V', 'GND']), await lab.tags());

  await page.click('#view-toggle button[data-view="module"]');
  await page.waitForSelector('.callout[data-id="lamp"].is-placed');
  proof.check('보기가 저장됨 (arduino-lab:view)', (await lab.storage())['arduino-lab:view'] === 'module');
  proof.check('보기를 바꿔도 전원은 켜진 그대로라 꼬리표가 둘', same((await lookWithCardClosed()).tags, ['5 V', 'GND']));
  await changeBoardValue(togglePower);
  dark = null;
  const end = await lookWithCardClosed();
  proof.check('전원을 끄면 꼬리표가 없음', same(end.tags, []), end.tags);
  await changeBoardValue(togglePower);
  const module = await lookWithCardClosed();
  proof.check('모듈 보기에서 전원을 켜면 신호등의 빨간 불이 켜지고 꼬리표가 둘', same(module.tags, ['5 V', 'GND']) && module.glow >= 400, module);
  await proof.shot('4-module-view');
}
