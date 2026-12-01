BEGIN;

LOCK TABLE public.businesses, public.design_settings, public.categories, public.subcategories,
 public.menu_items, public.product_recommendations, public.product_media IN SHARE ROW EXCLUSIVE MODE;

-- Existing API reads this legacy field; a clean migration chain lacked it.
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS cover_image_url text;

CREATE TABLE public.published_menus (
 business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
 slug text NOT NULL UNIQUE,
 payload jsonb NOT NULL,
 published_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.published_menus ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.published_menus FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.published_menus TO service_role;

ALTER TABLE public.business_account_state
 ADD COLUMN menu_draft_revision bigint NOT NULL DEFAULT 0,
 ADD COLUMN menu_published_revision bigint NOT NULL DEFAULT 0;

-- Keep this allowlist aligned with the public API. Credentials, owner IDs,
-- provider playback IDs and internal billing or analytics data stay out.
CREATE FUNCTION public.menu_draft_snapshot(p_business_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH visible_categories AS (
  SELECT id,name,description,icon,icon_key,icon_type,image_url,display_order,display_mode
  FROM public.categories WHERE business_id=p_business_id AND is_active
 ), visible_items AS (
  SELECT i.id,i.category_id,i.subcategory_id,i.name,i.description,i.price,i.promotional_price,i.image_url,
   i.is_highlighted,i.highlight_type,i.likes_count,i.display_order,i.show_price,i.flavors
  FROM public.menu_items i JOIN visible_categories c ON c.id=i.category_id
  WHERE i.business_id=p_business_id AND i.is_available
 )
 SELECT jsonb_build_object(
  'business',(SELECT to_jsonb(b) FROM (
   SELECT id,name,slug,description,logo_url,cover_image_url,welcome_bg_type,welcome_bg_image,
    welcome_bg_color,welcome_bg_accent_color,phone,whatsapp,social_links,order_settings
   FROM public.businesses WHERE id=p_business_id) b),
  'design',(SELECT to_jsonb(d) FROM (
   SELECT template_key,palette,font_heading,font_body,font_pair,category_style,home_blocks,custom_config
   FROM public.design_settings WHERE business_id=p_business_id) d),
  'categories',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.display_order,c.id) FROM visible_categories c),'[]'),
  'subcategories',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.display_order,s.id) FROM (
   SELECT s.id,s.category_id,s.name,s.display_order FROM public.subcategories s
   JOIN visible_categories c ON c.id=s.category_id WHERE s.business_id=p_business_id) s),'[]'),
  'items',coalesce((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.display_order,i.id) FROM visible_items i),'[]'),
  'media',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.position,m.id) FROM (
   SELECT m.id,m.menu_item_id,m.media_type,m.source,m.position,m.duration_seconds,m.aspect_ratio
   FROM public.product_media m JOIN visible_items i ON i.id=m.menu_item_id
   WHERE m.business_id=p_business_id AND m.is_published AND m.status='ready') m),'[]'),
  'recommendations',public.product_recommendation_list(p_business_id)
 );
$$;
REVOKE ALL ON FUNCTION public.menu_draft_snapshot(uuid) FROM PUBLIC,anon,authenticated;

-- Preserve every menu already marked as published, including suspended accounts
-- that may be reactivated later. Subsequent reads never fall back to live drafts.
INSERT INTO public.published_menus(business_id,slug,payload)
 SELECT b.id,b.slug,public.menu_draft_snapshot(b.id)
 FROM public.businesses b JOIN public.business_account_state s ON s.business_id=b.id WHERE s.is_published;

CREATE FUNCTION public.mark_menu_draft_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_business uuid;
BEGIN
 IF TG_TABLE_NAME='businesses' THEN
  IF (to_jsonb(NEW)-'updated_at') IS NOT DISTINCT FROM (to_jsonb(OLD)-'updated_at') THEN RETURN NULL; END IF;
  v_business:=NEW.id;
 ELSIF TG_OP='DELETE' THEN v_business:=OLD.business_id;
 ELSE v_business:=NEW.business_id;
 END IF;
 UPDATE public.business_account_state SET menu_draft_revision=menu_draft_revision+1 WHERE business_id=v_business;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.mark_menu_draft_changed() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER menu_business_draft AFTER UPDATE OF name,slug,description,logo_url,cover_image_url,welcome_bg_type,
 welcome_bg_image,welcome_bg_color,welcome_bg_accent_color,phone,whatsapp,social_links,order_settings
 ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.mark_menu_draft_changed();
