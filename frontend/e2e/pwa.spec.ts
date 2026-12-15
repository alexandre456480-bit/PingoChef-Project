import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { resolve, sep } from 'node:path';
import type { AddressInfo } from 'node:net';

test.skip(process.env.PWA_E2E !== '1', 'Requer o build de produção');

let server: Server, origin: string, secondVersion = false, rollback = false, owner = 'Ana';
const requests: string[] = [];

test.beforeAll(async () => {
  const root = resolve('dist/frontend/browser');
  // The second loopback origin stands in for an HTTPS image provider.
  const index = (await readFile(resolve(root, 'index.html'), 'utf8'))
    .replace("img-src 'self'", "img-src 'self' http://localhost:*");
  const manifest = JSON.parse(await readFile(resolve(root, 'ngsw.json'), 'utf8'));
  const versionTwo = index.replace('</head>', '<meta name="pwa-test-version" content="2"></head>');
  const mime: Record<string, string> = {
    html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json',
    webmanifest: 'application/manifest+json', webp: 'image/webp', png: 'image/png'
  };
  server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    requests.push(path);
    res.setHeader('Cache-Control', 'no-store');
    if (path.startsWith('/api/')) {
      const data = path.endsWith('/auth/me')
        ? { user: { id: owner, name: owner }, business: { id: owner, name: 'Casa de ' + owner, slug: 'casa' },
            accountActive: true, csrfToken: 'a'.repeat(64), plan: { code: 'FREE' },
            entitlements: { MAX_PRODUCTS: 10, MAX_CATEGORIES: 4 }, onboarding: { setupStep: 6 } }
        : path.endsWith('/business/tutorial') ? { tutorial_status: 'COMPLETED' } : path.endsWith('/design') ? {} : [];
      res.setHeader('Content-Type', mime['json']);
      return res.end(JSON.stringify({ success: true, data }));
    }
    if (path === '/ngsw.json') {
      res.setHeader('Content-Type', mime['json']);
      return res.end(JSON.stringify({ ...manifest,
        hashTable: { ...manifest.hashTable, '/index.html': createHash('sha1').update(secondVersion ? versionTwo : index).digest('hex') } }));
    }
    if (path === '/legacy-fixture.html') {
      res.setHeader('Content-Type', mime['html']);
      return res.end('<!doctype html><title>Service Worker anterior</title>');
    }
    if (path === '/index.html' || !path.includes('.')) {
      res.setHeader('Content-Type', mime['html']);
      return res.end(secondVersion ? versionTwo : index);
    }
    try {
      const file = rollback && path === '/pingochef-worker.js' ? '/safety-worker.js' : path;
      const target = resolve(root, '.' + file);
      if (!target.startsWith(root + sep)) throw new Error('Invalid path');
      const content = await readFile(target);
      if (path === '/pingochef-worker.js' || path === '/ngsw-worker.js') {
        res.setHeader('Content-Security-Policy', "script-src 'self'; connect-src 'self'");
      }
      res.setHeader('Content-Type', mime[path.split('.').at(-1)!] || 'application/octet-stream');
      res.end(content);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
  origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});

test.afterAll(async () => {
  if (server) await new Promise<void>(done => server.close(() => done()));
});

test('instala pelo painel, atualiza explicitamente e guarda apenas arquivos estáticos', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium-mobile', 'Fluxo mobile');
  await page.goto(origin + '/m/casa');
  await expect(page.locator('link[rel=manifest]')).toHaveCount(0);
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistrations())).toEqual([]);

  await page.goto(origin + '/dashboard');
  await expect(page.locator('app-dashboard-home')).toBeVisible();
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/manifest.webmanifest');
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
  const externalImage = origin.replace('127.0.0.1', 'localhost') + '/icons/pwa/pingochef-192.png';
  const loadExternalImage = () => page.evaluate(async source => {
    const image = new Image();
    image.src = source;
    await image.decode();
    return image.naturalWidth;
  }, externalImage);
  expect(await loadExternalImage()).toBe(192);
  const installation = await page.request.get(origin + '/manifest.webmanifest');
  expect((await installation.json()).start_url).toBe('/dashboard');

  await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: () => {
      document.body.dataset['installPromptCalled'] = 'true';
      return Promise.resolve({ outcome: 'dismissed' });
    }
  })));
  const install = page.getByRole('button', { name: /Instalar PingoChef/ });
  await expect(install).toBeVisible();
  await expect(page.locator('body')).not.toHaveAttribute('data-install-prompt-called');
  await install.click();
  await expect(page.locator('body')).toHaveAttribute('data-install-prompt-called', 'true');
  await expect(install).toHaveCount(0);

  secondVersion = true;
  await page.evaluate(() => navigator.serviceWorker.controller!.postMessage({ action: 'CHECK_FOR_UPDATES', nonce: 1 }));
  await expect(page.getByText('Nova versão disponível')).toBeVisible();
  await page.getByRole('button', { name: 'Atualizar agora' }).click();
  await expect(page.getByRole('dialog', { name: 'Recarregar o painel?' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(page.locator('meta[name=pwa-test-version]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Atualizar agora' }).click();
  owner = 'Bia';
  await page.getByRole('button', { name: 'Recarregar', exact: true }).click();
  await expect(page.locator('meta[name=pwa-test-version]')).toHaveAttribute('content', '2');
  await expect.poll(() => page.evaluate(async () => (await (await fetch('/api/v1/auth/me')).json()).data.user.name)).toBe('Bia');

  const cachePaths = await page.evaluate(async () => (await Promise.all((await caches.keys())
    .filter(key => key !== 'ngsw:/:db:control')
    .map(async key => (await (await caches.open(key)).keys()).map(request => new URL(request.url).pathname)))).flat());
  expect(cachePaths).toContain('/index.html');
  expect(cachePaths.filter(path => !/^\/(?:index\.html|(?:main|chunk|polyfills)-[^/]+\.js|styles-[^/]+\.css|icons\/pwa\/[^/]+\.png|icon_pinguim\.webp)$/.test(path))).toEqual([]);

  for (const path of ['/m/casa', '/admin/login', '/reset-password']) {
    const count = requests.filter(request => request === path).length;
    await page.goto(origin + path);
    await expect(page.locator('link[rel=manifest]')).toHaveCount(0);
    expect(requests.filter(request => request === path).length).toBeGreaterThan(count);
    if (path === '/m/casa') expect(await loadExternalImage()).toBe(192);
  }

  rollback = true;
  const workerRequests = requests.filter(path => path === '/pingochef-worker.js').length;
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update());
  expect(requests.filter(path => path === '/pingochef-worker.js').length).toBeGreaterThan(workerRequests);
  // Release the previous controller as the browser would on a new app visit.
  await page.goto(origin + '/login');
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
    { timeout: 15_000 }).toBe(0);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).filter(key => key.startsWith('ngsw:')))).toEqual([]);
  rollback = false;
});

