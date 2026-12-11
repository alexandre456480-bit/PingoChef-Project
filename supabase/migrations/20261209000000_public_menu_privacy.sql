BEGIN;

-- Operational likes remain independent of optional statistics.
CREATE OR REPLACE FUNCTION public.analytics_record_like() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE category uuid;
BEGIN
 IF current_setting('pingochef.like_statistics', true) IS DISTINCT FROM 'on' THEN RETURN NEW; END IF;
 SELECT category_id INTO category FROM public.menu_items WHERE id=NEW.item_id AND business_id=NEW.business_id;
 INSERT INTO public.analytics_events(business_id,id,event_name,menu_item_id,category_id,source,occurred_at,dedupe_key)
 VALUES(NEW.business_id,gen_random_uuid(),'LIKE',NEW.item_id,category,'unattributed',now(),'like:'||NEW.id::text)
 ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;

-- Only the backend can call this after checking the signed establishment preference.
CREATE FUNCTION public.register_anonymous_like_with_statistics(
 p_item_id uuid, p_business_id uuid, p_visitor_hash text, p_ip_hash text, p_ip_limit integer, p_window_seconds integer
) RETURNS TABLE(likes_count integer,created boolean,denial_code text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 PERFORM set_config('pingochef.like_statistics','on',true);
 RETURN QUERY SELECT * FROM public.register_anonymous_like(
  p_item_id,p_business_id,p_visitor_hash,p_ip_hash,p_ip_limit,p_window_seconds
 );
 PERFORM set_config('pingochef.like_statistics','off',true);
END $$;
REVOKE ALL ON FUNCTION public.register_anonymous_like_with_statistics(uuid,uuid,text,text,integer,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_anonymous_like_with_statistics(uuid,uuid,text,text,integer,integer)
 TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
