// 조작 카드에서 값 바꾸기 (features/part-values.md). blink 수업에서 값 → 코드 → 동작 → 복사 → 저장을 따라가요.
const near = (value, target, slack = 70) => Math.abs(value - target) <= slack;
const ON_LINE = (ms, sec) => `  delay(${ms});   // ${sec}초 켜진 상태로 기다리기`;

export default async function ({ page, lab, proof }) {
  await lab.open('blink');
  proof.check('처음 코드는 기본값 200', (await lab.code()).includes(ON_LINE(200, 0.2)));

  // 들머리 1: 코드의 값 단추 → 그 값이 있는 부품의 조작 카드
  const valueButton = page.locator('#code .code-param[data-param="onMs"]');
  await valueButton.click();
  await page.waitForSelector('#inspector');
  proof.check('값 단추를 누르면 L LED의 조작 카드가 열림', (await page.locator('#inspector-title').innerText()) === 'L LED');
  proof.check('초점이 그 값의 조절기에 있음', await page.evaluate(() => document.activeElement?.id === 'card-param-onMs'));

  // 조절기를 키보드로 200 → 500 (50씩 여섯 번)
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  proof.check('조절기 옆의 값이 500 ms', (await page.locator('output[for="card-param-onMs"]').innerText()) === '500 ms');
  const code = await lab.code();
  proof.check('코드의 delay와 주석이 함께 바뀜', code.includes(ON_LINE(500, 0.5)), code.filter((line) => line.includes('delay(')));
  const values = await lab.stored('arduino-lab:values', (saved) => saved?.blink?.onMs === 500);
  proof.check('바꾼 값이 저장됨 (arduino-lab:values)', values?.blink?.onMs === 500, values);
  await proof.shot('1-value-500');

  // 바꾼 값대로 동작해요.
  await page.click('#run-from-part');
  await page.waitForSelector('#serial-status[data-state="running"]', { timeout: 5_000 });
  const seen = await lab.watchPins(3_000);
  const high = [];
  for (let i = 1; i < seen.length - 1; i++) if (seen[i].text.includes('HIGH')) high.push(seen[i + 1].at - seen[i].at);
  proof.check('실행하면 HIGH가 0.5초 이어짐', high.length >= 1 && high.every((ms) => near(ms, 500)), high);
  await page.click('#run-from-part');

  // 복사한 스케치는 지금 값이 채워진 코드예요.
  await page.click('#copy-code');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  proof.save('copied-sketch', copied);
  proof.check('"복사"가 지금 보이는 스케치를 줌', copied.trim() === (await lab.code()).join('\n').trim() && copied.includes('delay(500);'));

  // Esc로 닫으면 누른 값 단추로 초점이 돌아와요.
  await page.locator('#card-param-onMs').focus();
  await page.keyboard.press('Escape');
  proof.check('Esc로 카드가 닫힘', (await page.locator('#inspector').count()) === 0);
  proof.check('초점이 값 단추로 돌아옴', await page.evaluate(() => document.activeElement?.matches('.code-param[data-param="onMs"]') ?? false));

  // 새로 고쳐도 남아요.
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.callouts .callout.is-placed');
  proof.check('새로 고친 뒤에도 500', (await lab.code()).includes(ON_LINE(500, 0.5)));

  // 들머리 2: 부품 카드 → 조작 카드 → "기본값"
  await lab.inspect('board-led');
  await page.click('#reset-part');
  proof.check('"기본값"이 그 카드의 값을 되돌림', (await lab.code()).includes(ON_LINE(200, 0.2)));
  await page.click('#close-inspector');

  // 들머리 3: 브레드보드 보기의 LED → 색 고르기
  await page.click('#view-toggle button[data-view="breadboard"]');
  await page.waitForSelector('.callout[data-id="led"].is-placed');
  await page.waitForTimeout(700); // 보기를 바꾸면 시점이 다시 맞춰져요.
  const dark = await lab.snap('led');
  await lab.inspect('led');
  await page.locator('#inspector [role="radio"]', { hasText: '파랑' }).click();
  const chosen = await lab.stored('arduino-lab:values', (saved) => saved?.blink?.color === 'blue');
  proof.check('LED 색을 파랑으로 고르면 저장됨', chosen?.blink?.color === 'blue', chosen);
  proof.check('색은 코드를 바꾸지 않음', (await lab.code()).includes(ON_LINE(200, 0.2)));
  await page.click('#run-from-part');
  await page.waitForFunction(() => document.querySelector('#pin-readout')?.textContent.includes('HIGH'), null, { timeout: 8_000 });
  await proof.shot('2-blue-led-lit');
  // 카드를 닫아 장면이 처음 자리로 돌아온 뒤에, 켜지기 전에 찍어 둔 것과 견줘요.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  await page.waitForFunction(() => document.querySelector('#pin-readout')?.textContent.includes('HIGH'), null, { timeout: 8_000 });
  const lit = await lab.glow(dark, await lab.snap('led'));
  proof.check('켜진 LED가 파랗게 보임', lit.count >= 400 && lit.b > lit.r, lit);
  await page.click('#run-sketch');
}
