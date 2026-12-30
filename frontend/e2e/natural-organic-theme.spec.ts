import { expect, test, type Page } from '@playwright/test';

const layouts = ['default', 'arched-cover', 'brand-hero', 'immersive-cover', 'signature-cover', 'product-gallery', 'compact-menu'];
const palettes = [
  { primary: '#305D49', secondary: '#B4AB83', accent: '#B44D28', background: '#FBF6EC', surface: '#FFFFFF', textPrimary: '#27332A', textSecondary: '#536058' },
  { primary: '#AD83DF', secondary: '#496E97', accent: '#FFC19A', background: '#17121B', surface: '#28202C', textPrimary: '#F6EEF0', textSecondary: '#C7BBC4' },
];
const photo = '/landing/conversion-burger.webp';
const homeBlocks = ['hero', 'categories', 'promotion', 'most_liked', 'featured_product', 'combo', 'best_seller'];
const items = ['promotion', 'chef', 'combo', 'best_seller', 'none'].map((highlightType, index) => ({
  id: `burger-${index}`, name: index === 1 ? 'Burger com cebola caramelizada e molho artesanal da casa' : `Burger da Casa ${index + 1}`,
  description: index === 1 ? '' : 'Burger artesanal, alface e molho da casa.', price: 29.90,
  categoryId: 'food', subcategoryId: 'grill', imageUrl: index === 1 ? null : photo,
  isAvailable: true, likesCount: 5, highlightType, ...(index === 0 ? { promotionalPrice: 26.90 } : {}),
}));

async function readLayout(page: Page, selectors: string[]) {
  return page.evaluate(async list => {
    const root = document.querySelector('.menu-viewport')!;
    const entrances = root.querySelectorAll('.intro-description-wrapper, .category-enter, .subcategory-header-collapsible');
    await Promise.all([...entrances].flatMap(node => node.getAnimations().map(animation => animation.finished)));
    const geometry = list.map(selector => {
      const node = document.querySelector(selector)!;
      const { x, y, width, height } = node.getBoundingClientRect();
      const css = getComputedStyle(node);
      return [x, y, width, height, css.borderRadius, css.gridTemplateColumns, css.color, css.fontFamily, css.backgroundColor];
    });
    return { elements: root.querySelectorAll('*').length, geometry };
  }, selectors);
}

