import { expect, test } from '@playwright/test';

const categoryId = '11111111-1111-4111-8111-111111111111';
const name = 'pc_menu_privacy';
const opens = (slug: string) => '/m/' + slug;
test.setTimeout(150_000);

test('visitor can skip, store and revoke choices independently per menu', async ({ page, context }) => {
  const batches: { slug: string; events: { eventName: string }[] }[] = [];
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.fulfill({ body: '' }));
  await page.route('**/api/v1/public/menu/**', async route => {
    const url = new URL(route.request().url());
    const [, slug, action] = /\/menu\/([^/]+)(?:\/([^/]+))?/.exec(url.pathname) ?? [];
    if (action === 'privacy') {
      const expiresAt = Date.now() + 180 * 86_400_000;
      if (route.request().method() === 'POST') {
        const { statistics } = route.request().postDataJSON();
        return route.fulfill({
          headers: { 'Set-Cookie': `${name}=${Number(statistics)}; Path=/api/v1/public/menu/${slug}; HttpOnly; SameSite=Strict; Max-Age=15552000` },
          json: { data: { statistics, expiresAt } },
        });
      }
      const cookie = (await route.request().allHeaders())['cookie'] ?? '';
      const choice = /pc_menu_privacy=([01])/.exec(cookie);
      return route.fulfill({ json: { data: choice ? { statistics: choice[1] === '1', expiresAt } : null } });
    }
    if (action === 'events') {
      batches.push({ slug, events: route.request().postDataJSON().events });
      return route.fulfill({ status: 202, json: { data: { accepted: 1 } } });
    }
    if (action) return route.fulfill({ status: 202, json: {} });
    return route.fulfill({ json: { success: true, data: {
      business: { name: slug, slug, welcomeBgType: 'color', welcomeBgColor: '#FFF5EF' },
      design: { templateKey: 'modern', heroBanners: [], homeBlocks: [], customConfig: {} },
      categories: [{ id: categoryId, name: 'Pratos', displayOrder: 0, isActive: true }],
      subcategories: [], items: [],
    } } });
  });

  const firstChoice = page.waitForResponse('**/api/v1/public/menu/bistro/privacy');
  await page.goto(opens('bistro'));
  expect(await (await firstChoice).json()).toEqual({ data: null });
  await expect(page.getByRole('region', { name: 'Sua privacidade' })).toBeVisible({ timeout: 15_000 });
  expect(await context.cookies()).toEqual([]);
  await page.locator('.btn-enter-menu').click();
  await expect(page.locator('.menu-main-shell')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('pc_analytics_session:bistro'))).toBeNull();
  expect(batches).toEqual([]);

  await page.reload();
  await page.getByRole('button', { name: 'Aceitar todos', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Sua privacidade' })).toHaveCount(0);
  await expect.poll(async () => (await context.cookies()).filter(c => c.name === name)).toEqual([
    expect.objectContaining({ name, value: '1', httpOnly: true, sameSite: 'Strict', path: '/api/v1/public/menu/bistro' }),
  ]);
  expect(batches).toEqual([]);
  const persistedChoice = page.waitForResponse('**/api/v1/public/menu/bistro/privacy', { timeout: 30_000 });
  await page.reload();
  expect((await (await persistedChoice).json()).data.statistics).toBe(true);
  await expect.poll(() => batches.some(batch => batch.slug === 'bistro' && batch.events.some(event => event.eventName === 'MENU_VIEW')), { timeout: 20_000 }).toBe(true);
  await page.locator('.btn-enter-menu').click();
  await page.getByRole('navigation', { name: 'Privacidade', exact: true }).getByRole('button').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Só essenciais' }).click();
  await expect(page.getByRole('dialog').getByText('Preferência salva.')).toBeVisible();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pc_analytics_session:bistro'))).toBeNull();
  const count = batches.length;
  const revokedChoice = page.waitForResponse('**/api/v1/public/menu/bistro/privacy', { timeout: 30_000 });
  await page.reload();
  expect((await (await revokedChoice).json()).data.statistics).toBe(false);
  await expect(page.locator('.btn-enter-menu')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Sua privacidade' })).toHaveCount(0);
  expect(batches).toHaveLength(count);

  await page.goto(opens('outra-loja'));
  await expect(page.getByRole('region', { name: 'Sua privacidade' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Só essenciais' }).click();
  await expect(page.getByRole('region', { name: 'Sua privacidade' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Sua privacidade' })).toHaveCount(0);
  expect(batches.some(batch => batch.slug === 'outra-loja')).toBe(false);
});
