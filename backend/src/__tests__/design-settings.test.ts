import express from 'express';
import request from 'supertest';
import { createUserClient, supabaseAdmin } from '../config/supabase';
import designRoutes from '../routes/design.routes';
import businessRoutes from '../routes/business.routes';

jest.mock('../config/supabase', () => ({
  isSupabaseConfigured: true,
  supabaseAdmin: { from: jest.fn(), rpc: jest.fn() },
  createUserClient: jest.fn()
}));
jest.mock('../middleware/auth.middleware', () => ({
  authenticateJwt: (req: any, _res: any, next: any) => {
    req.businessId = 'owner-business';
    req.userId = 'owner-user';
    req.accessToken = 'owner-token';
    next();
  }
}));

const palette = {
  key: 'graphite_copper', name: 'Grafite & Cobre',
  colors: {
    primary: '#E8AE8C', secondary: '#62626C', accent: '#F8D3B1',
    background: '#202024', surface: '#303036', textPrimary: '#F9F5F1', textSecondary: '#C0B9B3'
  }
};
const upsert = jest.fn();
it('returns an actionable upgrade requirement when publication rejects a thematic template', async () => {
  (supabaseAdmin.rpc as jest.Mock).mockResolvedValueOnce({ data: null, error: { message: 'THEMATIC_TEMPLATE_REQUIRES_PLAN' } });
  const result = await request(app()).post('/business/publish');
  expect(result.status).toBe(403);
  expect(result.body.error).toMatchObject({ code: 'THEMATIC_TEMPLATE_REQUIRES_PLAN', requiredPlan: 'BASIC' });
});
it('persists the pixel font pair without replacing customer palette or icons', async () => {
  const response = await request(app()).put('/design').send({ palette, template_key: 'pixel',
    font_heading: 'Silkscreen', font_body: 'Pixelify Sans', font_pair: 'pixel_arcade',
    custom_config: { home_icons: { home: null }, enable_cart: false } });
  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0]).toMatchObject({ palette, template_key: 'pixel',
    font_heading: 'Silkscreen', font_body: 'Pixelify Sans', font_pair: 'pixel_arcade',
    custom_config: { home_icons: { home: null }, enable_cart: false } });
});
it.each(['emoji-2764-fe0f', 'emoji-1f44b-1f3fd', 'emoji-1f1e7-1f1f7', '3d-fluent-trophy', '2d-phosphor-trophy', '2d-pixel-home', '2d-pixel-burger', '2d-tabler-milkshake', '2d-lucide-cupcake', '3d-fluent-custard', '3d-fluent-lobster'])(
  'persists safe expanded catalog choice %s without changing tenant ownership', async home => {
    const response = await request(app()).put('/design').send({ palette, custom_config: { home_icons: { home } } });
    expect(response.status).toBe(200);
    expect(upsert.mock.calls[0][0]).toMatchObject({ business_id: 'owner-business', custom_config: { home_icons: { home } } });
  });
it('persists independent home icon choices including explicit absence', async () => {
  const response = await request(app()).put('/design').send({ palette,
    custom_config: { enable_cart: false, home_icons: { home: '2d-star', most_liked: null, featured_product: '3d-fire' } } });
  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0]).toMatchObject({ business_id: 'owner-business',
    custom_config: { enable_cart: false, home_icons: { home: '2d-star', most_liked: null, featured_product: '3d-fire' } } });
});
it.each([
  { home: '<svg onload="alert(1)">' }, { home: 'https://example.test/icon.svg' },
  { home: false }, { privateField: '2d-star' }, { combo: '2d-' + 'a'.repeat(61) },
  { home: 'emoji-d800' }, { home: 'emoji-110000' }, { home: 'emoji-3c' }, { home: 'emoji-1f600-1f600' },
])('rejects invalid home icon config %j', async home_icons => {
  const response = await request(app()).put('/design').send({ palette, custom_config: { home_icons } });
  expect(response.status).toBe(400); expect(upsert).not.toHaveBeenCalled();
});
function app() {
  const api = express();
  api.use(express.json());
  api.use('/design', designRoutes);
  api.use('/business', businessRoutes);
  api.use((error: any, _req: any, res: any, _next: any) => res.status(error.name === 'ZodError' ? 400 : 500).json({ error: error.name }));
  return api;
}
beforeEach(() => {
  upsert.mockResolvedValue({ error: null });
  (supabaseAdmin.rpc as jest.Mock).mockResolvedValue({ data: true, error: null });
  (createUserClient as jest.Mock).mockReturnValue({ from: () => ({ upsert }) });
});

