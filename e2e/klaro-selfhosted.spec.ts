import { expect, test } from '@playwright/test';

// Vor der Cookie-Auswahl darf die Seite keine fremden Server abrufen.
test('Cookie-Banner kommt vom eigenen Server', async ({ page, baseURL }) => {
  const own = new URL(baseURL!).host;
  const foreign: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (/^https?:$/.test(url.protocol) && url.hostname !== 'localhost' && url.host !== own) foreign.push(request.url());
  });
  await page.goto('/admin/login');
  await expect(page.locator('.klaro .cookie-notice')).toBeVisible();
  expect(foreign).toEqual([]);
});
