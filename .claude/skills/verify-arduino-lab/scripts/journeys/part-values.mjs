const near = (value, target, slack = 70) => Math.abs(value - target) <= slack;
const ON_LINE = (ms, sec) => `  delay(${ms});   // ${sec}초 켜진 상태로 기다리기`;
const PRESSES_FROM_200_TO_500 = 6;
const VIEW_REFRAME_MS = 700;
const SCENE_RETURN_MS = 900;

export default async function ({ page, lab, proof }) {
  await lab.open('blink');
  proof.check('처음 코드는 기본값 200', (await lab.code()).includes(ON_LINE(200, 0.2)));

  const valueButton = page.locator('#code .code-param[data-param="onMs"]');
  await valueButton.click();
  await page.waitForSelector('#inspector');
  proof.check('값 단추를 누르면 L LED의 조작 카드가 열림', (await page.locator('#inspector-title').innerText()) === 'L LED');
  proof.check('초점이 그 값의 조절기에 있음', await page.evaluate(() => document.activeElement?.id === 'card-param-onMs'));

  for (let i = 0; i < PRESSES_FROM_200_TO_500; i++) await page.keyboard.press('ArrowRight');
  proof.check('조절기 옆의 값이 500 ms', (await page.locator('output[for="card-param-onMs"]').innerText()) === '500 ms');
  const code = await lab.code();
  proof.check('코드의 delay와 주석이 함께 바뀜', code.includes(ON_LINE(500, 0.5)), code.filter((line) => line.includes('delay(')));
  const values = await lab.stored('arduino-lab:values', (saved) => saved?.blink?.onMs === 500);
  proof.check('바꾼 값이 저장됨 (arduino-lab:values)', values?.blink?.onMs === 500, values);
  await proof.shot('1-value-500');

  await page.click('#run-from-part');
  await page.waitForSelector('#serial-status[data-state="running"]', { timeout: 5_000 });
  const seen = await lab.watchPins(3_000);
  const high = [];
  for (let i = 1; i < seen.length - 1; i++) if (seen[i].text.includes('HIGH')) high.push(seen[i + 1].at - seen[i].at);
  proof.check('실행하면 HIGH가 0.5초 이어짐', high.length >= 1 && high.every((ms) => near(ms, 500)), high);
  await page.click('#run-from-part');

  await page.click('#copy-code');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  proof.save('copied-sketch', copied);
  proof.check('"복사"가 지금 보이는 스케치를 줌', copied.trim() === (await lab.code()).join('\n').trim() && copied.includes('delay(500);'));

  await page.locator('#card-param-onMs').focus();
  await page.keyboard.press('Escape');
  proof.check('Esc로 카드가 닫힘', (await page.locator('#inspector').count()) === 0);
  proof.check('초점이 값 단추로 돌아옴', await page.evaluate(() => document.activeElement?.matches('.code-param[data-param="onMs"]') ?? false));

  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.callouts .callout.is-placed');
  proof.check('새로 고친 뒤에도 500', (await lab.code()).includes(ON_LINE(500, 0.5)));

  await lab.inspect('board-led');
  await page.click('#reset-part');
  proof.check('"기본값"이 그 카드의 값을 되돌림', (await lab.code()).includes(ON_LINE(200, 0.2)));
  await page.click('#close-inspector');

  await page.click('#view-toggle button[data-view="breadboard"]');
  await page.waitForSelector('.callout[data-id="led"].is-placed');
  await page.waitForTimeout(VIEW_REFRAME_MS);
  const dark = await lab.snap('led');
  await lab.inspect('led');
  await page.locator('#inspector [role="radio"]', { hasText: '파랑' }).click();
  const chosen = await lab.stored('arduino-lab:values', (saved) => saved?.blink?.color === 'blue');
  proof.check('LED 색을 파랑으로 고르면 저장됨', chosen?.blink?.color === 'blue', chosen);
  proof.check('색은 코드를 바꾸지 않음', (await lab.code()).includes(ON_LINE(200, 0.2)));
  await page.click('#run-from-part');
  await page.waitForFunction(() => document.querySelector('#pin-readout')?.textContent.includes('HIGH'), null, { timeout: 8_000 });
  await proof.shot('2-blue-led-lit');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(SCENE_RETURN_MS);
  await page.waitForFunction(() => document.querySelector('#pin-readout')?.textContent.includes('HIGH'), null, { timeout: 8_000 });
  const lit = await lab.glow(dark, await lab.snap('led'));
  proof.check('켜진 LED가 파랗게 보임', lit.count >= 400 && lit.b > lit.r, lit);
  await page.click('#run-sketch');
}
