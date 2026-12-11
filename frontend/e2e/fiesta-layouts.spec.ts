import { expect, test } from '@playwright/test';
import { MENU_LAYOUTS } from '../src/app/constants/menu-layouts';

test.setTimeout(180_000);

const logo = '/logo_img.webp';
const categories = ['Pratos da Casa', 'Bebidas artesanais e outras opções', 'Sobremesas'].map((name, id) =>
  ({ id: String(id), name, iconType: 'none', isActive: true }));
const subcategories = [{ id: 'plates', categoryId: '0', name: 'Especialidades da casa com nomes longos' }];
const items = ['Frango com molho da casa', 'Taco de cogumelos com pimenta suave', 'Batata crocante'].map((name, id) => ({
  id: String(id), name, categoryId: '0', subcategoryId: 'plates', price: 1299.90, promotionalPrice: 999.90,
  description: 'Especialidade preparada na hora com ingredientes frescos e molho da casa.',
  isAvailable: true, showPrice: true, imageUrl: logo, likesCount: 12,
}));
const colors = { primary: '#8b1528', secondary: '#d1ab70', accent: '#c85012', background: '#fff5e4', surface: '#fffcf5', textPrimary: '#4a2618', textSecondary: '#63503d' };
const homeBlocks = ['hero', 'categories'].map((type, position) => ({ id: type, type, label: type, enabled: true, position }));
const socialLinks = [{ platform: 'instagram', url: 'https://www.instagram.com/pingochef/' }];
const business = { id: 'tenant', name: 'Restaurante com nome longo e identidade própria', slug: 'fiesta-layouts', description: 'Receitas artesanais e sabores da casa.', logo_url: logo, social_links: socialLinks };