const themes = [['natural-organic', 'Natural Organic'], ['rustic-craft', 'Rústico']];
for (const [themeKey, label] of themes) for (const [index, layout] of layouts.entries()) {
  test(`${label} preserves ${layout} layout and customer styling`, async ({ page }, info) => {
    const mobile = info.project.name.includes('mobile');
    const isDark = (index + Number(mobile)) % 2 === 1;
    const base = palettes[Number(isDark)];
    const colors = themeKey === 'natural-organic' ? base : {
      ...base,
      primary: (isDark
        ? ['#AD83DF', '#FFCE62', '#FF889F', '#6FC8FF', '#FFFFFF', '#F5AB77', '#7CD7AB']
        : ['#6D3824', '#264E39', '#BA1038', '#083ABE', '#000000', '#305D49', '#882170'])[index],
      ...(layout === 'signature-cover' && {
        background: isDark ? '#000000' : '#FFFFFF', surface: isDark ? '#000000' : '#FFFFFF',
        accent: isDark ? '#FFFFFF' : '#000000', secondary: '#808080',
        textPrimary: isDark ? '#FFFFFF' : '#000000', textSecondary: isDark ? '#FFFFFF' : '#000000',
      }),
    };
    await page.setViewportSize({ width: mobile ? [320, 360, 375, 390, 414, 430, 393][index] : layout === 'product-gallery' ? 768 : 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
    let theme = 'default';
    await page.route('**/api/v1/public/menu/natural-test', route => route.fulfill({ json: { success: true, data: {
      business: { name: 'Casa da Serra', slug: 'natural-test', logoUrl: '/logo_img.webp', welcomeBgType: 'color' },
      design: {
        templateKey: theme, fontHeading: isDark ? 'Lora' : 'Outfit', fontBody: isDark ? 'Lora' : 'Inter',
        palette: { key: 'custom', colors }, heroBanners: [photo],
        homeBlocks: homeBlocks.map((type, position) => ({ id: type, type, enabled: true, position })),
        customConfig: { layout_style: layout, hero_scope: layout === 'compact-menu' ? 'home_only' : 'all', enable_likes: true, enable_cart: true,
          home_icons: { home: null }, first_block_image: { enabled: true, imageUrl: photo },
          intro_card: { enabled: true, description: 'Aberto de terça a domingo.' } },
      },
      categories: [{ id: 'food', name: 'Pratos da Casa', isActive: true, iconType: 'none' }],
      subcategories: [{ id: 'grill', name: 'Na brasa', categoryId: 'food' }], items,
    } } }));
    const root = page.locator('.menu-viewport');
    const hero = root.locator('.showcase-hero-banner');
    const cards = root.locator('.product-item-card');
    const category = root.getByRole('button', { name: 'Pratos da Casa', exact: true });
    const commerce = root.locator('.showcase-block .block-title');
    const open = async (key: string) => {
      theme = key;
      await page.goto('/m/natural-test');
      await page.getByRole('button', { name: 'Ver o Cardápio', exact: true }).click();
      await expect(root).toHaveAttribute('data-menu-theme', key);
      await expect(root).toHaveAttribute('data-menu-layout', layout);
      await expect(commerce).toHaveCount(5);
    };
    const homeGeometry = ['.showcase-hero-banner', '.template-logo-wrap', '.category-nav-pill', '.intro-description-card', '.home-first-block-image img'];
    const catalogGeometry = ['.product-item-card', '.product-card-photo', '.card-item-title', '.items-grid', '.subcategory-header-collapsible'];
    if (layout !== 'compact-menu') catalogGeometry.push('.showcase-hero-banner');
    const paletteLabel = isDark ? 'escura' : 'clara';

    await open('default');
    const neutralHome = await readLayout(page, homeGeometry);
    await category.click();
    await expect(cards).toHaveCount(items.length);
    const neutralCatalog = await readLayout(page, catalogGeometry);

    const ornamentRequests = new Set<string>();
    page.on('response', response => {
      if (response.ok() && response.url().includes('/menu-ornaments/')) ornamentRequests.add(response.url());
    });
    const rustic = themeKey === 'rustic-craft';
    await open(themeKey);
    await expect(root).toHaveCSS('--surface-color', colors.surface);
    await expect(root).toHaveCSS('--body-font', new RegExp(isDark ? 'Lora' : 'Inter'));
    await expect(hero.locator('.hero-slide-image')).toHaveAttribute('src', photo);
    await expect.poll(() => hero.evaluate(node => getComputedStyle(node, '::before').maskImage)).toMatch(rustic ? /rustic-corners\.svg/ : /natural-(sprig|grass|ribbon)\.svg/);
    if (!rustic) await expect(root.locator('.category-nav-pill.active')).toHaveCSS('background-image', /linear-gradient/);
    await expect.poll(() => [...ornamentRequests].some(url => url.endsWith(rustic ? '/rustic-corners.svg' : '/natural-sprig.svg'))).toBe(true);
    expect(await readLayout(page, homeGeometry)).toEqual(neutralHome);
    await page.screenshot({ path: info.outputPath(`${layout}-${paletteLabel}-inicio.png`) });
    await category.click();
    await expect(cards).toHaveCount(items.length);
    if (rustic) await expect(cards.first()).toHaveCSS('box-shadow', /inset/);
    else await expect(cards.first()).toHaveCSS('background-image', /radial-gradient/);
    expect(await readLayout(page, catalogGeometry)).toEqual(neutralCatalog);
    expect(await root.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: info.outputPath(`${layout}-${paletteLabel}-categoria.png`) });
    const subcategory = root.getByRole('button', { name: /Na brasa/ });
    await expect(subcategory.locator('.subcat-indicator')).toBeVisible();
    await expect.poll(() => subcategory.evaluate(node => getComputedStyle(node, '::after').maskImage)).toContain(rustic ? 'rustic-rule.svg' : 'natural-ribbon.svg');
    await subcategory.click();
    await expect(cards).toHaveCount(0);
    await subcategory.click();
    await root.locator('.btn-view-item').first().click();
    const detail = root.getByRole('dialog', { name: 'Burger da Casa 1' });
    await expect(detail).toBeVisible();
    if (rustic) await expect(detail.locator('app-product-media-gallery')).toHaveCSS('--product-media-frame-shadow', /inset/);
    else await expect(detail.locator('.media-wave-decoration')).toBeVisible();
    await detail.screenshot({ path: info.outputPath(`${layout}-${paletteLabel}-detalhe.png`), animations: 'disabled' });

    await open('default');
    await expect(root).not.toHaveCSS(rustic ? '--rc-line' : '--natural-line', /color-mix/);
    expect(await readLayout(page, homeGeometry)).toEqual(neutralHome);
  });
}

test('Rústico opens without branding, searches and adds a product to the cart', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route(/^https:\/\/fonts\./, route => route.abort());
  await page.route('**/api/v1/public/menu/rustic-test', route => route.fulfill({ json: { success: true, data: {
    business: { name: 'Casa da Serra', slug: 'rustic-test', welcomeBgType: 'color' },
    design: { templateKey: 'rustic-craft', customConfig: { enable_cart: true } },
    categories: [{ id: 'food', name: 'Pratos', isActive: true }, { id: 'empty', name: 'Bebidas', isActive: true }],
    items: [{ id: 'test', name: 'Risoto', categoryId: 'food', price: 25, isAvailable: true }],
  } } }));
  await page.goto('/m/rustic-test');
  await page.getByRole('button', { name: 'Ver o Cardápio', exact: true }).click();
  await expect(page.locator('.entry-curtain')).toHaveCount(2);
  await expect(page.locator('.entry-transition-layer')).toHaveCount(0);
  await page.locator('.menu-search-toggle').click();
  await page.locator('.menu-search-input').fill('Risoto');
  await page.locator('.btn-view-item').first().click();
  await page.locator('.btn-sheet-add-cart').click();
  await expect(page.locator('.cart-badge-count')).toHaveText('1');
});
