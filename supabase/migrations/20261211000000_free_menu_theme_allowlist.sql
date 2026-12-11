BEGIN;
SET LOCAL lock_timeout = '5s';

-- Legacy standalone layout keys remain valid for existing menus.
CREATE OR REPLACE FUNCTION public.menu_template_is_free(p_key text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(p_key,'default') IN ('default','arched-cover','brand-hero','immersive-cover',
  'signature-cover','product-gallery','compact-menu','rounded-showcase','liquid-glass');
$$;
REVOKE ALL ON FUNCTION public.menu_template_is_free(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.menu_template_is_free(text) TO service_role;

CREATE OR REPLACE FUNCTION public.publish_business_menu(p_business_id uuid,p_owner_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_owner uuid; v_payload jsonb; v_revision bigint;
BEGIN
 PERFORM public.lock_business_capacity(p_business_id);
 SELECT owner_user_id INTO v_owner FROM public.businesses WHERE id=p_business_id FOR KEY SHARE;
 IF NOT FOUND OR v_owner IS DISTINCT FROM p_owner_id OR NOT public.business_is_account_active(p_business_id) THEN RETURN false; END IF;
 SELECT menu_draft_revision INTO v_revision FROM public.business_account_state WHERE business_id=p_business_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.menu_items WHERE business_id=p_business_id) THEN
  RAISE EXCEPTION 'Menu needs a product before publication';
 END IF;
 IF NOT public.business_menu_fits_plan(p_business_id,false) THEN
  RAISE EXCEPTION 'MENU_PUBLICATION_PLAN_LIMIT';
 END IF;
 v_payload:=public.menu_draft_snapshot(p_business_id);
 IF NOT public.menu_template_is_free(v_payload#>>'{design,template_key}')
  AND public.business_feature_entitlement(p_business_id,'THEMATIC_TEMPLATES') IS DISTINCT FROM 'true'::jsonb THEN
  RAISE EXCEPTION 'THEMATIC_TEMPLATE_REQUIRES_PLAN';
 END IF;
 INSERT INTO public.published_menus(business_id,slug,payload)
 VALUES(p_business_id,v_payload#>>'{business,slug}',v_payload)
 ON CONFLICT(business_id) DO UPDATE SET slug=EXCLUDED.slug,payload=EXCLUDED.payload,published_at=now();
 UPDATE public.business_account_state SET is_published=true,menu_published_revision=v_revision,updated_at=now()
 WHERE business_id=p_business_id;
 INSERT INTO public.platform_events(business_id,user_id,event_name)
  VALUES(p_business_id,p_owner_id,'MENU_PUBLISHED') ON CONFLICT DO NOTHING;
 RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.publish_business_menu(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.publish_business_menu(uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