it('provides a blank starting design when the business has no saved settings', async () => {
  const lookup = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null })
  };
  (createUserClient as jest.Mock).mockReturnValue({ from: () => lookup });

  const response = await request(app()).get('/design');

  expect(response.status).toBe(200);
  expect(response.body.data).toMatchObject({
    template_key: 'default',
    palette: { key: 'neutral' },
    custom_config: { hero_banners: [], intro_card: { enabled: false, title: '', description: '' } }
  });
  expect(lookup.eq).toHaveBeenCalledWith('business_id', 'owner-business');
});

it.each([undefined, 'slide'])('saves new palette/fonts without motion, accepting legacy value %s', async motion => {
  const response = await request(app()).put('/design').send({
    palette, font_heading: 'Oswald', font_body: 'Source Sans 3', font_pair: 'bold_street',
    motion, custom_config: { hero_banners: ['https://example.test/banner.webp'], enable_cart: false }
  });
  expect(response.status).toBe(200);
  expect(createUserClient).toHaveBeenCalledWith('owner-token');
  const saved = upsert.mock.calls[0][0];
  expect(saved).toMatchObject({
    business_id: 'owner-business', palette, font_heading: 'Oswald', font_body: 'Source Sans 3',
    custom_config: { hero_banners: ['https://example.test/banner.webp'], enable_cart: false }
  });
  expect(saved).not.toHaveProperty('motion');
  expect(response.body.data).not.toHaveProperty('motion');
});

it('saves the default template and publishes the owner menu', async () => {
  const api = app();
  const response = await request(api).put('/design').send({
    template_key: 'default', palette, font_heading: 'Oswald', font_body: 'Source Sans 3'
  });
  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0]).toMatchObject({
    template_key: 'default', palette, font_heading: 'Oswald', font_body: 'Source Sans 3'
  });
  const published = await request(api).post('/business/publish').send({});
  expect(published.status).toBe(200);
  expect(published.body).toMatchObject({ success: true, data: { published: true } });
  expect(supabaseAdmin.rpc).toHaveBeenCalledWith('publish_business_menu', {
    p_business_id: 'owner-business', p_owner_id: 'owner-user'
  });
});

it.each([
  { font_heading: 'Inter; background:url(https://example.test)' },
  { palette: { ...palette, colors: { ...palette.colors, primary: 'url(javascript:alert(1))' } } },
  { business_id: 'another-business' },
  { paletteFilter: 'dark' }
])('rejects unsafe styles, tenant overrides and UI-only fields before writing: %j', async extra => {
  const response = await request(app()).put('/design').send({ palette, ...extra });
  expect(response.status).toBe(400);
  expect(upsert).not.toHaveBeenCalled();
});

it.each(['minimal', 'modern', 'premium', 'dark', 'showcase', 'brand-cover', 'editorial-arc', 'curve-panels'])(
  'normalizes cached %s clients without persisting presentation markers', async key => {
    const block = { id: 'hero', type: 'hero', label: 'Capa', enabled: false, position: 4 };
    const response = await request(app()).put('/design').send({ template_key: key, palette,
      home_blocks: [block, { id: key, type: 'template_variant', label: 'Legacy', enabled: false, position: 5 }],
      custom_config: { template_variant: key, enable_cart: false, home_icons: { combo: null } } });
    expect(response.status).toBe(200);
    expect(upsert.mock.calls[0][0]).toMatchObject({ business_id: 'owner-business', template_key: 'default', palette,
      home_blocks: [block], custom_config: { enable_cart: false, home_icons: { combo: null } } });
    expect(response.body.data.custom_config).not.toHaveProperty('template_variant');
  });
