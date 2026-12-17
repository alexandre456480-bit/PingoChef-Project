BEGIN;

CREATE TABLE public.conversion_events (
  session_id uuid NOT NULL,
  visitor_id uuid NOT NULL,
  event_name text NOT NULL CHECK (event_name IN (
    'page_view','unique_visitor','cta_click','scroll_depth','form_view','form_start',
    'form_complete','whatsapp_click','engagement_time'
  )),
  detail text NOT NULL DEFAULT '',
  sequence integer NOT NULL CHECK (sequence BETWEEN 1 AND 100000),
  value integer NOT NULL DEFAULT 0 CHECK (value BETWEEN 0 AND 3600),
  source text NOT NULL CHECK (length(source) BETWEEN 1 AND 64),
  device text NOT NULL CHECK (device IN ('mobile','tablet','desktop')),
  tags jsonb NOT NULL CHECK (jsonb_typeof(tags) = 'object' AND octet_length(tags::text) <= 450),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id,event_name,detail),
  CHECK (CASE event_name
    WHEN 'cta_click' THEN detail IN ('hero','personalizacao','mobile','final')
    WHEN 'scroll_depth' THEN detail IN ('25','50','75','100')
    ELSE detail = '' END)
);
CREATE INDEX conversion_events_created_at_idx ON public.conversion_events(created_at);
ALTER TABLE public.conversion_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversion_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.conversion_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.conversion_events TO service_role;

CREATE FUNCTION public.record_conversion_events(
  p_session uuid, p_visitor uuid, p_source text, p_device text, p_tags jsonb, p_events jsonb
) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  INSERT INTO public.conversion_events(session_id,visitor_id,source,device,tags,event_name,detail,sequence,value)
  SELECT p_session,p_visitor,p_source,p_device,p_tags,e.name,e.detail,e.seq,e.value
  FROM jsonb_to_recordset(p_events) AS e(name text,detail text,seq integer,value integer)
  ON CONFLICT (session_id,event_name,detail) DO UPDATE SET value = EXCLUDED.value
  WHERE EXCLUDED.event_name = 'engagement_time' AND EXCLUDED.value > conversion_events.value
    AND EXCLUDED.visitor_id = conversion_events.visitor_id;
$$;

