import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { PNG } = createRequire(import.meta.url)('../../backend/node_modules/pngjs');
const templateSource = new URL('../src/app/constants/menu-templates.ts', import.meta.url);
const layouts = ['default', 'arched-cover', 'brand-hero', 'immersive-cover', 'signature-cover', 'product-gallery', 'compact-menu'];

export async function auditPublicMenuVisuals(chromium, base, output, phase) {
  const source = await readFile(templateSource, 'utf8');
  const templates = [{ key: 'default', layouts: true }, ...[...source.matchAll(/\n  key: '([\w-]+)',([\s\S]*?)(?=\n\},|\n\}\]|$)/g)]
    .map(([, key, body]) => ({ key, layouts: body.includes('supportsLayouts: true') }))];
  const allCases = templates.flatMap(({ key, layouts: supported }) => [
    { key }, ...(supported ? layouts.map(layout => ({ key, layout })) : [])
  ]);
  const supplemental = process.argv.includes('--default-layouts-only');
  const listIndex = process.argv.indexOf('--visual-cases');
  const selected = listIndex < 0 ? null : new Set(JSON.parse(await readFile(process.argv[listIndex + 1], 'utf8')));
  const curtainsOnly = process.argv.includes('--curtains-only');
  const caseName = ({ key, layout }) => layout ? `${key}--${layout}` : key;
  const cases = allCases.filter(entry => (!supplemental || (entry.key === 'default' && entry.layout)) &&
    (!selected || selected.has(caseName(entry))));
  assert.ok(templates.length >= 23 && cases.length > 0);
  const folder = join(output, phase);
  await mkdir(folder, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  const snapshots = {};
  const curtainTimeline = {};
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  async function capture(name, animations = 'disabled') {
    await page.evaluate(async waitForPaint => {
      await document.fonts.ready;
      const images = [...document.images].filter(image => {
        const rect = image.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.top < innerHeight && rect.bottom > 0 &&
          rect.left < innerWidth && rect.right > 0;
      });
      // Decode visible fixture media on both builds before comparing pixels.
      for (const image of images) image.loading = 'eager';
      await Promise.all(images.map(image => image.decode().catch(() => undefined)));
      if (waitForPaint) await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, animations === 'disabled');
    const bytes = await page.screenshot({
      animations,
      style: 'img.menu-image-ready, img.menu-image-loading { transition: none !important; opacity: 1 !important; }',
      path: join(folder, `${name}.png`)
    });
    snapshots[name] = createHash('sha256').update(PNG.sync.read(bytes).data).digest('hex');
  }

  try {
    for (const entry of curtainsOnly ? [] : cases) {
      const name = caseName(entry);
      await page.goto(`${base}/m/audit-${name}`);
      await page.locator('.btn-enter-menu').waitFor();
      await capture(`${name}-welcome`);
      await page.locator('.btn-enter-menu').evaluate(button => button.click());
      await page.locator('.menu-main-shell').waitFor();
      await capture(`${name}-home`);
      await page.getByRole('button', { name: 'Pratos', exact: true }).first().evaluate(button => button.click());
      const card = page.locator('.product-item-card').first();
      await card.waitFor();
      await capture(`${name}-category`);
      await card.getByRole('button', { name: /^Ver detalhes de / }).evaluate(button => button.click());
      await page.locator('.product-modal-sheet').waitFor();
      await capture(`${name}-detail`);
    }

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const key of supplemental ? [] : ['default', 'liquid-glass']) {
      const start = new Date('2026-12-14T12:00:00Z');
      await page.clock.install({ time: start });
      await page.goto(`${base}/m/audit-${key}`);
      await page.locator('.btn-enter-menu').waitFor();
      await page.addStyleTag({
        content: '.entry-transition-layer [class*="entry-curtain"], .entry-company-logo { animation-play-state: paused !important; }'
      });
      await page.clock.pauseAt(new Date(start.getTime() + 60_000));
      await page.locator('.btn-enter-menu').evaluate(button => button.click());
      const layer = page.locator('.entry-transition-layer');
      assert.equal(await layer.locator('.entry-curtain').count(), 2);
      assert.equal(await page.locator('.menu-main-shell').getAttribute('inert'), '');
      for (const elapsed of [0, 180, 390, 700]) {
        curtainTimeline[`${key}-curtain-${elapsed}`] = await layer.evaluate((element, time) => {
          const tracks = element.querySelectorAll('.entry-curtain, .entry-company-logo');
          for (const track of tracks) track.style.animationDelay = `-${time}ms`;
          return [...tracks].map(track => {
            const style = getComputedStyle(track);
            return {
              transform: style.transform, opacity: style.opacity, duration: style.animationDuration,
              easing: style.animationTimingFunction, width: style.width, height: style.height
            };
          });
        }, elapsed);
        await capture(`${key}-curtain-${elapsed}`, 'allow');
      }
      await page.clock.runFor(779);
      assert.equal(await layer.count(), 1);
      await page.clock.runFor(1);
      assert.equal(await layer.count(), 0);
      assert.equal(await page.locator('.menu-main-shell').getAttribute('inert'), null);
      await page.clock.resume();
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ templates: templates.length, combinations: cases.length, screenshots: Object.keys(snapshots).length }));
    await writeFile(join(folder, 'pixels.json'), JSON.stringify(snapshots, null, 2));
    await writeFile(join(folder, 'curtain.json'), JSON.stringify(curtainTimeline, null, 2));
  } finally {
    await browser.close();
  }
}
