// Defaults to inventory. Only --apply can upload variants or insert a manifest.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const { MENU_IMAGE_MAX_BYTES, MENU_IMAGE_WIDTHS } = require('../dist/constants/menu-images.js');
const dataImage = /^data:(image\/(?:png|jpeg|jpg|webp|avif|gif));base64,([a-z\d+/=\s]+)$/i;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const size = value => Buffer.byteLength(JSON.stringify(value));

function imageSlots(menu) {
  const business = menu.business ?? {};
  const slots = ['logo_url', 'welcome_bg_image', 'cover_image_url'].map(key => [business, key]);
  for (const row of [...(menu.categories ?? []), ...(menu.items ?? [])]) slots.push([row, 'image_url']);
  const design = menu.design ?? {};
  const config = design.custom_config ?? {};
  function addBanners(banners) {
    if (Array.isArray(banners)) {
      for (let index = 0; index < Math.min(banners.length, 5); index++) slots.push([banners, index]);
    }
  }
  addBanners(config.hero_banners || design.hero_banners);
  for (const [category, hero] of Object.entries(config.category_hero_configs || design.category_hero_configs || {}).slice(0, 200)) {
    if (/^[a-z\d_-]{1,100}$/i.test(category) && !['__proto__', 'constructor', 'prototype'].includes(category)) {
      addBanners(hero?.banners);
    }
  }
  if (config.first_block_image) slots.push([config.first_block_image, 'imageUrl']);
  return slots;
}

export async function prepareSnapshot(payload, encode = async () => null) {
  const compactPayload = structuredClone(payload);
  const slug = payload.business?.slug;
  assert.match(slug, /^[a-z0-9-]{1,100}$/);
  const assets = {};
  const processed = new Map();
  const metrics = { inlineReferences: 0, inlineBytes: 0, uniqueImages: 0, uniqueBytes: 0, preparedReferences: 0 };
  for (const [record, key] of imageSlots(compactPayload)) {
    const source = record[key];
    if (typeof source !== 'string' || source.length > 6_000_000) continue;
    const match = dataImage.exec(source.trim());
    if (!match) continue;
    const type = match[1].toLowerCase().replace('image/jpg', 'image/jpeg');
    const bytes = Buffer.from(match[2], 'base64');
    const digest = hash(bytes);
    const identity = `${type}:${digest}`;
    metrics.inlineReferences++;
    metrics.inlineBytes += Buffer.byteLength(source);
    if (!processed.has(identity)) {
      metrics.uniqueImages++;
      metrics.uniqueBytes += bytes.length;
      processed.set(identity, await encode(type, bytes, digest));
    }
    const width = processed.get(identity);
    if (!width) continue;
    assets[digest] = width;
    record[key] = `/api/v1/public/menu/${slug}/images/${digest}/${width}.webp`;
    metrics.preparedReferences++;
  }
  return { compactPayload, assets, metrics: { ...metrics, originalJsonBytes: size(payload), compactJsonBytes: size(compactPayload) } };
}

async function createEncoder(browser) {
  const page = await browser.newPage();
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('http://127.0.0.1/');
  return (type, bytes) => page.evaluate(async ({ mime, base64, widths, maxBytes }) => {
    if (mime === 'image/gif' || !await ImageDecoder.isTypeSupported(mime)) return [];
    const data = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const decoder = new ImageDecoder({ type: mime, data });
    try {
      await decoder.tracks.ready;
      if (!decoder.tracks.selectedTrack || decoder.tracks.selectedTrack.animated) return [];
      const bitmap = await createImageBitmap(new Blob([data], { type: mime }));
      try {
        if (bitmap.width * bitmap.height > 24_000_000) return [];
        const max = Math.min(bitmap.width, 1280);
        const candidates = [...widths.filter(width => width < max), max];
        const output = [];
        for (const width of candidates) {
          const canvas = new OffscreenCanvas(width, Math.max(1, Math.round(bitmap.height * width / bitmap.width)));
          const context = canvas.getContext('2d');
          context.imageSmoothingQuality = 'high';
          context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          const variant = mime === 'image/webp' && width === bitmap.width && data.length <= maxBytes
            ? new Blob([data], { type: mime }) : await canvas.convertToBlob({ type: 'image/webp', quality: 0.92 });
          if (variant.type !== 'image/webp' || variant.size > maxBytes) return [];
          output.push({ width, bytes: Array.from(new Uint8Array(await variant.arrayBuffer())) });
        }
        return output;
      } finally {
        bitmap.close();
      }
    } catch {
      return [];
    } finally {
      decoder.close();
    }
  }, { mime: type, base64: bytes.toString('base64'), widths: MENU_IMAGE_WIDTHS, maxBytes: MENU_IMAGE_MAX_BYTES });
}

