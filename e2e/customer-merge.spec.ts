import { test, expect, request as pwRequest } from '@playwright/test';
import { DEMO_TENANTS, DEMO_PASSWORD, demoEmail, loginAsTenantAdmin } from './fixtures';

// "Kundenkarten zusammenführen": a second card for the same person (same name, other contact data)
// shows up in the duplicates panel; merging keeps one card with both notes and the phone number.
const API = process.env.E2E_API_URL ?? 'http://localhost:5067/api';
const SLUG = DEMO_TENANTS.professional;

test('Doppelte Kundenkarten finden und zusammenführen', async ({ page }) => {
  const api = await pwRequest.newContext();
  const login = await (await api.post(`${API}/auth/login`, { data: { tenantSlug: SLUG, email: demoEmail(SLUG), password: DEMO_PASSWORD } })).json();
  const auth = { Authorization: `Bearer ${login.token ?? login.data?.token}` };
  const stamp = Date.now();
  const email = `merge-${stamp}@example.de`;
  const keep = await (await api.post(`${API}/customers`, { headers: auth, data: { firstName: 'Merle', lastName: `Doppel${stamp}`, email, phone: null, notes: 'Hauttyp II' } })).json();
  // A second card for the same person with other contact details (e.g. typed at the front desk).
  const dup = await (await api.post(`${API}/customers`, { headers: auth, data: { firstName: 'Merle', lastName: `Doppel${stamp}`, email: `merle.privat-${stamp}@example.de`, phone: '0151 9998877', notes: 'Allergie Latex' } })).json();
  const keepId = keep.id ?? keep.data?.id;
  const dupId = dup.id ?? dup.data?.id;

  await loginAsTenantAdmin(page, SLUG);
  await page.goto('/admin/customers');
  const panel = page.getByTestId('duplicate-customers');
  await expect(panel).toBeVisible({ timeout: 20000 });
  await panel.getByRole('button', { name: /Anzeigen/ }).click();

  const group = panel.locator('div.rounded-xl', { hasText: `Doppel${stamp}` }).first();
  await expect(group).toContainText('Gleicher Name');
  await group.getByRole('radio', { name: new RegExp(`Behalten: Merle Doppel${stamp}`) }).first().check();
  await page.waitForTimeout(300);
  await group.screenshot({ path: test.info().outputPath('duplicate-group.png') });
  await group.getByRole('button', { name: 'Zusammenführen' }).click();
  await page.getByRole('button', { name: 'Zusammenführen' }).last().click(); // confirm dialog
  await expect(page.getByText(/Zusammengeführt:/)).toBeVisible({ timeout: 15000 });
  await expect(panel.locator('div.rounded-xl', { hasText: `Doppel${stamp}` })).toHaveCount(0);

  // Exactly one card left, with both notes and the phone number.
  const list = await (await api.get(`${API}/customers?search=Doppel${stamp}`, { headers: auth })).json();
  const items = list.items ?? list.data?.items ?? [];
  expect(items).toHaveLength(1);
  const survivorId = items[0].id;
  expect([keepId, dupId]).toContain(survivorId);
  const detail = await (await api.get(`${API}/customers/${survivorId}`, { headers: auth })).json();
  const d = detail.data ?? detail;
  expect(d.phone).toBe('0151 9998877');
  expect(d.notes).toContain('Hauttyp II');
  expect(d.notes).toContain('Allergie Latex');
  await api.dispose();
});

test('Warteliste erklärt das automatische Nachbesetzen, solange noch nichts angeboten wurde', async ({ page }) => {
  const api = await pwRequest.newContext();
  const login = await (await api.post(`${API}/auth/login`, { data: { tenantSlug: DEMO_TENANTS.starter, email: demoEmail(DEMO_TENANTS.starter), password: DEMO_PASSWORD } })).json();
  const res = await api.get(`${API}/waitlist/stats`, { headers: { Authorization: `Bearer ${login.token ?? login.data?.token}` } });
  const stats = res.ok() ? await res.json() : null;
  await api.dispose();
  test.skip(!stats || stats.total.offered > 0, 'Studio hat bereits angebotene Lücken');

  await loginAsTenantAdmin(page, DEMO_TENANTS.starter);
  await page.goto('/admin/waitlist');
  await expect(page.getByTestId('waitlist-refill-empty')).toContainText('Abgesagte Termine füllen sich automatisch', { timeout: 20000 });
});
