import { verifyOwnerRegistrationNoEmail } from './verify-owner-registration-no-email.mjs';
import { verifyVideoContractRepair } from './verify-video-contract-repair.mjs';
import { verifyPublicMenuReads, verifyPublishedMenuBackfill } from './verify-public-menu-reads.mjs';
import { verifyBusinessSocialLinks } from './verify-business-social-links.mjs';
import { verifyBusinessOrders } from './verify-business-orders.mjs';
import { verifyMenuTransfer } from './verify-menu-transfer.mjs';
import { verifyPlanPermissions } from './verify-plan-permissions.mjs';
import { verifyProductRecommendations } from './verify-product-recommendations.mjs';
// Real local PostgreSQL, no .env or remote database URL. Complete migration chain.
import { spawn, execFile } from 'node:child_process';
import assert from 'node:assert/strict';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm, mkdir } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import pg from 'pg';
import { verifyOwnerDatabase } from './verify-owner-database.mjs';
import { verifyOwnerTutorial } from './verify-owner-tutorial.mjs';
import { verifyTemplateMigration, verifyAdditionalTemplate } from './verify-template-migration.mjs';
import { verifyMenuAnalytics } from './verify-menu-analytics.mjs';
import { verifyQrSecurity } from './verify-qr-security.mjs';
import { benchmarkAnalyticsIndex } from './benchmark-analytics-index.mjs';
import { verifyPerformanceDatabase } from './verify-performance-database.mjs';
import { checkedMigrations,migrationSql } from './check-migrations.mjs';
import { verifyImageStorage } from './verify-image-storage.mjs';
import { verifyIndexRecovery } from './verify-index-recovery.mjs';
import { verifyVideoSecurity } from './verify-video-security.mjs';
import { verifyPrivateBeta } from './verify-private-beta.mjs';
import { verifyOwnerSetup } from './verify-owner-setup.mjs';
import { verifyConversions } from './verify-conversions.mjs';