for (const theme of ['mexican-fiesta', 'pixel', 'retro-diner', 'circuit-tech', 'soft-wave', 'japanese-izakaya', 'rounded-showcase', 'liquid-glass', 'sweet-boutique', 'royal-palace', 'nordic-tavern', 'tropical-bamboo']) {
test(`${theme} keeps the same menu and controls across structural styles`, async ({ page }, info) => {
  let key: string | undefined;
  let templateKey = theme;
  const coverDecorations = new Set<string>();
  const hasStyledHome = ['pixel', 'rounded-showcase', 'liquid-glass', 'circuit-tech', 'soft-wave', 'sweet-boutique', 'royal-palace', 'retro-diner', 'nordic-tavern', 'tropical-bamboo', 'mexican-fiesta'].includes(theme);
  const compareCover = theme === 'tropical-bamboo' || theme === 'mexican-fiesta';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  await page.route('**/api/v1/public/**', route => route.fulfill({ json: { success: true, data: {
    business: { ...business, logoUrl: logo, socialLinks, welcomeBgType: 'color' },
    design: { templateKey, homeBlocks: hasStyledHome
      ? [...homeBlocks, { id: 'promotion', type: 'promotion', label: 'Promoções', enabled: true, position: 2 }]
      : homeBlocks, fontHeading: 'Oswald', fontBody: 'Inter',
      palette: { key: 'custom', colors }, heroBanners: [logo, logo], customConfig: { layout_style: key, enable_cart: Boolean(key), enable_likes: Boolean(key),
        ...((compareCover || theme === 'nordic-tavern') && { intro_card: { enabled: true, title: 'Avisos', description: 'Confira o horário da casa.' } }),
        ...(hasStyledHome && { first_block_image: { enabled: true, imageUrl: logo } }) } },
    categories, subcategories, items,
  } } }));
  const open = async () => {
    await page.goto('/m/fiesta-layouts');
    await page.getByRole('button', { name: 'Ver o Cardápio' }).click();
    await expect(page.locator('.showcase-hero-banner')).toBeVisible();
  };
  await open();
  await expect(page.locator('[data-menu-layout]')).toHaveCount(0);
  await expect(page.locator('.cart-capsule-btn')).toHaveCount(0);
  const coverGeometry = () => page.locator('.showcase-hero-banner').evaluate(cover => {
    const bounds = cover.getBoundingClientRect();
    const frame = getComputedStyle(cover);
    const viewport = cover.closest('.menu-viewport')!.getBoundingClientRect();
    const rect = (element: Element) => {
      const box = element.getBoundingClientRect();
      return [box.left - bounds.left, box.top - bounds.top, box.width, box.height];
    };
    const brand = cover.parentElement!.querySelector('.template-brand-header')!;
    const image = cover.querySelector('.hero-slide-image')!;
    return {
      width: bounds.width, height: bounds.height, inset: bounds.left - viewport.left,
      radius: frame.borderRadius, mask: frame.maskImage, clip: frame.clipPath,
      track: rect(cover.querySelector('.hero-carousel-track')!),
      dots: rect(cover.querySelector('.carousel-dots-wrap')!),
      brand: rect(brand), logo: rect(brand.querySelector('.template-logo')!),
      logoRadius: getComputedStyle(brand.querySelector('.template-logo')!).borderRadius,
      image: rect(image), fit: getComputedStyle(image).objectFit,
    };
  });
  for (const layout of MENU_LAYOUTS) {
    key = layout.key;
    await page.setViewportSize({ width: 390, height: 844 });
    let phoneBaseline;
    let desktopBaseline;
    if (compareCover) {
      templateKey = 'default';
      await open();
      phoneBaseline = await coverGeometry();
      await page.setViewportSize({ width: 1280, height: 844 });
      desktopBaseline = await coverGeometry();
      templateKey = theme;
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await open();
    const viewport = page.locator('.menu-viewport');
    await expect(viewport).toHaveAttribute('data-template', key === 'compact-menu' ? key : compareCover ? 'default' : theme);
    await expect(viewport).toHaveAttribute('data-menu-layout', key);
    if (key === 'brand-hero' || key === 'immersive-cover' || key === 'product-gallery' || (theme === 'pixel' && key !== 'compact-menu' && key !== 'default')) await expect(viewport.locator('.template-brand-copy')).toHaveCount(0);
    else await expect(viewport.locator('.template-brand-copy h2')).toHaveCSS('font-family', /Oswald/);
    await expect(viewport).toHaveCSS('--primary-color', colors.primary);
    const hero = viewport.locator('.showcase-hero-banner');
    await expect(hero).toHaveCSS('aspect-ratio', key === 'default' ? '16 / 9' : key === 'compact-menu' ? '2.5 / 1' : layout.heroRatio);
    if (theme === 'mexican-fiesta') {
      await expect(viewport).toHaveAttribute('data-menu-theme', theme);
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.intro-description-card')).toBeVisible();
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('background-image', /svg/);
      const papel = await hero.evaluate(el => {
        const flags = getComputedStyle(el, '::before');
        return { mask: flags.maskImage, pointerEvents: flags.pointerEvents };
      });
      expect(papel).toMatchObject({ mask: expect.stringContaining('data:image/svg+xml'), pointerEvents: 'none' });
      expect(await coverGeometry(), `${key} cover at 390px`).toEqual(phoneBaseline);
      await page.setViewportSize({ width: 1280, height: 844 });
      expect(await coverGeometry(), `${key} cover at 1280px`).toEqual(desktopBaseline);
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (theme === 'pixel') {
      await expect(viewport).toHaveAttribute('data-menu-theme', 'pixel');
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('border-radius', '0px');
      await expect(viewport.locator('.promo-block .block-title').first()).toHaveCSS('border-radius', '0px');
      await expect(viewport.locator('.category-nav-pill').first()).toHaveCSS('border-radius', '0px');
    }
    if (theme === 'rounded-showcase') {
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('box-shadow', /inset/);
      await expect(viewport.locator('.category-nav-pill.active')).toHaveCSS('background-image', /radial-gradient/);
    }
    if (theme === 'liquid-glass') {
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('background-image', /radial-gradient/);
      await expect(viewport.locator('.category-nav-pill.active')).toHaveCSS('background-image', /linear-gradient\(135deg/);
    }
    if (theme === 'circuit-tech') {
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('box-shadow', /inset/);
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('padding-top', '10px');
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('background-image', /repeating-linear-gradient/);
    }
    if (theme === 'retro-diner') {
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('box-shadow', /inset/);
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('padding-left', '25px');
      const heroDetail = await hero.locator('.hero-carousel-track').evaluate(el => {
        const trim = getComputedStyle(el, '::after');
        return { background: trim.background, pointerEvents: trim.pointerEvents };
      });
      expect(heroDetail.background).toContain('gradient');
      expect(heroDetail.pointerEvents).toBe('none');
      expect(coverDecorations.has(heroDetail.background)).toBe(false);
      coverDecorations.add(heroDetail.background);
      const brandBand = await viewport.locator('.template-brand-header').evaluate(el => {
        const band = getComputedStyle(el, '::after');
        return { visible: band.content !== 'none' && band.display !== 'none',
          background: band.backgroundImage, pointerEvents: band.pointerEvents };
      });
      expect(brandBand).toMatchObject({ visible: true, background: expect.stringContaining('conic-gradient'), pointerEvents: 'none' });
    }
    if (theme === 'soft-wave') {
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('box-shadow', /inset/);
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('padding-top', '22px');
      const wave = await hero.locator('.hero-banner-overlay').evaluate(el => getComputedStyle(el, '::after').maskImage);
      expect(wave).toContain('image/svg+xml');
    }
    if (theme === 'sweet-boutique') {
      await expect(viewport).toHaveAttribute('data-menu-theme', theme);
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('box-shadow', /inset/);
      const title = viewport.locator('.promo-block .block-title');
      await expect(title).toHaveCSS('padding-top', '10px');
      expect(await title.evaluate(el => getComputedStyle(el, '::after').maskImage)).toContain('radial-gradient');
      const decoration = await hero.locator('.hero-carousel-track').evaluate(el => {
        const ornament = getComputedStyle(el, '::after');
        const slide = getComputedStyle(el.querySelector('.hero-carousel-slide.active')!);
        return { mask: ornament.maskImage, abovePhoto: Number(ornament.zIndex) > Number(slide.zIndex),
          pointerEvents: ornament.pointerEvents };
      });
      expect(decoration).toMatchObject({ abovePhoto: true, pointerEvents: 'none' });
      expect(decoration.mask).not.toBe('none');
      expect(coverDecorations.has(decoration.mask)).toBe(false);
      coverDecorations.add(decoration.mask);
    }
    if (theme === 'royal-palace') {
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('box-shadow', /inset/);
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('padding-bottom', '19px');
      await expect(viewport.locator('.category-nav-pill.active')).toHaveCSS('background-image', /repeating-linear-gradient/);
      const drape = await hero.locator('.hero-carousel-track').evaluate(el => getComputedStyle(el, '::before').clipPath);
      expect(drape).toContain('polygon');
      expect(coverDecorations.has(drape)).toBe(false);
      coverDecorations.add(drape);
      const logoMedallion = viewport.locator('.template-logo-wrap');
      if (key !== 'brand-hero' && key !== 'compact-menu') {
        await expect(logoMedallion).toHaveCSS('border-radius', '50%');
        const ornaments = await logoMedallion.evaluate(el => ['::before', '::after'].map(part => {
          const style = getComputedStyle(el, part);
          return { content: style.content, mask: style.maskImage };
        }));
        for (const ornament of ornaments) {
          expect(ornament.content).not.toBe('none');
          expect(ornament.mask).toContain('image/svg+xml');
        }
      }
    }
    if (theme === 'nordic-tavern') {
      const notice = viewport.locator('.intro-description-card');
      await expect(notice).toContainText('Confira o horário da casa.');
      expect(await notice.evaluate(el => getComputedStyle(el, '::before').backgroundImage)).toContain('radial-gradient');
      const flag = viewport.locator('.template-logo-wrap');
      expect(await flag.evaluate(el => getComputedStyle(el, '::before').clipPath)).toContain('polygon');
      if (['arched-cover', 'immersive-cover', 'signature-cover'].includes(key)) {
        await expect(flag.locator('.template-logo')).toHaveCSS('border-radius', '0px');
        await expect(flag.locator('.template-logo')).toHaveCSS('object-fit', 'contain');
      }
      const sideImage = viewport.locator('.home-first-block-image');
      await expect(sideImage).toBeVisible();
      await expect.poll(() => sideImage.evaluate(el => {
        const photo = el.querySelector('img')!.getBoundingClientRect();
        const frame = getComputedStyle(el, '::after');
        return Math.abs(photo.height - Number.parseFloat(frame.height));
      })).toBeLessThan(1);
      const fastening = await viewport.locator('.category-nav-pill').first().evaluate(el => {
        const hook = getComputedStyle(el, '::before');
        return hook.content === 'none' ? '' : hook.backgroundImage;
      });
      expect(fastening).toContain('radial-gradient');
      await expect(viewport.locator('.home-side-card').first()).toHaveCSS('box-shadow', /inset/);
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('padding-bottom', '17px');
      await expect(viewport.locator('.category-nav-pill.active')).toHaveCSS('background-image', /repeating-linear-gradient/);
      await expect(viewport.locator('.cat-nav-scroll')).toHaveCSS('padding-inline-start', '8px');
      await expect(viewport.locator('.floating-controls-capsule')).toHaveCSS('box-shadow', 'none');
      const categoryGap = expect.poll(() => viewport.evaluate(el => {
        const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
        return Math.round(rect('.categories-nav-section').top -
          Math.max(rect('.showcase-hero-banner').bottom, rect('.template-brand-header').bottom));
      }));
      if (key === 'immersive-cover') {
        await categoryGap.toBe(-16);
        await expect(viewport.locator('.categories-nav-section + .intro-description-wrapper')).toBeVisible();
        const mount = await hero.evaluate(el => {
          const cover = el.getBoundingClientRect();
          const flag = el.querySelector('.template-logo-wrap')!.getBoundingClientRect();
          const track = el.querySelector('.hero-carousel-track')!;
          const rail = Number.parseFloat(getComputedStyle(track, '::before').borderTopWidth);
          return { rail, top: flag.top - cover.top, center: Math.abs(flag.left + flag.width / 2 - cover.left - cover.width / 2) };
        });
        expect(mount.rail).toBeGreaterThanOrEqual(22);
        expect(mount.rail).toBeLessThanOrEqual(28);
        expect(mount.top).toBeLessThan(mount.rail);
        expect(mount.center).toBeLessThan(1);
      } else {
        await categoryGap.toBeGreaterThanOrEqual(8);
      }
      const hardware = await hero.locator('.hero-carousel-track').evaluate(el => getComputedStyle(el, '::after').background);
      expect(hardware).toContain('radial-gradient');
      expect(coverDecorations.has(hardware)).toBe(false);
      coverDecorations.add(hardware);
    }
    await expect(viewport.locator('.showcase-hero-banner .template-logo')).toHaveCount(
      layout.brandPosition === 'inside-hero' ? 1 : 0,
    );
    if (key === 'arched-cover') await expect(hero).toHaveCSS('border-bottom-left-radius', '50% 20%');
    if (key === 'signature-cover') await expect(hero).toHaveCSS('mask-image', /radial-gradient/);
    if (theme === 'tropical-bamboo') {
      await expect(viewport).toHaveAttribute('data-menu-theme', 'tropical-bamboo');
      const logoFrame = await viewport.locator('.template-logo-wrap').evaluate(logo => {
        const menu = logo.closest<HTMLElement>('.menu-viewport')!;
        const palette = { '--accent-color': '#44abdc', '--primary-color': '#075078',
          '--secondary-color': '#73bc90' };
        const paint = (pseudo: string) => getComputedStyle(logo, pseudo).backgroundImage;
        const original = [paint('::before'), paint('::after')];
        const previous = Object.keys(palette).map(name => [name, menu.style.getPropertyValue(name)] as const);
        for (const [name, value] of Object.entries(palette)) menu.style.setProperty(name, value);
        const recolored = [paint('::before'), paint('::after')];
        for (const [name, value] of previous) menu.style.setProperty(name, value);
        return {
          rim: getComputedStyle(logo, '::before').maskComposite,
          garnish: getComputedStyle(logo, '::after').maskImage,
          recolored: recolored.every((layer, index) => layer !== original[index]),
        };
      });
      expect(logoFrame).toMatchObject({ rim: expect.stringContaining('exclude'), garnish: expect.stringContaining('data:image/svg+xml'), recolored: true });
      await expect(viewport.locator('.intro-description-card')).toBeVisible();
      await expect(viewport.locator('.home-first-block-image')).toBeVisible();
      await expect(viewport.locator('.promo-block .block-title')).toHaveCSS('background-image', /svg/);
      await expect(viewport.locator('.category-nav-pill.active')).toHaveCSS('background-color', 'rgb(139, 21, 40)');
      const finish = await hero.evaluate(el => {
        const decoration = getComputedStyle(el, '::after');
        return { paint: decoration.background, rim: decoration.boxShadow, pointerEvents: decoration.pointerEvents, layer: decoration.zIndex };
      });
      expect(finish).toMatchObject({ paint: expect.stringContaining('repeating-linear-gradient'), rim: expect.stringContaining('inset'), pointerEvents: 'none', layer: '2' });
      if (key === 'signature-cover') {
        const curve = await hero.evaluate(el => getComputedStyle(el, '::before').maskImage);
        expect(curve).toContain('radial-gradient');
      }
      expect(coverDecorations.has(finish.paint)).toBe(false);
      coverDecorations.add(finish.paint);
      expect(await coverGeometry(), `${key} cover at 390px`).toEqual(phoneBaseline);
      await page.setViewportSize({ width: 1280, height: 844 });
      expect(await coverGeometry(), `${key} cover at 1280px`).toEqual(desktopBaseline);
      await page.setViewportSize({ width: 390, height: 844 });
    }
    const social = viewport.getByRole('button', { name: 'Informações do cardápio' });
    await social.click();
    await expect(viewport.getByRole('link', { name: /Instagram/ })).toBeVisible();
    await social.click();
    await viewport.getByRole('button', { name: 'Banner 2' }).click();
    await expect(viewport.getByRole('button', { name: 'Banner 2' })).toHaveClass(/active/);
    await page.screenshot({ path: info.outputPath(`${key}.png`) });
    await viewport.getByRole('button', { name: 'Pratos da Casa', exact: true }).click();
    await expect(viewport.locator('.product-item-card')).toHaveCount(3);
    if (theme === 'tropical-bamboo' && key === 'immersive-cover') {
      const ties = await viewport.locator('.showcase-hero-banner + .categories-nav-section').evaluate(section =>
        ['::before', '::after'].map(pseudo => {
          const tie = getComputedStyle(section, pseudo);
          return { braid: tie.backgroundImage, transform: tie.transform, pointerEvents: tie.pointerEvents };
        }),
      );
      for (const tie of ties) {
        expect(tie).toMatchObject({ braid: expect.stringContaining('repeating-linear-gradient'), pointerEvents: 'none' });
        expect(tie.transform).not.toBe('none');
      }
      expect(ties[0].transform).not.toBe(ties[1].transform);
      await page.screenshot({ path: info.outputPath('tropical-immersive-category-ropes.png') });
    }
    if (theme === 'retro-diner') {
      await expect(viewport.locator('.section-heading')).toHaveCSS('clip-path', /^polygon/);
      await expect(viewport.locator('.category-nav-pill.active')).toHaveCSS('box-shadow', /inset.+inset/);
      const trim = await viewport.locator('.product-card-photo').first().evaluate(el => getComputedStyle(el, '::after').backgroundImage);
      expect(trim).toContain('conic-gradient');
      await page.screenshot({ path: info.outputPath(`${key}-catalog.png`) });
    }
    if (key === 'compact-menu') {
      const photo = viewport.locator('.product-card-photo').first();
      await expect(photo).toHaveCSS('border-radius', '50%');
      const geometry = await photo.evaluate(el => {
        const frame = el.closest('.product-item-card')!;
        const { width, height } = el.getBoundingClientRect();
        return { width, height, curve: parseFloat(getComputedStyle(frame).borderTopLeftRadius) };
      });
      expect(geometry.width).toBeGreaterThan(76);
      expect(geometry.height).toBeCloseTo(geometry.width, 0);
      expect(geometry.curve).toBeCloseTo(geometry.width / 2 + 1, 0);
    }
    for (const width of theme === 'mexican-fiesta' ? [320, 360, 375, 390, 430, 768, 1280] : [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await expect.poll(() => viewport.evaluate(element => {
        const by = (selector: string) => element.querySelector<HTMLElement>(selector)!;
        const rect = (selector: string) => by(selector).getBoundingClientRect();
        const bounds = element.getBoundingClientRect();
        const social = rect('app-social-menu button');
        const actions = rect('.floating-controls-capsule');
        const cards = [...element.querySelectorAll<HTMLElement>('.product-item-card')];
        const categories = [...element.querySelectorAll<HTMLElement>('.category-nav-pill')];
        const pixelPhotosFit = element.dataset['menuTheme'] !== 'pixel' || cards.every(card => {
          const photo = card.querySelector('.product-card-photo')!.getBoundingClientRect();
          const image = card.querySelector('.product-photo-img')!.getBoundingClientRect();
          const body = card.querySelector('.product-card-body')!.getBoundingClientRect();
          return photo.height > 0 && Math.abs(photo.bottom - image.bottom) <= 1 && Math.abs(photo.top - image.top) <= 1 &&
            Math.abs(photo.width - image.width) <= 1 &&
            (!card.closest(':is([data-menu-layout="immersive-cover"], [data-menu-layout="product-gallery"])') ||
              Math.abs(body.top - photo.bottom) <= 1);
        });
        return {
          aligned: Math.abs(social.top - actions.top) <= 5.1,
          controlsSeparated: social.right < actions.left,
          heroInside: rect('.showcase-hero-banner').left >= bounds.left - 1 && rect('.showcase-hero-banner').right <= bounds.right + 1,
          fits: cards.every(card => card.scrollWidth <= card.clientWidth + 1 &&
            card.querySelector('button.btn-view-item')!.getBoundingClientRect().right <= card.getBoundingClientRect().right),
          categoryTextFits: categories.every(category => category.scrollWidth <= category.clientWidth + 1),
          pixelPhotosFit,
          columns: getComputedStyle(by('.items-grid')).gridTemplateColumns.split(' ').length,
          imageOnTop: rect('.product-card-photo').bottom <= rect('.product-card-body').top,
        };
      }), { message: `${theme} · ${key} · ${width}px` }).toMatchObject({
        aligned: true,
        controlsSeparated: true, heroInside: true, fits: true, categoryTextFits: true, pixelPhotosFit: true,
        columns: key === 'product-gallery' ? 2 : 1, imageOnTop: key === 'immersive-cover' || key === 'product-gallery',
      });
    }
    await viewport.getByRole('button', { name: /Ver detalhes de Frango/ }).click();
    await expect(viewport.getByRole('dialog')).toContainText('Frango com molho da casa');
    if (theme === 'rounded-showcase') await expect(viewport.locator('.rounded-detail-brand')).toBeVisible();
    if (theme === 'sweet-boutique') {
      const details = viewport.getByRole('dialog');
      await expect(details.locator('.media-image')).toBeVisible();
      await expect(details.locator('app-product-media-gallery')).toHaveCSS('border-radius', '25px');
      await expect(details.locator('.media-stage')).toHaveCSS('aspect-ratio', '4 / 3');
      await expect(details.locator('.sheet-price-row')).toHaveCSS('border-top-style', 'dashed');
    }
    if (theme === 'liquid-glass') await expect(viewport.getByRole('dialog')).toHaveCSS('background-image', /radial-gradient/);
    if (theme === 'circuit-tech') await expect(viewport.locator('.sheet-close-btn')).toHaveCSS('clip-path', /polygon/);
    if (theme === 'retro-diner') await expect(viewport.locator('.media-stage')).toHaveCSS('aspect-ratio', '4 / 3');
    if (theme === 'soft-wave') {
      const details = viewport.getByRole('dialog');
      await expect(details).toHaveCSS('border-radius', '36px');
      await expect(details.locator('.media-image')).toBeVisible();
      const wave = details.locator('.media-wave-decoration');
      await expect(wave).toHaveCSS('mask-image', /radial-gradient/);
      await expect(wave).toHaveCSS('pointer-events', 'none');
      await expect(details.locator('.media-stage')).toHaveCSS('mask-image', 'none');
    }
    if (theme === 'pixel') {
      await expect(viewport.getByRole('dialog')).toHaveCSS('border-radius', '0px');
      await expect(viewport.locator('.sheet-close-btn')).toHaveCSS('box-shadow', /inset/);
    }
    await viewport.locator('.btn-sheet-add-cart').click();
    await viewport.locator('.cart-capsule-btn').click();
    await expect(viewport.locator('.cart-drawer-sheet')).toContainText('Frango com molho da casa');
    await viewport.locator('.drawer-close-btn').click();
    await viewport.getByRole('button', { name: 'Buscar prato ou bebida' }).click();
    await viewport.getByRole('textbox', { name: 'Buscar produtos' }).fill('cogumelos');
    await expect(viewport.locator('.product-item-card')).toHaveCount(1);
  }
});
}

test('style selection previews, discards, saves, reloads and publishes independently of theme', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  let published = false;
  let design = { template_key: 'mexican-fiesta', palette: { key: 'custom', colors },
    font_heading: 'Oswald', font_body: 'Inter', home_blocks: homeBlocks,
    custom_config: { hero_banners: [logo], enable_cart: true, layout_style: undefined as string | undefined } };
  await page.route('**/api/v1/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split('/api/v1/')[1];
    const fulfill = (data: unknown) => route.fulfill({ json: { success: true, data } });
    if (path === 'auth/me') return fulfill({ user: { id: 'owner' }, business, accountActive: true, isPublished: published,
      csrfToken: 'a'.repeat(64), plan: { code: 'BASIC' }, entitlements: { THEMATIC_TEMPLATES: true }, onboarding: { designConfigured: true } });
    if (path === 'business/tutorial') return fulfill({ tutorial_status: 'COMPLETED' });
    if (path === 'business') return fulfill(business);
    if (path === 'business/publish') { published = true; return fulfill({ published }); }
    if (path === 'design') {
      if (request.method() === 'PUT') design = request.postDataJSON();
      return fulfill(design);
    }
    if (path === 'categories') return fulfill(categories);
    if (path === 'subcategories') return fulfill(subcategories);
    if (path === 'items') return fulfill(items);
    return fulfill([]);
  });
  await page.goto('/dashboard');
  await page.locator('[data-tour="nav-design"]').click();
  const preview = page.locator('.preview-panel .menu-viewport');
  await expect(preview).toHaveAttribute('data-template', 'mexican-fiesta');
  await preview.getByRole('button', { name: 'Ver o Cardápio' }).click();
  const editor = page.locator('app-design-editor');
  const style = editor.locator('summary').filter({ has: page.getByRole('heading', { name: 'Estilos', exact: true }) });
  await editor.locator('[data-tour=design]').click();
  await expect(editor.getByRole('heading', { name: 'Temas', exact: true })).toBeVisible();
  await expect(editor.locator('.templates-grid')).toBeHidden();
  await editor.locator('summary').filter({ has: page.getByRole('heading', { name: 'Temas', exact: true }) }).click();
  await style.click();
  const option = (key: string) => editor.locator(`[data-layout-option="${key}"]`);
  await option('arched-cover').click();
  await expect(preview).toHaveAttribute('data-menu-layout', 'arched-cover');
  await expect(preview.locator('.showcase-hero-banner')).toHaveCSS('aspect-ratio', '1.95 / 1');
  await editor.getByRole('button', { name: 'Descartar', exact: true }).click();
  await expect(preview).not.toHaveAttribute('data-menu-layout', 'arched-cover');
  await option('brand-hero').click();
  await editor.locator('.template-card').filter({ has: page.getByRole('heading', { name: 'Pixel', exact: true }) }).click();
  await expect(preview).toHaveAttribute('data-template', 'pixel');
  await expect(preview).toHaveAttribute('data-menu-layout', 'brand-hero');
  await editor.locator('.template-card').filter({ has: page.getByRole('heading', { name: 'Palácio Real', exact: true }) }).click();
  await expect(preview).toHaveAttribute('data-menu-theme', 'royal-palace');
  await expect(preview).toHaveAttribute('data-menu-layout', 'brand-hero');
  await expect(editor.locator('.template-card').filter({ has: page.getByRole('heading', { name: 'Padrão', exact: true }) })).toHaveCount(0);
  await editor.locator('.template-card').filter({ has: page.getByRole('heading', { name: 'Tropical', exact: true }) }).click();
  await expect(preview).toHaveAttribute('data-template', 'default');
  await expect(preview).toHaveAttribute('data-menu-theme', 'tropical-bamboo');
  await expect(preview).toHaveAttribute('data-menu-layout', 'brand-hero');
  await expect(editor.locator('[data-layout-option]')).toHaveCount(MENU_LAYOUTS.length);
  await editor.locator('.template-card').filter({ has: page.getByRole('heading', { name: 'Fiesta Mexicana', exact: true }) }).click();
  await expect(preview).toHaveAttribute('data-menu-layout', 'brand-hero');
  await expect(editor.locator('[data-layout-option]')).toHaveCount(MENU_LAYOUTS.length);
  await expect(option('brand-hero')).toBeEnabled();
  const noTheme = editor.getByRole('button', { name: /Nenhum tema/ });
  await noTheme.click();
  await expect(noTheme).toHaveAttribute('aria-pressed', 'true');
  await expect(preview).toHaveAttribute('data-template', 'default');
  await expect(preview).toHaveAttribute('data-menu-layout', 'brand-hero');
  await page.locator('[data-tour=design-save]').click();
  await expect.poll(() => design.custom_config.layout_style).toBe('brand-hero');
  await page.reload();
  await expect(preview.getByRole('button', { name: 'Ver o Cardápio' })).toBeVisible({ timeout: 20_000 });
  await expect(preview).toHaveAttribute('data-menu-layout', 'brand-hero', { timeout: 20_000 });
  await page.locator('app-topbar [data-tour=publish-menu]').click();
  await expect.poll(() => published).toBe(true);
  expect(design).toMatchObject({ template_key: 'default', font_heading: 'Oswald',
    palette: { colors }, custom_config: { layout_style: 'brand-hero' } });
});