CREATE TRIGGER menu_design_draft AFTER INSERT OR UPDATE OR DELETE ON public.design_settings
 FOR EACH ROW EXECUTE FUNCTION public.mark_menu_draft_changed();
CREATE TRIGGER menu_category_draft AFTER INSERT OR UPDATE OR DELETE ON public.categories
 FOR EACH ROW EXECUTE FUNCTION public.mark_menu_draft_changed();
CREATE TRIGGER menu_subcategory_draft AFTER INSERT OR UPDATE OR DELETE ON public.subcategories
 FOR EACH ROW EXECUTE FUNCTION public.mark_menu_draft_changed();
CREATE TRIGGER menu_item_draft AFTER INSERT OR DELETE OR UPDATE OF category_id,subcategory_id,name,description,
 price,promotional_price,image_url,is_available,is_highlighted,highlight_type,display_order,show_price,flavors
 ON public.menu_items FOR EACH ROW EXECUTE FUNCTION public.mark_menu_draft_changed();
CREATE TRIGGER menu_recommendation_draft AFTER INSERT OR UPDATE OR DELETE ON public.product_recommendations
 FOR EACH ROW EXECUTE FUNCTION public.mark_menu_draft_changed();
CREATE TRIGGER menu_media_draft AFTER INSERT OR DELETE OR UPDATE OF status,is_published,position
 ON public.product_media FOR EACH ROW EXECUTE FUNCTION public.mark_menu_draft_changed();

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

CREATE FUNCTION public.resolve_published_menu_business(p_slug text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT m.business_id FROM public.published_menus m
 WHERE m.slug=p_slug AND public.business_is_publicly_eligible(m.business_id);
$$;
CREATE FUNCTION public.get_published_menu(p_slug text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT m.payload || jsonb_build_object('items',coalesce((
  SELECT jsonb_agg(x.item||jsonb_build_object('likes_count',coalesce(i.likes_count,(x.item->>'likes_count')::integer,0)) ORDER BY x.position)
  FROM jsonb_array_elements(m.payload->'items') WITH ORDINALITY x(item,position)
  LEFT JOIN public.menu_items i ON i.id=(x.item->>'id')::uuid AND i.business_id=m.business_id
 ),'[]'::jsonb),'media',coalesce((
  SELECT jsonb_agg(x.media ORDER BY x.position)
  FROM jsonb_array_elements(m.payload->'media') WITH ORDINALITY x(media,position)
  JOIN public.product_media live ON live.id=(x.media->>'id')::uuid AND live.business_id=m.business_id
  WHERE live.status='ready' AND live.is_published
 ),'[]'::jsonb))
 FROM public.published_menus m WHERE m.slug=p_slug AND public.business_is_publicly_eligible(m.business_id);
$$;
CREATE FUNCTION public.get_published_menu_item(p_business_id uuid,p_item_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('name',x.item->>'name','likesEnabled',
  (m.payload#>'{design,custom_config,enable_likes}') IS DISTINCT FROM 'false'::jsonb,
  'mediaIds',coalesce((SELECT jsonb_agg(y.media->'id') FROM jsonb_array_elements(m.payload->'media') y(media)
   WHERE y.media->>'menu_item_id'=p_item_id::text),'[]'))
 FROM public.published_menus m CROSS JOIN jsonb_array_elements(m.payload->'items') x(item)
 WHERE m.business_id=p_business_id AND x.item->>'id'=p_item_id::text
 AND public.business_is_publicly_eligible(m.business_id);
$$;
REVOKE ALL ON FUNCTION public.resolve_published_menu_business(text),public.get_published_menu(text),
 public.get_published_menu_item(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_published_menu_business(text),public.get_published_menu(text),
 public.get_published_menu_item(uuid,uuid) TO service_role;

-- The BFF serves the published copy; only the owner may still read draft rows.
DROP POLICY IF EXISTS "Leitura pública de estabelecimentos elegíveis" ON public.businesses;
DROP POLICY IF EXISTS "Leitura pública de categorias elegíveis" ON public.categories;
DROP POLICY IF EXISTS "Leitura pública de subcategorias elegíveis" ON public.subcategories;
DROP POLICY IF EXISTS "Leitura pública de itens elegíveis" ON public.menu_items;
DROP POLICY IF EXISTS "Leitura pública de design elegível" ON public.design_settings;

NOTIFY pgrst,'reload schema';
COMMIT;
