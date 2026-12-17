import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function verifyConversions(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const role of ['anon', 'authenticated']) {
      const { rows: [row] } = await client.query(`SELECT
        has_table_privilege($1,'public.conversion_events','SELECT') AS can_read,
        has_function_privilege($1,'public.conversion_report(timestamptz,timestamptz,text,text,text)','EXECUTE') AS can_report,
        has_function_privilege($1,'public.record_conversion_events(uuid,uuid,text,text,jsonb,jsonb)','EXECUTE') AS can_insert`, [role]);
      assert.deepEqual(row, { can_read: false, can_report: false, can_insert: false });
    }
    await client.query('SET LOCAL ROLE service_role');
    const visitor = randomUUID();
    const track = async (session, source, names) => {
      const events = names.map((name, i) => ({name, detail: '', seq: i+1, value: name === 'engagement_time' ? 20 : 0}));
      for (let i = 0; i < 2; i++) await client.query("SELECT public.record_conversion_events($1,$2,$3,'mobile',$4::jsonb,$5::jsonb)",
        [session, visitor, source, JSON.stringify({utm_campaign: 'winter'}), JSON.stringify(events)]);
    };
    await track(randomUUID(), 'instagram', ['page_view','form_view','form_start','form_complete','whatsapp_click','engagement_time']);
    await track(randomUUID(), 'instagram', ['page_view','form_start','form_view']);
    await track(randomUUID(), 'direct', ['page_view','form_view']);
    const { rows: [{ report }] } = await client.query(`SELECT public.conversion_report(
      now()-interval '1 day',now()+interval '1 minute','instagram','winter','mobile') AS report`);
    assert.equal(report.current.views, 2);
    assert.equal(report.current.visitors, 1);
    assert.equal(report.current.clicked, 1);
    assert.equal(report.current.avgSeconds, 10);
    assert.equal(report.current.conversionRate, 50);
    assert.deepEqual(report.current.funnel, [2,2,1,1,1]);
    assert.equal(report.previous.views, 0);
    assert.equal(report.series.reduce((sum, point) => sum + point.clicks, 0), 1);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}
