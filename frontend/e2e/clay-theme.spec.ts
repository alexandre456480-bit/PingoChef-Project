import { expect, test, type Page } from '@playwright/test';

const layouts = ['default', 'arched-cover', 'brand-hero', 'immersive-cover', 'signature-cover', 'product-gallery', 'compact-menu'];
const palettes = [
  { primary: '#305D49', secondary: '#B4AB83', accent: '#B44D28', background: '#FBF6EC', surface: '#FFFFFF', textPrimary: '#27332A', textSecondary: '#536058' },
  { primary: '#D15465', secondary: '#51455D', accent: '#FF9E60', background: '#17121B', surface: '#28202C', textPrimary: '#F6EEF0', textSecondary: '#C7BBC4' },
];
const photo = '/landing/conversion-burger.webp';
const categories = [{ id: 'food', name: 'Pratos da Casa', isActive: true, iconType: 'none' }];
const items = Array.from({ length: 3 }, (_, index) => ({
  id: `burger-${index}`, name: ['Burger da Casa', 'Burger Especial com cebola caramelizada e molho da casa', 'Burger Clássico'][index],
  description: index === 2 ? '' : 'Burger artesanal, alface e molho da casa.',
  categoryId: 'food', subcategoryId: 'grill', price: 29.90, imageUrl: index === 1 ? null : photo,
  isAvailable: true, likesCount: 5, ...(index === 0 ? { highlightType: 'promotion', promotionalPrice: 26.90 } : {}),
}));

async function publicFixture(page: Page, layout: string, palette: number) {
  let theme = 'default';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  await page.route('**/api/v1/public/menu/clay-test', route => route.fulfill({ json: { success: true, data: {
    business: { name: 'Casa da Serra', slug: 'clay-test', logoUrl: '/logo_img.webp', welcomeBgType: 'color' },
    design: {
      templateKey: theme, fontHeading: palette ? 'Lora' : 'Outfit', fontBody: palette ? 'Lora' : 'Inter',
      palette: { key: 'custom', colors: palettes[palette] }, heroBanners: [photo],
      homeBlocks: ['hero', 'categories', 'promotion', 'most_liked'].map((type, position) => ({ id: type, type, enabled: true, position })),
      customConfig: { layout_style: layout, hero_scope: 'all_categories', enable_likes: true, enable_cart: true,
        home_icons: { home: null }, first_block_image: { enabled: true, imageUrl: photo },
        intro_card: { enabled: true, description: 'Aberto de terça a domingo.' } },
    },
    categories, subcategories: [{ id: 'grill', name: 'Na brasa', categoryId: 'food' }], items,
  } } }));
  return async (key: string) => {
    theme = key;
    await page.goto('/m/clay-test');
    await page.getByRole('button', { name: 'Ver o Cardápio', exact: true }).click();
    const root = page.locator('.menu-viewport');
    await expect(root).toHaveAttribute('data-menu-theme', key);
    await expect(root).toHaveAttribute('data-menu-layout', layout);
    await expect(root.locator('.hero-slide-image')).toHaveAttribute('src', photo);
    return root;
  };
}

for (const [index, layout] of layouts.entries()) {
  test(`Claymorphism preserves ${layout} geometry and branding on Home and Category`, async ({ page }, info) => {
    const palette = index % 2;
    if (info.project.name.includes('mobile')) {
      await page.setViewportSize({ width: [320, 360, 375, 390, 414, 430, 393][index], height: 840 });
    } else if (layout === 'product-gallery') {
      await page.setViewportSize({ width: 768, height: 1024 });
    }
    const open = await publicFixture(page, layout, palette);
    const readGeometry = (selectors: string[]) => page.evaluate(list => list.map(selector => {
      const node = document.querySelector(selector)!;
      const box = node.getBoundingClientRect(), css = getComputedStyle(node);
      return [box.x, box.y, box.width, box.height, css.borderRadius, css.gridTemplateColumns, css.color, css.fontFamily, css.backgroundColor];
    }), selectors);
    const home = ['.showcase-hero-banner', '.template-logo-wrap', '.category-nav-pill'];
    const catalog = ['.product-item-card', '.product-card-photo', '.card-item-title', '.items-grid'];
    const neutral = await open('default');
    const homeGeometry = await readGeometry(home);
    await neutral.getByRole('button', { name: 'Pratos da Casa', exact: true }).click();
    await expect(neutral.locator('.product-item-card')).toHaveCount(3);
    const catalogGeometry = await readGeometry(catalog);
    const clay = await open('claymorphism');
    await expect(clay).toHaveCSS('--surface-color', palettes[palette].surface);
    await expect(clay).toHaveCSS('--body-font', new RegExp(palette ? 'Lora' : 'Inter'));
    await expect(clay.locator('.hero-banner-overlay')).toBeAttached();
    expect(await readGeometry(home)).toEqual(homeGeometry);
    expect(await clay.locator('.showcase-hero-banner').evaluate(hero => getComputedStyle(hero, '::after').content)).toBe('""');
    const firstImage = clay.locator('.home-first-block-image');
    await expect(firstImage).toHaveCSS('outline-style', 'none');
    await expect(firstImage.locator('img')).toHaveCSS('outline-width', '1px');
    expect(await clay.locator('.block-title').first().evaluate(title => getComputedStyle(title, '::before').borderRadius)).toBe('12px');
    await page.screenshot({ path: info.outputPath('inicio.png') });
    await clay.getByRole('button', { name: 'Pratos da Casa', exact: true }).click();
    await expect(clay.locator('.product-item-card')).toHaveCount(3);
    expect(await readGeometry(catalog)).toEqual(catalogGeometry);
    expect(await clay.evaluate(root => root.scrollWidth - root.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: info.outputPath('categoria.png') });
    const subcategory = clay.getByRole('button', { name: /Na brasa/ });
    await expect(subcategory.locator('.subcat-indicator')).toBeHidden();
    await subcategory.click();
    await expect(subcategory).toHaveAttribute('aria-expanded', 'false');
    await subcategory.click();
    await clay.locator('.btn-view-item').first().click();
    await expect(clay.getByRole('dialog', { name: 'Burger da Casa' })).toBeVisible();
  });
}
