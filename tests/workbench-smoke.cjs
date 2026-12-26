const { chromium } = require('playwright');
(async () => {
  const target = process.env.WORKBENCH_PATH;
  if (!target) throw new Error('WORKBENCH_PATH is required');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto('http://127.0.0.1:4173/' + target, { waitUntil: 'domcontentloaded' });
    for (const selector of ['#mapview', '#calculators', '#decision', '#sources', '#rankbtn']) {
      if (!(await page.locator(selector).count())) throw new Error('Missing workbench component: ' + selector);
    }
    await page.locator('#calcresult strong').waitFor({ state: 'visible' });
    let calc = (await page.locator('#calcresult strong').textContent()).trim();
    if (!calc || calc === '—' || calc === 'Check inputs') throw new Error('Initial calculator did not produce a valid result: ' + calc);
    await page.locator('#rankresult table tbody tr').first().waitFor({ state: 'visible' });
    if ((await page.locator('.barrow').count()) < 2) throw new Error('TOPSIS score chart did not render');
    const before = calc;
    await page.locator('#v0').fill('12345');
    await page.waitForTimeout(100);
    calc = (await page.locator('#calcresult strong').textContent()).trim();
    if (!calc || calc === before) throw new Error('Calculator did not react to input changes');
    await page.locator('#w0').fill('0.55');
    await page.locator('#rankbtn').click();
    if (!(await page.locator('#rankresult table tbody tr').count())) throw new Error('Decision ranking did not update');
    const mapBox = await page.locator('#mapview').boundingBox();
    if (!mapBox || mapBox.width < 100 || mapBox.height < 100) throw new Error('Map viewport has no usable dimensions');
    if (errors.length) throw new Error('Uncaught browser errors: ' + errors.join('; '));
    console.log('Workbench browser smoke passed: map viewport, calculator, TOPSIS table and chart, reactive inputs.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });