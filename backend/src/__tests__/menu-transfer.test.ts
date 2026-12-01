import { validateMenuArchive, remapMenuArchive } from '../services/menu-transfer.schema';

import { archiveFixture } from './fixtures/menu-archive';
describe('Portable menu contract', () => {
  it('keeps the selected layout in archives and accepts older archives without one', () => {
    const old = archiveFixture();
    expect(validateMenuArchive(old).design?.custom_config).not.toHaveProperty('layout_style');
    const design = { ...old.design, template_key: 'mexican-fiesta', custom_config: { ...old.design.custom_config, layout_style: 'showcase' } };
    const mapped = remapMenuArchive(validateMenuArchive({ ...old, design }));
    expect(mapped.design).toMatchObject({ template_key: 'mexican-fiesta', custom_config: { layout_style: 'immersive-cover' } });
    expect(() => validateMenuArchive({ ...old, design: { ...design, custom_config: { layout_style: '__proto__' } } })).toThrow();
  });
  it('remaps complementary products and rejects invalid recommendation links', () => {
    const doc = archiveFixture();
    doc.items.push({ ...doc.items[0], id: '44444444-4444-4444-8444-444444444444', name: 'Complemento' });
    doc.productRecommendations = [{ triggerProductId: doc.items[0].id, recommendedProductIds: [doc.items[1].id] }];
    const mapped = remapMenuArchive(validateMenuArchive(doc));
    expect(mapped.productRecommendations).toEqual([{ triggerProductId: mapped.items[0].id, recommendedProductIds: [mapped.items[1].id] }]);
    for (const ids of [[doc.items[0].id], [doc.items[1].id, doc.items[1].id], ['55555555-5555-4555-8555-555555555555']]) {
      doc.productRecommendations[0].recommendedProductIds = ids;
      expect(() => validateMenuArchive(doc)).toThrow();
    }
    expect(validateMenuArchive(archiveFixture()).productRecommendations).toEqual([]);
  });
  it('accepts AVIF and discards unused banners left behind after deleting a category', () => {
    const doc = archiveFixture();
    doc.items[0].imageUrl = 'data:image/avif;base64,aGVsbG8=';
    doc.design.custom_config.category_hero_configs['55555555-5555-4555-8555-555555555555'] = { enabled: true, banners: [] };
    const validated = validateMenuArchive(doc);
    expect(Object.keys((validated.design!.custom_config as any).category_hero_configs)).toEqual([doc.categories[0].id]);
  });
  it('preserves customer customization and remaps every relationship without accepting ownership', () => {
    const doc = validateMenuArchive(archiveFixture()), mapped = remapMenuArchive(doc);
    expect(mapped.business).toEqual(doc.business);
    expect(mapped.categories[0].id).not.toBe(doc.categories[0].id);
    expect(mapped.subcategories[0].categoryId).toBe(mapped.categories[0].id);
    expect(mapped.items[0].categoryId).toBe(mapped.categories[0].id);
    expect(mapped.items[0].subcategoryId).toBe(mapped.subcategories[0].id);
    expect(Object.keys((mapped.design!.custom_config as any).category_hero_configs)).toEqual([mapped.categories[0].id]);
    expect(mapped.design!.palette).toEqual(doc.design!.palette);
  });
  it.each(['owner_user_id', 'id', 'slug', 'status', 'plan'])('rejects protected business field %s', key => {
    const doc = archiveFixture(); doc.business[key] = 'forged'; expect(() => validateMenuArchive(doc)).toThrow();
  });
  it.each(['javascript:alert(1)', 'data:image/svg+xml;base64,AAAA', 'https://user:pass@example.com/a.png', '//example.com/a.png', '<img src=x onerror=alert(1)>'])('rejects unsafe image %s', image => {
    const doc = archiveFixture(); doc.business.logo_url = image; expect(() => validateMenuArchive(doc)).toThrow();
  });
  it('rejects broken references, duplicates, invalid promotions, prototype keys and unsupported versions', () => {
    for (const mutate of [
      (d: any) => d.items[0].subcategoryId = d.categories[0].id,
      (d: any) => d.categories.push(d.categories[0]),
      (d: any) => d.items[0].promotionalPrice = 30,
      (d: any) => d.design.custom_config.constructor = { pollute: true },
      (d: any) => d.version = 2,
      (d: any) => d.design.template_key = 'unregistered-template',
      (d: any) => d.design.custom_config.category_hero_configs.foreign = { enabled: true, banners: [] }
    ]) { const doc = archiveFixture(); mutate(doc); expect(() => validateMenuArchive(doc)).toThrow(); }
  });
});
