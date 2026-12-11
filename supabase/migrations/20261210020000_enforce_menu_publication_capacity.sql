BEGIN;
SET LOCAL lock_timeout = '5s';

-- Hidden categories and unavailable products still count toward catalog capacity.
CREATE FUNCTION public.business_menu_fits_plan(p_business_id uuid,p_check_published boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH limits AS (
  SELECT coalesce(max((e.value#>>'{}')::integer) FILTER(WHERE e.feature_key='MAX_CATEGORIES'),0) AS categories,
         coalesce(max((e.value#>>'{}')::integer) FILTER(WHERE e.feature_key='MAX_PRODUCTS'),0) AS products
  FROM public.effective_subscription_plans s
  JOIN public.plans p ON p.id=s.plan_id AND p.active
  JOIN public.plan_entitlements e ON e.plan_id=p.id AND e.feature_key IN ('MAX_CATEGORIES','MAX_PRODUCTS')
  WHERE s.business_id=p_business_id
 )
 SELECT NOT EXISTS(SELECT 1 FROM public.categories WHERE business_id=p_business_id OFFSET l.categories)
    AND NOT EXISTS(SELECT 1 FROM public.menu_items WHERE business_id=p_business_id OFFSET l.products)
    AND (NOT p_check_published OR NOT EXISTS(
     SELECT 1 FROM public.published_menus m WHERE m.business_id=p_business_id
      AND (jsonb_array_length(m.payload->'categories')>l.categories OR jsonb_array_length(m.payload->'items')>l.products)
    ))
 FROM limits l;
$$;
REVOKE ALL ON FUNCTION public.business_menu_fits_plan(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.business_menu_fits_plan(uuid,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.business_is_publicly_eligible(p_business_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.businesses b
  JOIN public.business_account_state s ON s.business_id=b.id
  WHERE b.id=p_business_id AND b.status='ACTIVE'
   AND s.lifecycle_status='ACTIVE' AND s.is_published
   AND public.business_is_commercially_eligible(b.id)
   AND public.business_menu_fits_plan(b.id,true)
 );
$$;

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
 IF public.menu_template_is_thematic(v_payload#>>'{design,template_key}')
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


NOTIFY pgrst,'reload schema';
COMMIT;