it('rejects unknown template keys before writing', async () => {
  const response = await request(app()).put('/design').send({ template_key: 'arbitrary', palette });
  expect(response.status).toBe(400); expect(upsert).not.toHaveBeenCalled();
});

it('preserves description whitespace exactly when saving and returning the design', async () => {
  const description = '  Primeiro  parágrafo.\n\n    Segundo parágrafo.\nTexto <b>literal</b>.  ';
  const response = await request(app()).put('/design').send({ palette,
    custom_config: { intro_card: { enabled: true, title: 'Apresentação', description } } });
  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0].custom_config.intro_card.description).toBe(description);
  expect(response.body.data.custom_config.intro_card.description).toBe(description);
});

it.each(['centered-cover', 'arched-cover', 'brand-hero', 'signature-cover', 'pixel', 'retro-diner', 'circuit-tech', 'soft-wave', 'immersive-cover', 'nordic-tavern', 'japanese-izakaya', 'tropical-bamboo', 'mexican-fiesta', 'editorial-menu', 'product-gallery', 'compact-menu', 'sweet-boutique', 'royal-palace', 'liquid-glass', 'rounded-showcase', 'soft-showcase', 'double-showcase', 'claymorphism', 'luxurious', 'natural-organic', 'rustic-craft'])('persists %s independently of customer branding, optional sections and features', async template => {
  const block = { id: 'hero', type: 'hero', label: 'Capa', enabled: false, position: 3 };
  const response = await request(app()).put('/design').send({ template_key: template, palette,
    font_heading: 'Oswald', font_body: 'Lora', home_blocks: [block],
    custom_config: { enable_cart: false, home_icons: { home: null }, hero_scope: 'home_only' } });
  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0]).toMatchObject({ business_id: 'owner-business', template_key: template,
    palette, font_heading: 'Oswald', font_body: 'Lora', home_blocks: [block],
    custom_config: { enable_cart: false, home_icons: { home: null }, hero_scope: 'home_only' } });
});

it('falls back from retired Arcade Neon to the default theme while retaining the layout', async () => {
  const custom_config = { layout_style: 'signature-cover', enable_cart: false };
  const response = await request(app()).put('/design').send({ template_key: 'neon-arcade', palette, custom_config });
  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0]).toMatchObject({ template_key: 'default', palette, custom_config });
});

it('persists the optional first-block image without changing the block order or palette', async () => {
  const first_block_image = {enabled:true,imageUrl:'data:image/webp;base64,aGVsbG8='};
  const home_blocks = [{id:'promo',type:'promotion',label:'Ofertas',enabled:true,position:0}];
  const response = await request(app()).put('/design').send({palette,home_blocks,custom_config:{first_block_image}});
  expect(response.status).toBe(200);
  expect(upsert.mock.calls[0][0]).toMatchObject({business_id:'owner-business',palette,home_blocks,custom_config:{first_block_image}});
});
it.each([
  {enabled:true,imageUrl:'javascript:alert(1)'},
  {enabled:true,imageUrl:'data:image/svg+xml;base64,PHN2Zz4='},
  {enabled:true,imageUrl:'https://user:password@example.test/photo.png'},
  {enabled:'true',imageUrl:'/image.webp'},
  {enabled:true,imageUrl:'/image.webp',business_id:'foreign'}
])('rejects unsafe first-block image settings: %j', async first_block_image => {
  const response = await request(app()).put('/design').send({palette,custom_config:{first_block_image}});
  expect(response.status).toBe(400);
  expect(upsert).not.toHaveBeenCalled();
});
test('validates and persists an independent layout choice', async () => {
  const body = { palette, template_key: 'mexican-fiesta', custom_config: { layout_style: 'signature-cover', enable_cart: false } };
  await request(app()).put('/design').send(body).expect(200);
  expect(upsert.mock.calls[0][0]).toMatchObject(body);
  await request(app()).put('/design').send({ ...body, custom_config: { layout_style: 'bento' } }).expect(200);
  expect(upsert.mock.calls[1][0]).toMatchObject({ custom_config: { layout_style: 'immersive-cover' } });
  await request(app()).put('/design').send({ ...body, custom_config: { layout_style: 'legacy' } }).expect(400);
  expect(upsert).toHaveBeenCalledTimes(2);
});
