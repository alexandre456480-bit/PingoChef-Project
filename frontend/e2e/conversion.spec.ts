import { expect, test } from '@playwright/test';

test('public form keeps campaign parameters and prepares a WhatsApp message after consent', async ({ page }) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'sendBeacon', { value: (endpoint: string, body: Blob) => {
      void body.text().then(value => { document.body.dataset['recordedEvents'] = value; });
      document.body.dataset['conversionEndpoint'] = endpoint;
      return true;
    }});
    window.open = url => {
      document.body.dataset['whatsappTarget'] = String(url);
      return null;
    };
  });

  await page.goto('/formulario?utm_source=instagram&utm_campaign=dezembro');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('vitrine que vende');
  await expect(page.locator('.menus img')).toHaveCount(3);
  for (const image of await page.locator('.menus img').all()) {
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  for (const width of [320, 768, 1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole('link', { name: 'Quero testar por 15 dias' }).click();
  await expect(page).toHaveURL(/utm_campaign=dezembro#solicitar-acesso$/);
  const form = page.locator('form');
  await expect(form.locator('input')).toHaveCount(4);
  await expect(page.locator('.mobile-cta')).toBeHidden();
  const submit = form.getByRole('button', { name: 'Solicitar acesso pelo WhatsApp' });
  await submit.click();
  await expect(form.getByText('Informe sua cidade.')).toBeVisible();
  await expect(page.locator('body')).not.toHaveAttribute('data-whatsapp-target');
  await expect(page.locator('body')).not.toHaveAttribute('data-recorded-events');

  await page.locator('footer summary').click();
  await page.locator('footer').getByRole('button', { name: 'Permitir estatísticas' }).click();
  await form.getByLabel('Nome', { exact: true }).fill('João & Ana');
  await form.getByLabel('Nome do estabelecimento').fill('Café do Centro');
  await form.getByLabel('Cidade').fill('Goiânia - GO');
  await submit.click();
  const target = new URL((await page.locator('body').getAttribute('data-whatsapp-target'))!);
  expect(target.origin + target.pathname).toBe('https://wa.me/5562981051592');
  expect(target.searchParams.get('text')).toContain('João & Ana');
  expect(target.searchParams.get('text')).not.toContain('Rede social');
  await expect(page.locator('body')).toHaveAttribute('data-conversion-endpoint', '/api/v1/public/conversions/events');
  await expect(page.locator('body')).toHaveAttribute('data-recorded-events', /whatsapp_click/);
  const tracking = (await page.locator('body').getAttribute('data-recorded-events'))!;
  expect(tracking).toContain('form_complete');
  expect(tracking).toContain('dezembro');
  expect(tracking).not.toMatch(/João|Goiânia|Café/);
});

test('admin conversions require a session, apply filters and export aggregate CSV', async ({ page }) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  let authenticated = false;
  await page.route('**/api/v1/admin/auth/session', route => route.fulfill(authenticated
    ? { json: { success: true, data: { userId: 'admin', csrfToken: 'test' } } }
    : { status: 401, json: { success: false } }));
  const metrics = { views: 5, visitors: 4, ctas: 3, started: 3, completed: 2, clicked: 2,
    conversionRate: 40, abandonRate: 33.3, avgSeconds: 20, funnel: [5,4,3,2,2] };
  await page.route('**/api/v1/admin/conversions?*', route => route.fulfill({ json: { success: true, data: {
    current: metrics, previous: metrics, series: [], breakdowns: [], sources: ['instagram'], campaigns: ['dezembro']
  }}}));
  await page.goto('/admin/conversions');
  await expect(page).toHaveURL(/admin\/login$/);
  authenticated = true;
  await page.goto('/admin/conversions');
  await expect(page.getByRole('heading', { name: 'Funil de conversão' })).toBeVisible();
  await page.getByLabel('Período').selectOption('15');
  await page.getByLabel('Origem').selectOption('instagram');
  await page.getByLabel('Campanha').selectOption('dezembro');
  await page.getByLabel('Dispositivo').selectOption('mobile');
  const request = page.waitForRequest(req => req.url().includes('/conversions?') && req.url().includes('device=mobile'));
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click();
  expect(new URL((await request).url()).searchParams.get('campaign')).toBe('dezembro');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  expect((await download).suggestedFilename()).toBe('pingochef-conversoes.csv');
});
