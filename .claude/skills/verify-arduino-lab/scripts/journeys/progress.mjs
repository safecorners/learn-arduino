// 확인 항목, 진도, 수업 옮기기 (features/progress.md).
const text = (page, selector) => page.locator(selector).innerText();

export default async function ({ page, lab, proof }) {
  // "/"는 첫 수업으로 가요.
  await page.goto(lab.baseUrl + '/', { waitUntil: 'load' });
  await page.waitForURL('**/lessons/board');
  await page.waitForSelector('.callouts .callout.is-placed');
  proof.check('"/"가 첫 수업(board)으로 감', page.url().endsWith('/lessons/board'));
  proof.check('처음 진도는 0/4', (await text(page, '#progress-text')) === '0/4');

  // board는 실행과 확인을 둘 다 해야 끝나요.
  await page.click('#tab-checks');
  proof.check('남은 일을 알려 줌: 실행과 확인', (await text(page, '#checks-left')).includes('스케치를 실행하고'), await text(page, '#checks-left'));
  const boxes = page.locator('#lesson-checks input[type="checkbox"]');
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
  proof.check('확인 탭의 수가 2/2', (await text(page, '#tab-checks')).includes('2/2'), await text(page, '#tab-checks'));
  proof.check('확인만으로는 끝나지 않음', (await text(page, '#progress-text')) === '0/4', await text(page, '#checks-left'));
  await page.click('#run-sketch');
  await page.waitForSelector('#serial-status[data-state="running"]', { timeout: 5_000 });
  proof.check('실행까지 하면 "수업을 끝냈어요."', (await text(page, '#checks-left')) === '수업을 끝냈어요.', await text(page, '#checks-left'));
  proof.check('진도가 1/4', (await text(page, '#progress-text')) === '1/4');
  await page.click('#run-sketch');
  await proof.shot('1-board-finished');

  // 새로 고쳐도 남아요.
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.callouts .callout.is-placed');
  await page.click('#tab-checks');
  proof.check('새로 고친 뒤에도 체크와 진도가 남음', (await text(page, '#progress-text')) === '1/4' && (await boxes.nth(0).isChecked()) && (await boxes.nth(1).isChecked()));
  const storage = await lab.storage();
  proof.save('storage', storage);
  proof.check('저장된 값: done에 board, checks에 두 항목', storage['arduino-lab:done']?.includes('board') && storage['arduino-lab:checks']?.board?.length === 2);

  // 수업 옮기기: 위쪽 바의 "다음", 단축키 ] [, 목록
  await page.click('#next-lesson');
  await page.waitForURL('**/lessons/circuit');
  proof.check('"다음"이 circuit으로 감', (await text(page, '#lesson-title')).includes('전기가 흐르는 길 만들기'));

  // circuit은 스케치가 없어서 확인만으로 끝나요.
  await page.waitForSelector('.callouts .callout.is-placed');
  await page.click('#tab-checks');
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
  proof.check('스케치가 없는 수업은 확인만으로 끝남: 2/4', (await text(page, '#progress-text')) === '2/4');
  await boxes.nth(0).uncheck();
  proof.check('체크를 풀면 진도가 다시 1/4', (await text(page, '#progress-text')) === '1/4');

  await page.locator('#scene').click({ position: { x: 12, y: 12 } });
  await page.keyboard.press(']');
  await page.waitForURL('**/lessons/meet');
  proof.check('] 로 다음 수업(meet)', true);
  await page.keyboard.press('[');
  await page.waitForURL('**/lessons/circuit');
  proof.check('[ 로 이전 수업(circuit)', true);
  await page.click('#lesson-list a[href="/lessons/blink"]');
  await page.waitForURL('**/lessons/blink');
  proof.check('목록에서 고른 수업이 지금 수업으로 표시됨', (await page.locator('#lesson-list a[aria-current="page"]').getAttribute('href')) === '/lessons/blink');
  proof.check('마지막 수업에서는 "다음"이 흐려짐', (await page.locator('#next-lesson').getAttribute('aria-disabled')) === 'true');

  // 내려 둔 수업의 주소. 이 404는 일부러 내는 것이라 콘솔 오류로 세지 않아요.
  proof.allowConsole('/lessons/knob');
  const response = await page.goto(lab.baseUrl + '/lessons/knob', { waitUntil: 'load' });
  proof.check('없는 수업은 404', response.status() === 404);
  proof.check('안내와 지금 있는 수업 넷의 링크', (await text(page, '#not-found-title')).includes('찾는 수업이 없어요') && (await page.locator('a[href^="/lessons/"]').count()) === 4);
  await proof.shot('2-not-found');
}
