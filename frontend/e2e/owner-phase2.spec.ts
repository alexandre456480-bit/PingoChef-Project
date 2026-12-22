import { togglePanelTheme } from './helpers/panel-theme';
import { expect, test, Page } from '@playwright/test';
import { analyticsOptions, analyticsReport } from './analytics-fixture';

const matrix = {
  FREE: [10, 4, 0, false, false],
  BASIC: [30, 10, 5, true, false],
  MEDIUM: [85, 25, 15, true, true],
  PRO: [150, 40, 30, true, true],
} as const;
const names = { FREE: 'Free', BASIC: 'Basic', MEDIUM: 'Medium', PRO: 'Pro' };
const id = '22222222-2222-4222-8222-222222222222';
const intent = '11111111-1111-4111-8111-111111111111';
async function mockApi(
  page: Page,
  code: keyof typeof matrix = 'FREE',
  options: { expired?: boolean; delay?: number; privateBeta?: boolean; initialSetup?: boolean } = {},
) {
  let ended = options.expired === true;
  const [products, categories, videos, analytics, qr] = matrix[code];
  const posts: { path: string; body: any; headers: any }[] = [];
  const account = {
    user: { id: 'owner', email: 'owner@example.test', name: 'Maria' },
    business: { id, name: 'Bistrô PingoChef', slug: 'bistro' },
    accountActive: true,
    provisioningRequired: false,
    plan: { code, name: names[code] },
    entitlements: {
      MAX_PRODUCTS: products,
      MAX_CATEGORIES: categories,
      MAX_VIDEOS: videos,
      ANALYTICS_BASIC: analytics,
      ANALYTICS_ADVANCED: code === 'MEDIUM' || code === 'PRO',
      ANALYTICS_EXPORT: code === 'PRO',
      QR_GENERATOR: qr,
      QR_CUSTOMIZATION: qr,
      VIDEO_UPLOAD: code !== 'FREE',
      THEMATIC_TEMPLATES: code !== 'FREE',
    },
    usage: { products: products, categories: 1, videos: 0 },
    csrfToken: 'a'.repeat(64),
    isPublished: false,
    onboarding: { designConfigured: false, setupStep: options.initialSetup ? 0 : 6 },
  };
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/v1/', '');
    if (['POST', 'PATCH', 'DELETE'].includes(request.method()))
      posts.push({ path, body: request.postDataJSON(), headers: request.headers() });
    if (path === 'auth/profile' && request.method() === 'PATCH') {
      account.user.name = request.postDataJSON().fullName;
      return route.fulfill({ json: { success: true, data: { name: account.user.name } } });
    }
    if (path === 'auth/deletion-policy')
      return route.fulfill({ json: { success: true, data: { retentionDays: 30 } } });
    if (path === 'auth/sessions')
      return route.fulfill({ json: { success: true, data: [
        { id, current: true, deviceType: 'desktop', browser: 'Chrome', operatingSystem: 'Windows',
          createdAt: '2026-12-01T10:00:00Z', lastActiveAt: '2026-12-01T10:20:00Z' },
        { id: intent, current: false, deviceType: 'mobile', browser: 'Safari', operatingSystem: 'iOS',
          createdAt: '2026-12-01T10:10:00Z', lastActiveAt: '2026-12-01T10:12:00Z' },
      ] } });
    if (path === 'auth/sessions/' + intent && request.method() === 'DELETE')
      return route.fulfill({ status: 204 });
    if (path === 'business/initial-setup' && options.initialSetup) {
      const { step } = request.postDataJSON();
      expect(step).toBe(account.onboarding.setupStep);
      return route.fulfill({ json: { success: true, data: { step: ++account.onboarding.setupStep } } });
    }
    if (path === 'business/tutorial')
      return route.fulfill({ json: { success: true, data: request.method() === 'PATCH'
        ? { tutorial_status: 'IN_PROGRESS', tutorial_step: 'welcome' }
        : { tutorial_status: options.initialSetup ? 'NOT_STARTED' : 'COMPLETED' } } });
    if (path === 'auth/me') {
      if (options.delay) await new Promise((r) => setTimeout(r, options.delay));
      return route.fulfill({
        status: ended ? 401 : 200,
        json:
          ended
            ? { error: { code: 'SESSION_EXPIRED' } }
            : { success: true, data: account },
      });
    }
    if (path === 'auth/plans')
      return route.fulfill({
        json: {
          success: true,
          data: {
            pricesProvisional: true,
            billingAvailable: false,
            plans: Object.entries(matrix).map(([code, values], i) => ({
              code,
              name: names[code as keyof typeof matrix],
              products: values[0],
              categories: values[1],
              priceCents: [0, 3490, 4990, 6990][i],
              profile: [
                'Para experimentar',
                'Para pequenos negócios',
                'Para crescer',
                'Para operações maiores',
              ][i],
              features:
                i === 0
                  ? ['Templates simples']
                  : i === 1
                    ? ['Templates simples e temáticos', 'Analytics essencial']
                    : i === 2 ? ['Templates simples e temáticos', 'Analytics avançado', 'QR Code personalizado']
                    : ['Templates simples e temáticos', 'Analytics completo', 'QR Code premium'],
              available: code === 'FREE',
            })),
          },
        },
      });
    if (path === 'auth/plan-intents' || path === 'auth/plan-intents/' + intent)
      return route.fulfill({
        status: request.method() === 'POST' ? 201 : 200,
        json: {
          success: true,
          data: {
            id: intent,
            plan: { code: 'FREE', name: 'Free' },
            expiresAt: new Date(Date.now() + 1800000).toISOString(),
          },
        },
      });
    if (path === 'auth/registration-status')
      return route.fulfill({ json: { success: true, data: { privateBeta: options.privateBeta === true } } });
    if (path === 'auth/invites/validate')
      return request.postDataJSON().code === 'ABC123'
        ? route.fulfill({ json: { success: true, data: { valid: true } } })
        : route.fulfill({ status: 403, json: { success: false, error: { code: 'INVALID_INVITATION' } } });
    if (path === 'auth/register')
      return route.fulfill({
        status: 202,
        json: { success: true, data: { status: 'REGISTRATION_ACCEPTED' } },
      });
    if (path === 'auth/login') {
      ended = false;
      return route.fulfill({ json: { success: true, data: account } });
    }
    if (path === 'auth/logout' || path === 'auth/logout-all' || path === 'auth/change-password') {
      ended = true;
      return route.fulfill({ status: 204 });
    }
    if (path === 'auth/delete-account') {
      ended = true;
      return route.fulfill({
        json: {
          success: true,
          data: { status: 'PENDING_DELETION', scheduledAt: new Date().toISOString() },
        },
      });
    }
    if (path === 'business' && options.initialSetup && request.method() === 'PUT')
      Object.assign(account.business, request.postDataJSON());
    if (path === 'business')
      return route.fulfill({ json: { success: true, data: account.business } });
    if (path === 'design') return route.fulfill({ json: { success: true, data: {} } });
    const recommendations = /^items\/([^/]+)\/recommendations$/.exec(path);
    if (recommendations) return route.fulfill({ json: { success: true, data: {
      triggerProductId: recommendations[1], recommendedProductIds: [],
    } } });
    if (path === 'qr') return route.fulfill({json:{success:true,data:{rows:[],limit:3,customization:qr,publicAvailable:false}}});
    if (path === 'analytics/options')
      return route.fulfill({ json: { success: true, data: analyticsOptions(code) } });
    if (path === 'analytics')
      return route.fulfill({
        json: { success: true, data: analyticsReport(code, new URL(request.url()).searchParams) },
      });
    return route.fulfill({ json: { success: true, data: [] } });
  });
  return { account, posts };
}
async function navigation(page: Page, label: string) {
  const button = page.locator('app-sidebar .nav-item').filter({ hasText: label });
  await expect(button).toBeAttached({ timeout: 15_000 });
  const hamburger = page.getByRole('button', { name: 'Abrir menu', exact: true });
  const box = await button.boundingBox();
  if (await hamburger.isVisible() && (!(await button.isVisible()) || (box && box.x < 0)))
    await hamburger.click();
  await button.click();
}
async function settings(page: Page) {
  const gear = page.locator('app-sidebar').getByRole('button', { name: 'Abrir configurações', includeHidden: true });
  await expect(gear).toBeAttached({ timeout: 15_000 });
  const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  if (await page.evaluate(() => matchMedia('(max-width: 1024px)').matches)
    && !await page.locator('app-sidebar .sidebar').evaluate(node => node.classList.contains('mobile-open')))
    await menu.click();
  await gear.click();
  await expect(page.getByRole('dialog', { name: 'Configurações' })).toBeVisible();
}

