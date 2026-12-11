import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

export async function verifyPrivateBeta(pool) {
  const one = async (sql, params = []) => (await pool.query(sql, params)).rows[0]?.v;
  const hash = () => randomBytes(32).toString('hex');
  const admin = randomUUID();
  const toggle = enabled => one('SELECT admin_set_private_beta($1,$2) v', [admin,enabled]);
  const start = (email, slug, code = null) => one(
    "SELECT start_owner_registration($1,'Pessoa Teste','Empresa Teste',$2,NULL,'FREE',$3) v", [email,slug,code]);
  const create = async (email, intent, id = randomUUID()) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',[id,email]);
      await client.query('UPDATE auth.users SET raw_app_meta_data=$2,email_confirmed_at=now() WHERE id=$1',
        [id,JSON.stringify(intent ? {pc_registration_intent:intent} : {})]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  };
  const issue = (code, email = null, plan = 'FREE', days = null) => one(
    "SELECT create_beta_invitation($1,$2,$3,now()+interval '30 days','A••••1','Destinatário',NULL,$4,$5) v",
    [admin,email,code,plan,days]);
  const valid = code => one('SELECT validate_beta_invitation($1) v',[code]);

  await create('beta-operator@test.invalid',null,admin);
  await pool.query('INSERT INTO admin_identities(user_id) VALUES($1)',[admin]);
  assert.equal(await toggle(true),true);
  await assert.rejects(create('beta-direct@test.invalid'), /PRIVATE_BETA_INVITATION_REQUIRED/);
  await assert.rejects(start('beta-a@test.invalid','beta-a'), /INVALID_INVITATION/);
  await assert.rejects(start('beta-a@test.invalid','beta-a',hash()), /INVALID_INVITATION/);
  const unknownHash = hash();
  const existingEmail = 'beta-operator@test.invalid';
  const newEmail = 'beta-unregistered@test.invalid';
  const invalidInvite = { code: 'P0001', message: 'INVALID_INVITATION' };
  for (const email of [existingEmail, newEmail]) {
    await assert.rejects(start(email,'beta-generic-rejection',unknownHash), invalidInvite);
  }
  const selection = await one("INSERT INTO owner_plan_intents(plan_code) VALUES('FREE') RETURNING id v");
  for (const email of [existingEmail, newEmail]) {
    await assert.rejects(one(
      "SELECT start_selected_owner_registration($1,$2,'Pessoa Teste','Empresa Teste','beta-generic-rejection',NULL,$3) v",
      [selection,email,unknownHash]), invalidInvite);
  }
  assert.equal(await one('SELECT consumed_at v FROM owner_plan_intents WHERE id=$1',[selection]),null);
  assert.equal(await one("SELECT has_table_privilege('authenticated','public.admin_invitation_list','SELECT') v"),false);
  assert.equal(await one("SELECT has_table_privilege('anon','public.effective_subscription_plans','SELECT') v"),false);
  assert.equal(await one("SELECT has_function_privilege('authenticated','public.create_beta_invitation(uuid,text,text,timestamptz,text,text,text,text,integer)','EXECUTE') v"),false);
  await assert.rejects(issue(hash(),null,'PRO',null), /INVALID_INVITATION_PLAN/);
  await assert.rejects(issue(hash(),null,'MEDIUM',366), /INVALID_INVITATION_PLAN/);
  await assert.rejects(issue(hash(),null,'FREE',30), /INVALID_INVITATION_PLAN/);
  assert.equal(await one("SELECT has_function_privilege('authenticated','public.admin_set_private_beta(uuid,boolean)','EXECUTE') v"),false);
  const boundHash = hash(), boundInvite = await issue(boundHash,'beta-a@test.invalid','MEDIUM',7);
  assert.equal(await issue(boundHash),null);
  assert.equal(await valid(boundHash),true);
  assert.equal(await valid(boundHash),true);
  await assert.rejects(start('wrong@test.invalid','beta-wrong',boundHash), /INVALID_INVITATION/);
  await assert.rejects(start(existingEmail,'beta-wrong',boundHash), invalidInvite);
  const intent = await start('beta-a@test.invalid','beta-a',boundHash);
  assert.equal(await valid(boundHash),false);
  await assert.rejects(create('wrong@test.invalid',intent), /INVALID_REGISTRATION_INTENT/);
  const owner = randomUUID();
  await create('beta-a@test.invalid',intent,owner);
  assert.equal(await one('SELECT consumed_by v FROM customer_invitations WHERE id=$1',[boundInvite]),owner);
  assert.equal(await one('SELECT status v FROM registration_intents WHERE id=$1',[intent]),'COMPLETED');
  const business = await one('SELECT id v FROM businesses WHERE owner_user_id=$1',[owner]);
  assert.ok(business);
  const snapshot = () => one('SELECT business_entitlement_snapshot($1) v',[business]);
  const active = await snapshot();
  assert.equal(active.plan.code,'MEDIUM');
  assert.equal(active.entitlements.MAX_PRODUCTS,85);
  assert.equal(await one("SELECT business_feature_entitlement($1,'MAX_PRODUCTS') v",[business]),85);
  const consumedAt = await one('SELECT consumed_at v FROM customer_invitations WHERE id=$1',[boundInvite]);
  assert.ok(Math.abs(Date.parse(active.subscription.invitationPlanEndsAt) - consumedAt.getTime() - 7 * 86400000) < 1000);
  const clients = await one("SELECT admin_business_list(NULL,NULL,NULL,'MEDIUM',NULL,NULL,NULL,1,25) v");
  assert.ok(clients.rows.some(row => row.id === business));
  await pool.query("UPDATE subscriptions SET invitation_plan_ends_at=now()-interval '1 second' WHERE business_id=$1",[business]);
  const ended = await snapshot();
  assert.equal(ended.plan.code,'FREE');
  assert.equal(ended.subscription.invitationPlanEndsAt,null);
  assert.equal(await one("SELECT business_feature_entitlement($1,'MAX_PRODUCTS') v",[business]),10);
  assert.equal(await one('SELECT business_is_commercially_eligible($1) v',[business]),true);
  const expiredClients = await one("SELECT admin_business_list(NULL,NULL,NULL,'MEDIUM',NULL,NULL,NULL,1,25) v");
  assert.ok(!expiredClients.rows.some(row => row.id === business));
  await assert.rejects(start('beta-a@test.invalid','beta-a',boundHash), invalidInvite);
  await assert.rejects(start('beta-other@test.invalid','beta-other',boundHash), /INVALID_INVITATION/);

  const unusedHash = hash();
  await issue(unusedHash);
  assert.equal(await start(existingEmail,'beta-already-exists',unusedHash),null);
  assert.equal(await valid(unusedHash),true);

  const rollbackHash = hash(), rollbackInvite = await issue(rollbackHash);
  const rollbackIntent = await start('beta-rollback@test.invalid','beta-a',rollbackHash);
  await assert.rejects(create('beta-rollback@test.invalid',rollbackIntent), error => error.code === '23505');
  assert.equal(await one("SELECT count(*)::int v FROM auth.users WHERE email='beta-rollback@test.invalid'"),0);
  assert.equal(await one('SELECT status v FROM customer_invitations WHERE id=$1',[rollbackInvite]),'RESERVED');
  await pool.query('SELECT abandon_owner_registration($1)',[rollbackIntent]);
  assert.equal(await valid(rollbackHash),true);

  const concurrent = hash();
  await issue(concurrent);
  const race = await Promise.allSettled([start('beta-b@test.invalid','beta-b',concurrent),
    start('beta-c@test.invalid','beta-c',concurrent)]);
  assert.equal(race.filter(result => result.status === 'fulfilled' && result.value).length,1);
  const pending = race.find(result => result.status === 'fulfilled').value;
  await pool.query("UPDATE registration_intents SET expires_at=now()-interval '1 minute' WHERE id=$1",[pending]);
  await pool.query("UPDATE customer_invitations SET reserved_at=now()-interval '16 minutes' WHERE code_hash=$1",[concurrent]);
  assert.equal(await valid(concurrent),true);
  assert.ok(await start('beta-retry@test.invalid','beta-retry',concurrent));

  const revoked = hash(), revokedId = await issue(revoked);
  assert.equal(await one('SELECT revoke_customer_invitation($1,$2) v',[admin,revokedId]),true);
  assert.equal(await valid(revoked),false);
  const expired = hash(), expiredId = await issue(expired);
  await pool.query("UPDATE customer_invitations SET expires_at=now()-interval '1 second' WHERE id=$1",[expiredId]);
  assert.equal(await valid(expired),false);
  for (const email of [existingEmail, newEmail]) {
    await assert.rejects(start(email,'beta-generic-rejection',revoked), invalidInvite);
    await assert.rejects(start(email,'beta-generic-rejection',expired), invalidInvite);
  }
  assert.equal(await toggle(false),false);
  const opened = await start('beta-public@test.invalid','beta-public');
  await create('beta-public@test.invalid',opened);
  assert.equal(await toggle(true),true);
  await assert.rejects(create('beta-reactivated@test.invalid'), /PRIVATE_BETA_INVITATION_REQUIRED/);
  await toggle(false); // Existing regression fixtures exercise the public registration mode.
  console.log('OK private beta: uniform invite rejection, direct Auth guard, allocation, races, expiry, email binding, recovery and administrative toggle');
}
