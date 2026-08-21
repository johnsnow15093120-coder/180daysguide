import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

await page.goto('http://localhost:4173');
await page.waitForTimeout(1200);
await page.screenshot({ path: '/tmp/rocketday-shots/1-onboarding.png' });

await page.getByText('Continue').click(); await page.waitForTimeout(200);
await page.screenshot({ path: '/tmp/rocketday-shots/2-onboarding.png' });

await page.getByText('Continue').click(); await page.waitForTimeout(200);
await page.getByText('Continue').click(); await page.waitForTimeout(200);
await page.getByText('Create Your First Mission').click(); await page.waitForTimeout(300);
await page.screenshot({ path: '/tmp/rocketday-shots/3-mission-create.png' });

await page.getByPlaceholder('Mission name — e.g. Build my new store').fill('Launch the new store');
await page.keyboard.press('Enter');
await page.getByPlaceholder('Objective 1').fill('Finish landing page'); await page.keyboard.press('Enter');
await page.locator('input[placeholder="Objective 2"]').fill('Create ad creatives'); await page.keyboard.press('Enter');
await page.locator('input[placeholder="Objective 3"]').fill('Launch campaign'); await page.keyboard.press('Enter');
await page.locator('input[placeholder="Objective 4"]').fill('Announce on social');
await page.screenshot({ path: '/tmp/rocketday-shots/4-mission-create-filled.png' });
await page.getByRole('button', { name: 'Create Mission' }).last().click();
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/rocketday-shots/5-mission-control.png' });

// select a task to show right panel
await page.getByText('Finish landing page').click();
await page.waitForTimeout(300);
await page.screenshot({ path: '/tmp/rocketday-shots/6-task-detail.png' });

// complete a couple tasks
for (let i = 0; i < 2; i++) {
  const btn = page.locator('button[aria-label="Complete objective"]').first();
  if (await btn.count() > 0) { await btn.click(); await page.waitForTimeout(500); }
}
await page.screenshot({ path: '/tmp/rocketday-shots/7-progress.png' });

// command palette
await page.keyboard.press('Meta+k');
await page.waitForTimeout(200);
await page.screenshot({ path: '/tmp/rocketday-shots/8-command-palette.png' });
await page.keyboard.press('Escape');

// today view
await page.keyboard.press('Meta+2');
await page.waitForTimeout(200);
await page.screenshot({ path: '/tmp/rocketday-shots/9-today.png' });

// finish remaining tasks to trigger launch
await page.keyboard.press('Meta+1');
await page.waitForTimeout(200);
for (let i = 0; i < 2; i++) {
  const btn = page.locator('button[aria-label="Complete objective"]').first();
  if (await btn.count() > 0) { await btn.click(); await page.waitForTimeout(600); }
}
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/rocketday-shots/10-launch-sequence.png' });
await page.waitForTimeout(3500);
await page.screenshot({ path: '/tmp/rocketday-shots/11-mission-success.png' });

await browser.close();
