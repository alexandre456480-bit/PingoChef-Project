import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function verifyOwnerSetup(pool) {
  const user = randomUUID();
  const email = 'setup-' + user + '@local.test';
  const business = randomUUID();
  const one = async (sql, values = []) => (await pool.query(sql, values)).rows[0]?.value;
  const advance = (step, name = null, price = null, owner = user) => one(
    'SELECT public.advance_owner_setup($1,$2,$3::smallint,$4,$5) AS value',
    [owner, business, step, name, price],
  );

  await pool.query('INSERT INTO auth.users (id,email) VALUES ($1,$2)', [user,email]);
  await pool.query('INSERT INTO profiles (id,full_name) VALUES ($1,$2)', [user,'Teste de primeiros passos']);
  await pool.query("INSERT INTO businesses (id,owner_user_id,name,slug,status) VALUES ($1,$2,$3,$4,'ACTIVE')",
    [business,user,'Empresa de teste','setup-' + user]);
  assert.equal(await one('SELECT owner_setup_step AS value FROM profiles WHERE id=$1',[user]),0);
  assert.equal(await one("SELECT has_function_privilege('authenticated','public.advance_owner_setup(uuid,uuid,smallint,text,numeric,boolean)','EXECUTE') AS value"),false);
  await assert.rejects(advance(0,null,null,randomUUID()), /SETUP_UNAUTHORIZED/);
  await assert.rejects(advance(2), /INVALID_SETUP_STEP/);
  for (const step of [0,1,2,3]) assert.equal(await advance(step),step + 1);
  await assert.rejects(advance(4,'Produto',0), /INVALID_SETUP_PRODUCT/);
  assert.equal(await one('SELECT count(*)::int AS value FROM categories WHERE business_id=$1',[business]),0);

  const skipProduct = () => one(
    'SELECT public.advance_owner_setup($1,$2,4::smallint,p_skip => true) AS value', [user,business],
  );
  assert.equal(await skipProduct(),5);
  assert.equal(await skipProduct(),5);
  assert.equal(await one('SELECT count(*)::int AS value FROM menu_items WHERE business_id=$1',[business]),0);
  assert.equal(await one('SELECT count(*)::int AS value FROM categories WHERE business_id=$1',[business]),0);
  // Restore the fixture to the product card to exercise the regular save path too.
  await pool.query('UPDATE profiles SET owner_setup_step=4 WHERE id=$1',[user]);

  assert.deepEqual(await Promise.all([advance(4,'Primeiro prato',19.9),advance(4,'Primeiro prato',19.9)]),[5,5]);
  assert.equal(await one('SELECT count(*)::int AS value FROM categories WHERE business_id=$1',[business]),1);
  assert.equal(await one('SELECT count(*)::int AS value FROM menu_items WHERE business_id=$1 AND price=19.9',[business]),1);
  assert.equal(await advance(5),6);
  assert.equal(await advance(1),6);
  assert.equal(await one('SELECT is_published AS value FROM business_account_state WHERE business_id=$1',[business]),false);
  console.log('OK first setup: new profiles, tenant isolation, ordered steps and atomic first product retries');
}