const root = resolve(import.meta.dirname, '../..');
const toolsRoot = resolve(root, '.tools');
await mkdir(toolsRoot, { recursive: true });
const directory = await mkdtemp(join(toolsRoot, 'owner-db-'));
if (!directory.startsWith(toolsRoot + sep)) throw new Error('Invalid local test directory');
const dataDirectory = join(directory, 'data');
const platform = process.platform === 'win32' ? 'windows' : process.platform;
const binaries = await import(`@embedded-postgres/${platform}-${process.arch}`);
const run = promisify(execFile);
const password = randomBytes(32).toString('hex');
const passwordFile = join(directory, 'password');
await writeFile(passwordFile, password, { mode: 0o600 });
const port = await new Promise((accept, reject) => {
  const server = createServer(); server.once('error', reject);
  server.listen(0, '127.0.0.1', () => { const value = server.address().port; server.close(() => accept(value)); });
});
const config = { host: '127.0.0.1', port, user: 'postgres', password, database: 'postgres', connectionTimeoutMillis: 5000 };
let started = false, pool;
try {
  await run(binaries.initdb, ['-D', dataDirectory, '-U', 'postgres', `--pwfile=${passwordFile}`,
    '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C', '--no-sync'], { windowsHide: true, timeout: 30000 });
  const processHandle = spawn(binaries.postgres, ['-D', dataDirectory, '-h', '127.0.0.1', '-p', String(port)], { windowsHide: true });
  await new Promise((accept, reject) => {
    const timer = setTimeout(() => reject(new Error('Local PostgreSQL startup timeout')), 30000);
    processHandle.on('error', reject);
    processHandle.on('exit', code => { if (!started) reject(new Error(`Local PostgreSQL exited ${code}`)); });
    processHandle.stderr.on('data', value => {
      if (value.toString().includes('ready to accept connections')) { started = true; clearTimeout(timer); accept(); }
    });
  });
  pool = new pg.Pool({ ...config, max: 12 });
  await pool.query(`
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA extensions;
    -- Minimal Supabase Storage catalog contract; object HTTP API is not emulated.
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean DEFAULT false,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text REFERENCES storage.buckets(id),name text,UNIQUE(bucket_id,name));
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;
    GRANT ALL ON storage.objects TO anon,authenticated,service_role;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text UNIQUE, email_confirmed_at timestamptz, created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now(), instance_id uuid, aud text, role text, encrypted_password text,
      raw_app_meta_data jsonb DEFAULT '{}', raw_user_meta_data jsonb DEFAULT '{}', confirmation_token text, recovery_token text,
      email_change text, email_change_token_new text, last_sign_in_at timestamptz);
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),auth.jwt()->>'sub'),'')::uuid $$;
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO anon,authenticated,service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon,authenticated,service_role;
  `);
  for (const {file} of await checkedMigrations()) {
    // The optional synthetic benchmark needs the pre-index schema.
    if (file === '20261014010000_analytics_product_trend_index.sql') await benchmarkAnalyticsIndex(pool);
    try {
      const sql = await migrationSql(file);
      if (file === '20261024000000_reset_menu_templates.sql') await verifyTemplateMigration(pool, sql);
      else if (file === '20261025000000_add_centered_cover_template.sql') await verifyAdditionalTemplate(pool, sql, 'centered-cover');
      else if (file === '20261025010000_add_arched_cover_template.sql') await verifyAdditionalTemplate(pool, sql, 'arched-cover');
      else if (file === '20261026000000_add_brand_hero_template.sql') await verifyAdditionalTemplate(pool, sql, 'brand-hero');
      else if (file === '20261026010000_add_signature_cover_template.sql') await verifyAdditionalTemplate(pool, sql, 'signature-cover');
      else if (file === '20261028000000_add_pixel_menu_template.sql') await verifyAdditionalTemplate(pool, sql, 'pixel');
      else if (file === '20261029010000_add_retro_diner_template.sql') await verifyAdditionalTemplate(pool, sql, 'retro-diner');
      else if (file === '20261029020000_add_circuit_tech_template.sql') await verifyAdditionalTemplate(pool, sql, 'circuit-tech');
      else if (file === '20261029030000_add_soft_wave_template.sql') await verifyAdditionalTemplate(pool, sql, 'soft-wave');
      else if (file === '20261029040000_add_immersive_cover_template.sql') await verifyAdditionalTemplate(pool, sql, 'immersive-cover');
      else if (file === '20261029050000_add_nordic_tavern_template.sql') await verifyAdditionalTemplate(pool, sql, 'nordic-tavern');
      else if (file === '20261029060000_add_japanese_izakaya_template.sql') await verifyAdditionalTemplate(pool, sql, 'japanese-izakaya');
      else if (file === '20261030000000_add_neon_arcade_template.sql') await verifyAdditionalTemplate(pool, sql, 'neon-arcade');
      else if (file === '20261030010000_add_tropical_bamboo_template.sql') await verifyAdditionalTemplate(pool, sql, 'tropical-bamboo');
      else if (file === '20261030020000_add_mexican_fiesta_template.sql') await verifyAdditionalTemplate(pool, sql, 'mexican-fiesta');
      else if (file === '20261031000000_add_simple_menu_templates.sql') {
        for (const key of ['editorial-menu', 'product-gallery', 'compact-menu']) await verifyAdditionalTemplate(pool, sql, key);
      }
      else if (file === '20261031010000_add_sweet_boutique_template.sql') await verifyAdditionalTemplate(pool, sql, 'sweet-boutique');
      else if (file === '20261103000000_add_royal_palace_template.sql') await verifyAdditionalTemplate(pool, sql, 'royal-palace');
      else if (file === '20261103010000_add_liquid_glass_template.sql') await verifyAdditionalTemplate(pool, sql, 'liquid-glass');
      else if (file === '20261103020000_add_rounded_showcase_template.sql') await verifyAdditionalTemplate(pool, sql, 'rounded-showcase');
      else if (file === '20261103030000_add_soft_showcase_template.sql') await verifyAdditionalTemplate(pool, sql, 'soft-showcase');
      else if (file === '20261103040000_add_double_showcase_template.sql') await verifyAdditionalTemplate(pool, sql, 'double-showcase');
      else if (file === '20261107010000_owner_registration_without_email_delivery.sql') await verifyOwnerRegistrationNoEmail(pool, sql);
      else if (file === '20261108000000_restore_video_security_contract.sql') await verifyVideoContractRepair(pool, sql);
      else if (file === '20261201010000_published_menu_snapshots.sql') await verifyPublishedMenuBackfill(pool, sql);
      else await pool.query(sql);
    }
    catch (error) { throw new Error(`Migration ${file}: ${error.message}`, { cause: error }); }
  }
  console.log(`OK full migration chain (PostgreSQL 16; source: ${process.env.MIGRATIONS_FROM_GIT_INDEX==='true'?'Git index':'working tree'})`);
  assert.equal((await pool.query('SELECT private_beta FROM registration_settings')).rows[0].private_beta,true);
  await pool.query('UPDATE registration_settings SET private_beta=false');
  const suggestionsAccess = await pool.query(`
    SELECT role, has_table_privilege(role, 'public.app_suggestions', 'SELECT') AS can_read,
      has_column_privilege(role, 'public.app_suggestions', 'message', 'INSERT') AS can_submit,
      has_column_privilege(role, 'public.app_suggestions', 'created_on', 'INSERT') AS can_set_date
    FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS role
  `);
  for (const row of suggestionsAccess.rows) {
    assert.equal(row.can_read, row.role === 'service_role');
    assert.equal(row.can_submit, row.role === 'service_role');
    assert.equal(row.can_set_date, false);
  }
  await pool.query(`BEGIN; SET LOCAL ROLE service_role;
    INSERT INTO public.app_suggestions (message) VALUES ('Melhorar o editor');
    SELECT id, message, created_on FROM public.app_suggestions; ROLLBACK;`);
  console.log('OK anonymous suggestion schema and restricted read/write grants');
  for (const file of ['20261014000000_performance_read_paths.sql', '20261014010000_analytics_product_trend_index.sql']) {
    await pool.query(await migrationSql(file));
  }
  const index = await pool.query("SELECT indisvalid,indisready FROM pg_index WHERE indexrelid='public.analytics_product_trend_idx'::regclass");
  if (!index.rows[0]?.indisvalid || !index.rows[0]?.indisready) throw new Error('Invalid performance index');
  // Reproduce the observed partial deployment, then rerun the repair twice.
  await pool.query(`ALTER TABLE public.registration_intents DROP COLUMN plan_selection_intent_id,
    DROP COLUMN terms_version, DROP COLUMN terms_accepted_at`);
  const registrationRepair = await migrationSql('20261012000000_repair_free_registration.sql');
  await pool.query(registrationRepair);
  await pool.query(registrationRepair);
  console.log('OK partial registration schema repair and repeated application');
  await verifyBusinessSocialLinks(pool);
  await verifyBusinessOrders(pool);
  await verifyMenuTransfer(pool);
  await verifyProductRecommendations(pool);
  await verifyPlanPermissions(pool);
  // Historical owner fixtures replay migrations that replace current registration functions.
  const betaRegistrationDefinitions = await pool.query(`
    SELECT pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('start_owner_registration','bind_owner_registration',
      'provision_owner_account','resume_owner_registration','abandon_owner_registration','maintain_owner_auth_state_foundation')
  `);
  await verifyOwnerDatabase(pool);
  for (const { definition } of betaRegistrationDefinitions.rows) await pool.query(definition);
  await verifyOwnerTutorial(pool);
  await verifyMenuAnalytics(pool);
  await verifyQrSecurity(pool);
  await verifyPerformanceDatabase(pool);
  await verifyImageStorage(pool);
  await verifyIndexRecovery(pool);
  await verifyVideoSecurity(pool, config);
  await verifyPublicMenuReads(pool);
  await verifyConversions(pool);
  await verifyPrivateBeta(pool);
  await verifyOwnerSetup(pool);
} finally {
  if (pool) await pool.end();
  if (started) await run(binaries.pg_ctl, ['-D', dataDirectory, '-m', 'fast', '-w', 'stop'], { windowsHide: true, timeout: 30000 });
  // Only the verified, freshly created test directory under this workspace's .tools.
  if (directory.startsWith(toolsRoot + sep)) await rm(directory, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
}
