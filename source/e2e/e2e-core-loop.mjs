import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await browser.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));

await page.goto('http://localhost:4173');
await page.waitForTimeout(1500);

// Onboarding screen
await page.getByText('Continue').click();
await page.waitForTimeout(200);
await page.getByText('Continue').click();
await page.waitForTimeout(200);
await page.getByText('Continue').click();
await page.waitForTimeout(200);
await page.getByText('Create Your First Mission').click();
await page.waitForTimeout(300);

// Mission creation modal
await page.getByPlaceholder('Mission name — e.g. Build my new store').fill('Win the Day');
await page.keyboard.press('Enter');
await page.getByPlaceholder('Objective 1').fill('Choose the most important task');
await page.keyboard.press('Enter');
await page.locator('input[placeholder="Objective 2"]').fill('Deep work session');
await page.keyboard.press('Enter');
await page.locator('input[placeholder="Objective 3"]').fill('Move your body');
await page.getByRole('button', { name: 'Create Mission' }).last().click();
await page.waitForTimeout(500);

const missionTitle = await page.getByText('WIN THE DAY').isVisible();
console.log('mission visible:', missionTitle);

// Complete tasks one by one via first circular control
for (let i = 0; i < 3; i++) {
  const btn = page.locator('button[aria-label="Complete objective"]').first();
  if (await btn.count() > 0) {
    await btn.click();
    await page.waitForTimeout(400);
  }
}
await page.waitForTimeout(3000);
const success = await page.getByText('Mission Success').isVisible().catch(() => false);
console.log('mission success screen:', success);
if (success) {
  await page.getByText('Continue').click();
}

// Command palette
await page.keyboard.press('Meta+k');
await page.waitForTimeout(200);
const paletteVisible = await page.getByPlaceholder('Search commands, tasks, missions…').isVisible().catch(() => false);
console.log('command palette open:', paletteVisible);
await page.keyboard.press('Escape');

// Stats/History pages
await page.keyboard.press('Meta+1');
await page.waitForTimeout(200);

console.log('console/page errors:', JSON.stringify(errors.slice(0, 20)));
await browser.close();