async function main() {
  const { values } = parseArgs({ options: {
    fixture: { type: 'string' }, business: { type: 'string' }, apply: { type: 'boolean' },
    encode: { type: 'boolean' },
  } });
  if (values.fixture) {
    assert.ok(!values.business && !values.apply);
    const payload = JSON.parse(await readFile(values.fixture, 'utf8'));
    if (!values.encode) {
      console.log(JSON.stringify((await prepareSnapshot(payload)).metrics));
      return;
    }
    const { chromium } = require('../../frontend/node_modules/@playwright/test');
    const browser = await chromium.launch();
    try {
      const encode = await createEncoder(browser);
      let derivativeBytes = 0;
      const { metrics } = await prepareSnapshot(payload, async (type, bytes) => {
        const variants = await encode(type, bytes);
        derivativeBytes += variants.reduce((total, variant) => total + variant.bytes.length, 0);
        return variants.at(-1)?.width;
      });
      console.log(JSON.stringify({ ...metrics, derivativeBytes }));
    } finally {
      await browser.close();
    }
    return;
  }

  const { DEPLOYMENT_ENV, EXPECTED_SUPABASE_PROJECT_REF: staging, PRODUCTION_SUPABASE_PROJECT_REF: production,
    STAGING_SUPABASE_SERVICE_ROLE_KEY: secret, PURGE_STORAGE_BUCKET: bucket } = process.env;
  const businessId = values.business;
  if (DEPLOYMENT_ENV !== 'staging' || !/^[a-z0-9]{20}$/.test(staging || '') || !/^[a-z0-9]{20}$/.test(production || '') ||
      staging === production || !secret || !/^[\w-]{2,100}$/.test(bucket || '') ||
      !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(businessId || '') || values.encode) {
    throw new Error('Specify an isolated staging project and one fixture business');
  }
  const client = createClient(`https://${staging}.supabase.co`, secret, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: snapshot, error } = await client.from('published_menus')
    .select('published_at,payload').eq('business_id', businessId).single();
  if (error || !snapshot) throw new Error('Published snapshot unavailable');
  if (!values.apply) {
    console.log(JSON.stringify((await prepareSnapshot(snapshot.payload)).metrics));
    return;
  }

  const { error: manifestError } = await client.from('published_menu_image_manifests').select('published_at').limit(0);
  const { data: bucketInfo, error: bucketError } = await client.storage.getBucket(bucket);
  if (manifestError || bucketError || !bucketInfo || bucketInfo.public) throw new Error('Private delivery prerequisites unavailable');
  const storage = client.storage.from(bucket);
  const { chromium } = require('../../frontend/node_modules/@playwright/test');
  const browser = await chromium.launch();
  try {
    const encode = await createEncoder(browser);
    const { compactPayload, assets, metrics } = await prepareSnapshot(snapshot.payload, async (type, bytes, digest) => {
      const variants = await encode(type, bytes);
      for (const variant of variants) {
        const path = `${businessId}/menu-images-v1/${digest}/${variant.width}.webp`;
        const encoded = Buffer.from(variant.bytes);
        await storage.upload(path, encoded, { contentType: 'image/webp', cacheControl: '0', upsert: false });
        const { data, error: readError } = await storage.download(path);
        if (readError || !data || data.size !== encoded.length || hash(Buffer.from(await data.arrayBuffer())) !== hash(encoded)) {
          throw new Error('Variant storage verification failed');
        }
      }
      return variants.at(-1)?.width;
    });
    const { data: current, error: versionError } = await client.from('published_menus').select('published_at')
      .eq('business_id', businessId).eq('published_at', snapshot.published_at).maybeSingle();
    if (versionError || !current) throw new Error('Publication changed during preparation');
    const { error: writeError } = await client.from('published_menu_image_manifests').upsert({
      business_id: businessId, published_at: snapshot.published_at, bucket, compact_payload: compactPayload, assets
    });
    if (writeError) throw new Error('Manifest commit failed');
    console.log(JSON.stringify(metrics));
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(error => {
    console.error(error instanceof Error && [
      'Specify an isolated staging project and one fixture business', 'Published snapshot unavailable',
      'Private delivery prerequisites unavailable', 'Variant storage verification failed',
      'Publication changed during preparation', 'Manifest commit failed',
    ].includes(error.message) ? error.message : 'Menu image preparation failed');
    process.exitCode = 1;
  });
}
