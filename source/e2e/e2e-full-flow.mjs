import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await browser.newPage();
const errs=[];
page.on('pageerror', e=>errs.push(String(e)));
page.on('console', m=>{ if(m.type()==='error') errs.push(m.text()); });
await page.goto('http://localhost:4173');
await page.waitForTimeout(1200);
await page.getByText('Continue').click(); await page.waitForTimeout(150);
await page.getByText('Continue').click(); await page.waitForTimeout(150);
await page.getByText('Continue').click(); await page.waitForTimeout(150);
await page.getByText('Create Your First Mission').click(); await page.waitForTimeout(300);
await page.getByPlaceholder('Mission name — e.g. Build my new store').fill('Win the Day');
await page.keyboard.press('Enter');
await page.getByPlaceholder('Objective 1').fill('Task A'); await page.keyboard.press('Enter');
await page.locator('input[placeholder="Objective 2"]').fill('Task B'); await page.keyboard.press('Enter');
await page.locator('input[placeholder="Objective 3"]').fill('Task C');
await page.getByRole('button', { name: 'Create Mission' }).last().click();
await page.waitForTimeout(500);
for (let i = 0; i < 3; i++) {
  const btn = page.locator('button[aria-label="Complete objective"]').first();
  if (await btn.count() > 0) { await btn.click(); await page.waitForTimeout(400); }
}
await page.getByText('Skip').click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Continue' }).click();
await page.waitForTimeout(400);
console.log('after continue:', (await page.innerText('body')).slice(0, 200));

// Undo test: create a task in Today, complete then undo
await page.keyboard.press('Meta+2');
await page.waitForTimeout(200);
await page.getByPlaceholder('Add a task for today…').fill('Undo test task');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
await page.locator('button[aria-label="Complete objective"]').first().click();
await page.waitForTimeout(200);
const undoVisible = await page.getByText('Undo').first().isVisible();
console.log('undo toast visible:', undoVisible);
await page.getByRole('button', { name: 'Undo', exact: true }).click();
await page.waitForTimeout(200);

// Quick capture
await page.keyboard.press('Meta+Shift+ ');
await page.waitForTimeout(200);
const qcVisible = await page.getByPlaceholder(/What needs to happen/).isVisible().catch(()=>false);
console.log('quick capture visible:', qcVisible);
if (qcVisible) {
  await page.getByPlaceholder(/What needs to happen/).fill('Ship the report tomorrow');
  await page.keyboard.press('Enter');
}
await page.waitForTimeout(200);

// History & Stats
await page.getByText('History').click();
await page.waitForTimeout(200);
console.log('history text:', (await page.innerText('body')).includes('WIN THE DAY') || (await page.innerText('body')).includes('Win the Day'));
await page.getByText('Stats').click();
await page.waitForTimeout(200);
console.log('stats text sample:', (await page.innerText('body')).slice(0, 150));

// reload to verify persistence
await page.reload();
await page.waitForTimeout(1500);
console.log('after reload onboarded (no onboarding screen):', !(await page.getByText('YOUR DAY').isVisible().catch(()=>false)));

console.log('ERRORS:', errs.join(' | '));
await browser.close();
