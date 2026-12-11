import { test, expect } from '@playwright/test';

const business = { name:'Vídeo Segurança',slug:'video-security',description:'Menu continua disponível',logoUrl:'/logo_img.webp',coverImageUrl:'/logo_img.webp',welcomeBgType:'color',welcomeBgColor:'#2D1822' };
const response = { success:true,data:{ business,design:{templateKey:'modern',palette:{key:'gourmet_royal',name:'Gourmet Royal',colors:{primary:'#8B1A3A',secondary:'#D26E2D',accent:'#F47B20',background:'#FAF5F0',surface:'#FFFFFF',textPrimary:'#2D1822',textSecondary:'#6E5D65'}},fontHeading:'Outfit',fontBody:'Inter',fontPair:'modern_clean',categoryStyle:'icon_name',homeBlocks:[{id:'best',type:'best_seller',label:'Mais vendidos',enabled:true,position:0}],heroBanners:[],customConfig:{enable_likes:false,enable_cart:false}},categories:[{id:'category',name:'Pratos',displayOrder:0,isActive:true}],subcategories:[],items:[{id:'item',categoryId:'category',name:'Produto preservado',description:'Com foto',price:29.9,promotionalPrice:null,imageUrl:'/logo_img.webp',isAvailable:true,isHighlighted:true,highlightType:'best_seller',showPrice:true,likesCount:0,displayOrder:0,media:[{id:'media',mediaType:'video',source:'mux',position:0,durationSeconds:10,aspectRatio:'16:9'}]}] } };

test('MVP skips playback for legacy media and keeps the product photo usable',async({page})=>{
  test.setTimeout(60000);
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//,route=>route.fulfill({body:''}));
  await page.route('**/api/v1/public/menu/video-security',route=>route.fulfill({json:response}));
  await page.route('**/api/v1/public/menu/video-security/events',route=>route.fulfill({status:202,json:{success:true}}));
  await page.route('**/api/v1/public/menu/video-security/vitals',route=>route.fulfill({status:202,json:{success:true}}));
  let requested = 0;
  await page.route('**/api/v1/public/menus/**/playback', route => {
    requested++;
    return route.abort();
  });
  await page.goto('/m/video-security');
  await page.getByRole('button',{name:/ver o cardápio/i}).click();
  await page.locator('.best-seller-card').click();
  await expect(page.getByRole('button',{name:/reproduzir vídeo/i})).toHaveCount(0);
  await expect(page.locator('.product-modal-sheet')).toContainText('Produto preservado');
  await expect(page.locator('mux-player')).toHaveCount(0);
  expect(requested).toBe(0);
  await expect(page.locator('.media-stage img').first()).toBeVisible();
});