CREATE FUNCTION public.conversion_report(
  p_from timestamptz, p_to timestamptz, p_source text, p_campaign text, p_device text
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
WITH page_views AS MATERIALIZED (
  SELECT *, CASE WHEN created_at >= p_from THEN 'current' ELSE 'previous' END AS period
  FROM public.conversion_events
  WHERE event_name = 'page_view' AND created_at >= p_from - (p_to-p_from) AND created_at < p_to
    AND p_to > p_from AND p_to - p_from <= interval '91 days'
    AND created_at >= now() - interval '185 days'
), chosen AS (
  SELECT * FROM page_views WHERE (p_source IS NULL OR source = p_source)
    AND (p_campaign IS NULL OR coalesce(tags->>'utm_campaign','') = p_campaign)
    AND (p_device IS NULL OR device = p_device)
), activity AS MATERIALIZED (
  SELECT v.*, e.event_name AS action, e.detail AS action_detail, e.sequence AS step_seq,
    e.value AS action_value, e.created_at AS action_at
  FROM chosen v JOIN public.conversion_events e ON e.session_id = v.session_id AND e.visitor_id = v.visitor_id
  WHERE e.created_at < CASE WHEN v.period = 'current' THEN p_to ELSE p_from END
    AND e.created_at >= CASE WHEN v.period = 'current' THEN p_from ELSE p_from - (p_to-p_from) END
), sessions AS (
  SELECT session_id, period, visitor_id, source, device, tags->>'utm_campaign' AS campaign,
    created_at, min(sequence) AS page_seq,
    min(step_seq) FILTER (WHERE action = 'form_view') AS viewed,
    min(step_seq) FILTER (WHERE action = 'form_start') AS started,
    min(step_seq) FILTER (WHERE action = 'form_complete') AS completed,
    min(step_seq) FILTER (WHERE action = 'whatsapp_click') AS clicked,
    min(action_at) FILTER (WHERE action = 'whatsapp_click') AS clicked_at,
    max(action_value) FILTER (WHERE action = 'engagement_time') AS seconds,
    count(*) FILTER (WHERE action = 'cta_click') AS ctas
  FROM activity GROUP BY session_id, period, visitor_id, source, device, campaign, created_at
), ordered AS (
  SELECT *, viewed > page_seq AS funnel_viewed,
    started > viewed AND viewed > page_seq AS funnel_started,
    completed > started AND started > viewed AND viewed > page_seq AS funnel_completed,
    clicked > completed AND completed > started AND started > viewed AND viewed > page_seq AS funnel_clicked
  FROM sessions
), summaries AS (
  SELECT windows.period, jsonb_build_object(
    'views',count(o.session_id), 'visitors',count(DISTINCT o.visitor_id),
    'ctas',coalesce(sum(o.ctas),0), 'started',count(o.started), 'completed',count(o.completed),
    'clicked',count(o.clicked), 'avgSeconds',coalesce(round(avg(coalesce(o.seconds,0)))::integer,0),
    'conversionRate',coalesce(round(100.0 * count(o.clicked) / nullif(count(o.session_id),0),1),0),
    'abandonRate',coalesce(round(100.0 * (count(o.started) - count(*) FILTER (WHERE o.funnel_completed)) / nullif(count(o.started),0),1),0),
    'funnel',jsonb_build_array(count(o.session_id), count(*) FILTER (WHERE o.funnel_viewed),
      count(*) FILTER (WHERE o.funnel_started), count(*) FILTER (WHERE o.funnel_completed), count(*) FILTER (WHERE o.funnel_clicked))
  ) AS metrics
  FROM (VALUES ('current'),('previous')) AS windows(period) LEFT JOIN ordered o USING (period)
  GROUP BY windows.period
), dimensions AS (
  SELECT section,label,count(*) AS visits,count(clicked) AS clicks
  FROM ordered CROSS JOIN LATERAL (VALUES ('source',source),('campaign',coalesce(campaign,'')),('device',device)) AS d(section,label)
  WHERE period = 'current' GROUP BY section,label
  UNION ALL
  SELECT action,action_detail,count(*),0 FROM activity
   WHERE period = 'current' AND action IN ('cta_click','scroll_depth') GROUP BY action,action_detail
  UNION ALL
  SELECT 'schedule', (extract(isodow FROM clicked_at AT TIME ZONE 'America/Sao_Paulo')::integer::text ||
    ':' || to_char(clicked_at AT TIME ZONE 'America/Sao_Paulo','HH24')), 0, count(*)
   FROM ordered WHERE period = 'current' AND clicked_at IS NOT NULL GROUP BY 2
), ranked AS (
  SELECT *, row_number() OVER (PARTITION BY section ORDER BY clicks DESC,visits DESC,label) AS position FROM dimensions
), daily AS (
  SELECT date_trunc('day', created_at AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo' AS bucket,
    count(DISTINCT visitor_id) AS visitors,count(clicked) AS clicks
  FROM ordered WHERE period = 'current' GROUP BY 1
)
SELECT jsonb_build_object(
  'current',(SELECT metrics FROM summaries WHERE period = 'current'),
  'previous',(SELECT metrics FROM summaries WHERE period = 'previous'),
  'series',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY bucket) FROM daily d),'[]'::jsonb),
  'breakdowns',coalesce((SELECT jsonb_agg(to_jsonb(r) - 'position' ORDER BY section,position) FROM ranked r WHERE position <= 100),'[]'::jsonb),
  'sources',coalesce((SELECT jsonb_agg(source ORDER BY source) FROM
    (SELECT DISTINCT source FROM page_views WHERE period = 'current' ORDER BY source LIMIT 100) s),'[]'::jsonb),
  'campaigns',coalesce((SELECT jsonb_agg(campaign ORDER BY campaign) FROM
    (SELECT DISTINCT tags->>'utm_campaign' AS campaign FROM page_views WHERE period = 'current'
      AND tags ? 'utm_campaign' ORDER BY campaign LIMIT 100) c),'[]'::jsonb)
);
$$;

REVOKE ALL ON FUNCTION public.record_conversion_events(uuid,uuid,text,text,jsonb,jsonb),
  public.conversion_report(timestamptz,timestamptz,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_conversion_events(uuid,uuid,text,text,jsonb,jsonb),
  public.conversion_report(timestamptz,timestamptz,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.maintain_shared_security_state() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer; m integer; t integer; c integer;
BEGIN
  DELETE FROM public.shared_request_quotas WHERE window_start < now() - interval '2 days'; GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM public.analytics_qr_entry_windows WHERE last_entry_at < now() - interval '2 days'; GET DIAGNOSTICS m = ROW_COUNT;
  DELETE FROM public.menu_transfers WHERE expires_at < now(); GET DIAGNOSTICS t = ROW_COUNT;
  DELETE FROM public.conversion_events WHERE created_at < now() - interval '185 days'; GET DIAGNOSTICS c = ROW_COUNT;
  RETURN n + m + t + c;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