test('instruções no iOS e opção oculta quando instalado, com ambiente simulado', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium-mobile', 'Comportamento mobile');
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' });
    Object.defineProperty(navigator, 'standalone', { value: location.hash === '#installed' });
    window.addEventListener('beforeinstallprompt', event => event.stopImmediatePropagation());
  });
  await page.goto(origin + '/dashboard');
  await expect(page.locator('app-dashboard-home')).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await page.getByRole('button', { name: /Instalar PingoChef/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Instalar PingoChef' });
  await expect(dialog.getByText('Adicionar à Tela de Início')).toBeVisible();
  await dialog.getByRole('button', { name: 'Entendi' }).click();
  await page.goto(origin + '/dashboard?launch=1#installed');
  await expect(page.locator('app-dashboard-home')).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await expect(page.getByRole('button', { name: /Instalar PingoChef/ })).toHaveCount(0);
});

test('migra o worker antigo que bloqueava fotos de outra origem', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium-mobile', 'Comportamento mobile');
  await page.goto(origin + '/legacy-fixture.html');
  await page.evaluate(() => navigator.serviceWorker.register('/ngsw-worker.js'));
  const controller = () => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL);
  await expect.poll(controller).toBe(origin + '/ngsw-worker.js');
  const photo = origin.replace('127.0.0.1', 'localhost') + '/icons/pwa/pingochef-192.png';
  const photoLoads = () => page.evaluate(async url => {
    const image = new Image();
    image.src = url;
    return image.decode().then(() => true, () => false);
  }, photo);
  expect(await photoLoads()).toBe(false);

  await page.goto(origin + '/m/casa');
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.scriptURL),
    { timeout: 20_000 }).toBe(origin + '/pingochef-worker.js');
  await page.reload();
  await expect.poll(controller).toBe(origin + '/pingochef-worker.js');
  expect(await photoLoads()).toBe(true);
});