test('new owner completes six setup cards before the tutorial', async ({ page }) => {
  test.setTimeout(90_000);
  const { posts } = await mockApi(page, 'FREE', { initialSetup: true });
  await page.goto('/dashboard');
  await expect(page.getByRole('dialog', { name: 'Primeiros passos', exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/dashboard$/);
  await expect(page.locator('.main-viewport')).toHaveAttribute('inert', '');
  const next = page.getByRole('button', { name: 'Salvar e continuar' });
  await page.getByLabel('Nome do estabelecimento', { exact: true }).fill('Bistrô da Vila');
  await next.click();
  await page.getByLabel('Descrição', { exact: true }).fill('Comida de casa.');
  await next.click();
  await expect(page.getByRole('heading', { name: 'Dê um rosto ao cardápio' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dê um rosto ao cardápio' })).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#setup-logo').setInputFiles('public/logo_img.webp');
  await page.getByRole('button', { name: 'Usar imagem', exact: true }).click();
  await next.click();
  await page.getByRole('button', { name: 'Personalizar minhas cores' }).click();
  await page.getByLabel('Principal', { exact: true }).fill('#68412f');
  await next.click();
  await page.getByLabel('Nome do produto').fill('Frango da casa');
  await page.getByLabel('Preço', { exact: true }).fill('19,90');
  await next.click();
  await page.getByRole('button', { name: 'Imersão', exact: true }).click();
  await expect(page.locator('.setup-card')).toHaveCount(1);
  expect(posts.some(call => call.path === 'business/tutorial')).toBe(false);
  await page.getByRole('button', { name: 'Concluir configuração' }).click();
  await page.getByRole('button', { name: 'Ir para o tutorial' }).click();
  await expect(page).toHaveURL(/dashboard$/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: /bem-vindo ao pingochef/i })).toBeVisible({ timeout: 20_000 });
  expect(posts.find(call => call.body?.step === 4 && call.path === 'business/initial-setup')?.body.product)
    .toEqual({ name: 'Frango da casa', priceCents: 1990 });
});


test('new owner can skip each setup card without saving setup data', async ({ page }) => {
  const { posts } = await mockApi(page, 'FREE', { initialSetup: true });
  await page.goto('/dashboard');
  const skip = page.getByRole('button', { name: 'Pular', exact: true });
  for (let step = 0; step < 6; step++) {
    await skip.click();
    await expect.poll(() => posts.filter(call => call.path === 'business/initial-setup').length).toBe(step + 1);
  }
  await page.getByRole('button', { name: 'Ir para o tutorial' }).click();
  await expect(page.getByRole('heading', { name: /bem-vindo ao pingochef/i })).toBeVisible();
  expect(posts.filter(call => call.path === 'business/initial-setup').map(call => call.body))
    .toEqual(Array.from({ length: 6 }, (_, step) => ({ step, skip: true })));
  expect(posts.filter(call => ['business', 'design', 'items', 'categories'].includes(call.path))).toEqual([]);
});

async function openSettingsSection(page: Page, name: string) {
  const back = page.getByRole('button', { name: 'Voltar às configurações' });
  if (await back.isVisible()) await back.click();
  await page.getByRole('button', { name, exact: true }).click();
}

test('plans remain readable on wide desktop, notebook, tablet and mobile; paid signup is unavailable', async ({
  page,
}) => {
  await mockApi(page);
  await page.goto('/plans');
  await expect(page.locator('[data-plan=BASIC] .price')).toContainText('34,90');
  await expect(page.locator('[data-plan=MEDIUM] .price')).toContainText('49,90');
  await expect(page.locator('[data-plan=PRO] .price')).toContainText('69,90');
  await expect(page.locator('.plan-features').first()).toContainText('Fotos para seus produtos');
  await expect(page.getByText(/vídeos? de produtos/i)).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.locator('.plan-particles').first().evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  for (const width of [1600, 1280, 900, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.plan-card')).toHaveCount(4);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect((await page.locator('.plan-card').first().boundingBox())!.width).toBeGreaterThan(220);
    if (width === 1600 || width === 390) await page.screenshot({ path: `../.tools/plans-${width}.png`, fullPage: true, animations: 'disabled' });
  }
  await expect(page.locator('.recommended .recommendation')).toBeVisible();
  await expect(page.locator('.plan-contact')).toHaveCount(3);
  await page.screenshot({
    path: '../.tools/phase2-pricing-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Começar no Free' }).click();
  await expect(page).toHaveURL(/register\?intent=/);
  await expect(page.getByText('Plano Free', { exact: true })).toBeVisible();
});
test('neon plans reveal their own features with keyboard and touch without starting signup', async ({ page }, info) => {
  const { posts } = await mockApi(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/plans');
  await expect(page.locator('.plan-card')).toHaveCount(4);
  const widths = info.project.name.includes('mobile') ? [360, 390, 430] : [1440];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const [code, title] of [['FREE', 'Sua identidade começa aqui.'], ['BASIC', 'Mostre o que torna seu menu especial.'], ['MEDIUM', 'Seu cardápio a um QR de distância.'], ['PRO', 'Conheça melhor cada ponto de contato.']]) {
      const card = page.locator(`.plan-card[data-plan=${code}]`), button = card.locator('.explore-plan');
      await button.focus(); await page.keyboard.press('Enter');
      const detail = page.locator('.plan-detail');
      await expect(detail).toHaveAttribute('data-plan', code);
      await expect(page.locator('.plan-card.is-selected')).toHaveCount(1);
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(detail.getByRole('heading', { name: title, exact: true })).toBeFocused();
      await expect(detail.locator('.detail-feature')).toHaveCount(3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await detail.locator('.floating-sculpture').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
      if (code === 'MEDIUM') await detail.screenshot({ path: info.outputPath(`neon-qr-${width}.png`) });
      await detail.getByRole('button', { name: 'Fechar detalhes' }).click();
      await expect(detail).toHaveCount(0); await expect(button).toBeFocused();
    }
    await page.locator('.plan-card[data-plan=MEDIUM] h2').click();
    await expect(page.locator('.plan-detail')).toHaveAttribute('data-plan', 'MEDIUM');
    await page.locator('.plan-detail').getByRole('button', { name: 'Fechar detalhes' }).click();
  }
  expect(posts).toEqual([]);
});

test('signup sends server intent and consent, then logs in without email verification', async ({
  page,
}) => {
  const { posts } = await mockApi(page, 'FREE', { expired: true });
  await page.goto('/register?intent=' + intent);
  await page.getByLabel('Seu nome').fill('Maria Silva');
  await page.getByLabel('Nome do estabelecimento').fill('Bistro Teste');
  await page.getByLabel('E-mail', { exact: true }).fill('maria@example.test');
  await page.getByLabel('Senha', { exact: true }).fill('StrongPassword123!');
  await page.getByLabel('Confirmar senha').fill('StrongPassword123!');
  await page.getByRole('checkbox', { name: /Li e aceito/ }).check();
  await page.getByRole('button', { name: 'Criar conta no Free' }).click();
  await expect(page).toHaveURL(/login\?registration=received/);
  await expect(page.getByRole('status')).toContainText('Cadastro recebido');
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('maria@example.test');
  await expect(page.getByRole('button', { name: 'Reenviar confirmação' })).toHaveCount(0);
  expect(posts.find((p) => p.path === 'auth/register')?.body).toMatchObject({
    intentId: intent,
    termsAccepted: true,
  });
  expect(posts.find((p) => p.path === 'auth/register')?.body.planCode).toBeUndefined();
  await page.getByLabel('Senha', { exact: true }).fill('StrongPassword123!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/, {timeout:20000});
  expect(posts.some((p) => p.path === 'auth/resend-confirmation')).toBe(false);
});

for (const privateBeta of [true, false]) {
  test(`signup sends the validated invite with private beta ${privateBeta ? 'on' : 'off'}`, async ({ page }) => {
    const { posts } = await mockApi(page, 'FREE', { privateBeta });
    await page.goto('/register?intent=' + intent);
    if (!privateBeta) await page.getByRole('button', { name: 'Tenho um código de convite' }).click();
    const code = page.getByLabel('Código de convite');
    const next = page.getByRole('button', { name: 'Continuar', exact: true });
    await expect(next).toBeDisabled();
    await expect(page.getByLabel('Seu nome')).toHaveCount(0);
    await code.fill('XYZ999');
    await next.click();
    await expect(page.getByRole('alert')).toContainText('Convite inválido');
    await code.fill('abc123');
    await next.click();
    await expect(page.getByRole('status')).toContainText('Convite validado');
    await page.getByLabel('Seu nome').fill('Maria Silva');
    await page.getByLabel('Nome do estabelecimento').fill('Bistro Teste');
    await page.getByLabel('E-mail', { exact: true }).fill('maria@example.test');
    await page.getByLabel('Senha', { exact: true }).fill('StrongPassword123!');
    await page.getByLabel('Confirmar senha').fill('StrongPassword123!');
    await page.getByRole('checkbox', { name: /Li e aceito/ }).check();
    await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
    await expect(page).toHaveURL(/login\?registration=received/);
    expect(posts.find(p => p.path === 'auth/register')?.body.invitationCode).toBe('ABC123');
  });
}
test('signup keeps the form when an older backend still responds with email verification', async ({ page }) => {
  await mockApi(page, 'FREE', { expired: true });
  await page.route('**/api/v1/auth/register', route => route.fulfill({
    status: 202, json: { success: true, data: { status: 'AWAITING_EMAIL' } },
  }));
  await page.goto('/register?intent=' + intent);
  await page.getByLabel('Seu nome').fill('Maria Silva');
  await page.getByLabel('Nome do estabelecimento').fill('Bistro Teste');
  await page.getByLabel('E-mail', { exact: true }).fill('maria@example.test');
  await page.getByLabel('Senha', { exact: true }).fill('StrongPassword123!');
  await page.getByLabel('Confirmar senha').fill('StrongPassword123!');
  await page.getByRole('checkbox', { name: /Li e aceito/ }).check();
  await page.getByRole('button', { name: 'Criar conta no Free' }).click();
  await expect(page).toHaveURL(/register\?intent=/);
  await expect(page.getByRole('alert')).toContainText('Não foi possível concluir o cadastro');
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('maria@example.test');
  await expect(page.getByLabel('Senha', { exact: true })).toHaveValue('StrongPassword123!');
});

test('direct generic signup returns to plan choice; expired session never renders dashboard', async ({
  page,
}) => {
  await mockApi(page, 'FREE', { expired: true, delay: 250 });
  await page.goto('/register');
  await expect(page).toHaveURL(/plans/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/login/);
  await expect(page.locator('app-sidebar')).toHaveCount(0);
  await expect(page.getByText('Sua sessão expirou.', { exact: false })).toBeVisible();
});
for (const code of Object.keys(matrix) as (keyof typeof matrix)[]) {
  test(`${code}: backend limits, visible gates, settings and reduced motion`, async ({ page }) => {
    const { account } = await mockApi(page, code);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/dashboard');
    await expect(page.locator('app-plan-usage')).toHaveCount(0);
    await navigation(page, 'Menu');
    await expect(page.locator('app-menu-editor')).toBeVisible();
    await expect(page.locator('app-plan-usage')).toHaveCount(0);
    await expect(page.locator('app-sidebar .nav-label')).toHaveText([
      'Início',
      'Menu',
      'Empresa',
      'Design',
      'Analytics',
      'QR Code',
    ]);
    await navigation(page, 'Analytics');
    if (matrix[code][3]) {
      await expect(page.locator('app-owner-analytics')).toContainText('Analytics do cardápio');
      await expect(page.locator('.kpi-value').first()).toContainText('42');
    } else {
      await expect(page.locator('app-feature-preview')).toContainText(
        'Disponível a partir do Basic.',
      );
      expect(await page.locator('.line').evaluate((el) => getComputedStyle(el).animationName)).toBe(
        'none',
      );
    }
    await navigation(page, 'QR Code');
    if(matrix[code][4])await expect(page.locator('app-owner-qr')).toContainText('QR Code do cardápio');
    else await expect(page.locator('app-feature-preview')).toContainText('Disponível a partir do Medium.');
    await settings(page);
    await openSettingsSection(page, 'Plano e assinatura');
    await expect(page.getByRole('heading', { name: account.plan.name, exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText(`${matrix[code][2]}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await openSettingsSection(page, 'Central de ajuda');
    await expect(
      page.getByRole('link', { name: 'Entrar em contato', exact: true }),
    ).toHaveAttribute('href', /^mailto:pingochefcardapio@gmail.com\?/);
    const back = page.getByRole('button', { name: 'Voltar às configurações' });
    if (await back.isVisible()) {
      await back.click();
      await expect(page.getByRole('button', { name: 'Central de ajuda', exact: true })).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}
test('menu containers fit narrow screens, category actions are independent and mobile controls share the neutral style', async ({ page }, testInfo) => {
  await mockApi(page, 'PRO');
  const categoryName = 'Pratos artesanais preparados com ingredientes selecionados';
  await page.route('**/api/v1/categories', route => route.fulfill({ json: { success: true, data: [
    { id: 'category-a', name: categoryName, iconType: 'none', displayOrder: 0, isActive: true }
  ] } }));
  await page.route('**/api/v1/subcategories**', route => route.fulfill({ json: { success: true, data: [
    { id: 'sub-a', categoryId: 'category-a', name: 'Especialidades para compartilhar com a família e os amigos', displayOrder: 0 }
  ] } }));
  await page.route('**/api/v1/items', route => route.fulfill({ json: { success: true, data: [
    { id: 'item-a', categoryId: 'category-a', subcategoryId: 'sub-a', categoryName, name: 'Um prato com um nome bastante longo para testar o layout', description: 'Ingredientes frescos e preparo artesanal.', price: 42, isAvailable: true }
  ] } }));
  await page.goto('/dashboard');
  await navigation(page, 'Menu');
  const editor = page.locator('app-menu-editor');
  await editor.getByRole('button', { name: categoryName, exact: true }).click();
  await expect(editor.locator('.subcat-item')).toBeVisible();
  await expect(editor.locator('button button')).toHaveCount(0);
  for (const width of [1440, 1180, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await editor.evaluate(element => Array.from(element.querySelectorAll('.products-grid, .product-card, .subcat-item, .subcat-add-row')).filter(node => {
      const rect = node.getBoundingClientRect(), bounds = node.closest('.section-block')!.getBoundingClientRect();
      return rect.left < bounds.left - 1 || rect.right > bounds.right + 1;
    }).map(node => node.className));
    expect(overflow).toEqual([]);
    expect((await editor.locator('.subcat-name').boundingBox())!.height).toBeLessThan(110);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await expect(page.locator('app-topbar .mobile-settings-toggle')).toHaveCount(0);
  const theme = await page.locator('.dashboard-shell').evaluate(element => ({
    main: getComputedStyle(element.querySelector('.main-viewport')!).getPropertyValue('--panel-surface').trim(),
    right: getComputedStyle(element.querySelector('.preview-panel')!).getPropertyValue('--panel-surface').trim(),
    sidebar: getComputedStyle(element.querySelector('.sidebar')!).getPropertyValue('--panel-surface').trim()
  }));
  expect(theme.main).toBe(theme.right);
  expect(theme.main).not.toBe(theme.sidebar);
  await page.screenshot({ path: testInfo.outputPath('menu-mobile.png') });
  await editor.locator('button.cat-chip').click();
  await expect(editor.locator('.subcategories-section')).toHaveCount(0);
  await editor.getByRole('button', { name: `Editar categoria ${categoryName}`, exact: true }).click();
  await expect(editor.locator('.category-modal')).toBeVisible();
  await expect(editor.locator('.cat-filter-btn')).toHaveAttribute('aria-pressed', 'false');
});

test('MVP product editor keeps the photo and publication flow without video controls', async ({ page }) => {
  await mockApi(page, 'PRO');
  const categoryId = '11111111-1111-4111-8111-111111111111';
  const itemId = '22222222-2222-4222-8222-222222222222';
  const item = { id: itemId, categoryId, name: 'Prato da casa', description: 'Preparo artesanal.', price: 42, isAvailable: true, showPrice: true, highlightType: 'none' };
  await page.route('**/api/v1/categories', route => route.fulfill({ json: { success: true, data: [{ id: categoryId, name: 'Pratos', iconType: 'none', displayOrder: 0, isActive: true }] } }));
  await page.route('**/api/v1/items', route => route.fulfill({ json: { success: true, data: [item] } }));
  await page.route('**/api/v1/items/' + itemId, route => route.fulfill({ json: { success: true, data: item } }));
  await page.route('**/api/v1/items/media/publish-ready', route => route.fulfill({ json: { success: true, data: { publishedCount: 0 } } }));
  await page.route('**/api/v1/business/publish', route => route.fulfill({ json: { success: true, data: {} } }));
  await page.goto('/dashboard');
  await navigation(page, 'Menu');
  await page.locator('.product-card button[title="Editar"]').click();
  await expect(page.locator('app-product-video-uploader')).toHaveCount(0);
  await expect(page.locator('app-menu-editor input[type=file][accept*="image/png"]')).toBeAttached();
  await page.getByRole('button', { name: 'Salvar Produto', exact: true }).click();
  await page.locator('.publication-toolbar').getByRole('button', { name: 'Publicar Cardápio', exact: true }).click();
  await expect(page.getByText('Cardápio publicado com sucesso na versão online!', { exact: true })).toBeVisible();
});

test('settings traps keyboard focus and logout-all sends session CSRF then leaves dashboard', async ({
  page,
}) => {
  const { posts } = await mockApi(page);
  await page.goto('/dashboard');
  await settings(page);
  await page.getByRole('button', { name: 'Segurança', exact: true }).click();
  await page.keyboard.press('Tab');
  expect(await page.getByRole('dialog').evaluate((el) => el.contains(document.activeElement))).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Sair de todos os dispositivos' }).click();
  await page.getByRole('button', { name: 'Confirmar saída de todos' }).click();
  await expect(page).toHaveURL(/login/);
  const logout = posts.find((p) => p.path === 'auth/logout-all');
  expect(logout?.headers['x-csrf-token']).toBe('a'.repeat(64));
  expect(logout?.headers.authorization).toBeUndefined();
});
test('settings saves the profile, follows system appearance and revokes an individual session', async ({ page }) => {
  const { posts } = await mockApi(page);
  await page.goto('/dashboard');
  await settings(page);
  await openSettingsSection(page, 'Minha conta');
  await page.getByRole('button', { name: 'Editar nome' }).click();
  await expect(page.getByRole('textbox', { name: 'Nome completo' })).toBeFocused();
  await page.getByRole('textbox', { name: 'Nome completo' }).fill('Maria da Silva');
  await page.getByRole('button', { name: 'Salvar nome' }).click();
  await expect(page.getByText('Nome atualizado.')).toBeVisible();
  expect(posts.find(post => post.path === 'auth/profile')).toMatchObject({
    body: { fullName: 'Maria da Silva' }, headers: { 'x-csrf-token': 'a'.repeat(64) },
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await openSettingsSection(page, 'Preferências');
  await page.getByText('Automático', { exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.getByRole('dialog')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('pingo-chef-panel-theme'))).toBe('auto');
  await openSettingsSection(page, 'Segurança');
  await expect(page.getByText('Sessão atual')).toBeVisible();
  await page.getByRole('button', { name: 'Encerrar sessão', exact: true }).click();
  expect(posts.some(post => post.path === 'auth/sessions/' + intent)).toBe(false);
  await page.getByRole('button', { name: 'Confirmar encerramento', exact: true }).click();
  await expect(page.getByText('Sessão encerrada.')).toBeVisible();
  await expect(page.getByText('Safari · iOS')).toHaveCount(0);
  expect(posts.find(post => post.path === 'auth/sessions/' + intent)?.headers['x-csrf-token']).toBe('a'.repeat(64));
  await openSettingsSection(page, 'Central de ajuda');
  await expect(page.getByText('Em breve', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Sua sugestão' }).fill('Organizar os recursos por seção.');
  const feedbackMode = page.getByRole('combobox', { name: 'Tipo de mensagem' });
  await feedbackMode.selectOption('issue');
  await expect(page.getByRole('textbox', { name: 'Descrição do problema' })).toBeEmpty();
  await page.getByRole('textbox', { name: 'Descrição do problema' }).fill('O editor não abriu.');
  await expect(page.getByRole('button', { name: 'Preparar e-mail' })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Tipo de problema' }).selectOption('Personalização');
  await expect(page.getByRole('button', { name: 'Preparar e-mail' })).toBeEnabled();
  await feedbackMode.selectOption('suggestion');
  await expect(page.getByRole('textbox', { name: 'Sua sugestão' })).toHaveValue('Organizar os recursos por seção.');
  await page.getByRole('button', { name: 'Enviar sugestão' }).click();
  await expect(page.getByText('Sugestão enviada. Obrigado pela ideia!')).toBeVisible();
  expect(posts.find(post => post.path === 'suggestions')?.body).toEqual({ message: 'Organizar os recursos por seção.' });
  await page.getByRole('button', { name: 'Reiniciar tutorial' }).click();
  await expect(page.locator('app-owner-settings')).toHaveCount(0);
  await expect(page.locator('app-tutorial-overlay')).toBeVisible();
  expect(posts.find(post => post.path === 'business/tutorial')?.body).toEqual({ action: 'restart', step: 'welcome', version: 1 });
});
test('settings sends recovery instructions only after the owner confirms their email', async ({ page }) => {
  await mockApi(page);
  const emails: string[] = [];
  await page.route('**/api/v1/auth/forgot-password', route => {
    emails.push(route.request().postDataJSON().email);
    return route.fulfill({ status: 202, json: { success: true, data: {} } });
  });
  await page.goto('/dashboard');
  await settings(page);
  await page.getByRole('button', { name: 'Segurança', exact: true }).click();
  await page.getByRole('button', { name: 'Alterar senha', exact: true }).click();
  await page.getByRole('link', { name: 'Esqueci minha senha' }).click();
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('owner@example.test');
  expect(emails).toEqual([]);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('enviaremos as instruções por e-mail');
  expect(emails).toEqual(['owner@example.test']);
});

test('password change and account deletion require explicit form validation', async ({ page }) => {
  const { posts } = await mockApi(page);
  await page.goto('/dashboard');
  await settings(page);
  await page.getByRole('button', { name: 'Segurança', exact: true }).click();
  await page.getByRole('button', { name: 'Alterar senha', exact: true }).click();
  await page.getByLabel('Senha atual', { exact: true }).fill('OldPassword123!');
  await page.getByLabel('Nova senha', { exact: true }).fill('NewPassword123!');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('DifferentPassword123!');
  await expect(page.getByRole('button', { name: 'Confirmar alteração', exact: true })).toBeDisabled();
  await expect(page.getByText('Pendente · As senhas coincidem')).toBeVisible();
  expect(posts.find((p) => p.path === 'auth/change-password')).toBeUndefined();
  await openSettingsSection(page, 'Gerenciar conta');
  await expect(page.getByLabel('Senha atual', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Solicitar exclusão da conta', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Agendar exclusão da conta' })).toBeDisabled();
  await page.getByLabel('Senha atual', { exact: true }).fill('OldPassword123!');
  await page.getByLabel('Digite EXCLUIR para confirmar').fill('EXCLUIR');
  await page.getByRole('checkbox', { name: /Entendo que/ }).check();
  await page.getByRole('button', { name: 'Agendar exclusão da conta' }).click();
  await expect(page).toHaveURL(/account=deletion-scheduled/);
  expect(posts.find((p) => p.path === 'auth/delete-account')?.body).toMatchObject({
    confirmation: 'EXCLUIR',
    confirmBusinessId: id,
  });
});
test('settings fit desktop, notebook, tablet and mobile in both themes', async ({ page }, testInfo) => {
  await mockApi(page);
  await page.goto('/dashboard');
  for (const width of [1600, 1280, 900, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await settings(page);
    const box = await page.getByRole('dialog').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    await page.getByRole('button', { name: 'Segurança', exact: true }).click();
    await page.getByRole('button', { name: 'Alterar senha', exact: true }).click();
    await expect(page.getByLabel('Senha atual', { exact: true })).toBeVisible();
    expect(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    if (width === 1600 || width === 390)
      await page.screenshot({ path: `../.tools/phase2-settings-${width}.png` });
    await page.getByRole('button', { name: 'Fechar configurações' }).click();
    if (width === 1600) await page.locator('app-sidebar .sidebar').screenshot({ path: testInfo.outputPath('sidebar-dark.png') });
  }
  await togglePanelTheme(page);
  await settings(page);
  await expect(page.getByRole('dialog')).toHaveAttribute('data-theme', 'light');
  await page.keyboard.press('Escape');
  const sidebar = page.locator('app-sidebar .sidebar');
  expect(await sidebar.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(
    '105, 10, 26',
  );
  await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await sidebar.screenshot({ path: testInfo.outputPath('sidebar-mobile-light.png') });
});
test('password update and single-device logout finish only after server confirmation', async ({
  page,
}) => {
  const { posts } = await mockApi(page);
  await page.goto('/dashboard');
  await settings(page);
  await page.getByRole('button', { name: 'Segurança', exact: true }).click();
  await page.getByRole('button', { name: 'Alterar senha', exact: true }).click();
  await page.getByLabel('Senha atual', { exact: true }).fill('OldPassword123!');
  await page.getByLabel('Nova senha', { exact: true }).fill('NewPassword123!');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('NewPassword123!');
  await page.getByRole('button', { name: 'Confirmar alteração', exact: true }).click();
  await expect(page).toHaveURL(/password=changed/);
  expect(posts.find((p) => p.path === 'auth/change-password')?.headers['x-csrf-token']).toBe(
    'a'.repeat(64),
  );
  await mockApi(page);
  await page.goto('/dashboard');
  await settings(page);
  await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
  await expect(page).toHaveURL(/session=ended/);
});

 test('legacy email verification page returns to password login without sending email',async({page})=>{
  const {posts}=await mockApi(page,'FREE',{expired:true});
  await page.goto('/verify-email');
  await expect(page).toHaveURL(/login$/);
  await expect(page.getByRole('link',{name:'Confirmar meu e-mail'})).toHaveCount(0);
  expect(posts.filter(p=>/email-code|verify-email/.test(p.path))).toHaveLength(0);
});

test('orange login and signup remain readable on desktop and narrow mobile', async ({page},info)=>{
  await mockApi(page,'FREE',{expired:true});
  const widths=info.project.name.includes('mobile')?[360,390,430]:[1440,1024,768];
  for(const width of widths){
    await page.setViewportSize({width,height:900});
    for(const route of ['/login','/register?intent='+intent]){
      await page.goto(route);
      await expect(page.locator('.access-form')).toBeVisible({timeout:20000});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await expect(page.locator('img.story-mascot')).toHaveJSProperty('naturalWidth',1350);
      await expect(page.getByText(/Enviaremos um c.digo/)).toHaveCount(0);
      if(width===1440||width===390)await page.screenshot({path:info.outputPath(`auth-${route.split('?')[0].slice(1)}-${width}.png`),fullPage:true});
    }
  }
});
