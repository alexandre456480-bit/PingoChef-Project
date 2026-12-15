BEGIN;

CREATE TABLE public.published_menu_image_manifests (
 business_id uuid NOT NULL REFERENCES public.published_menus(business_id) ON DELETE CASCADE,
 published_at timestamptz NOT NULL,
 bucket text NOT NULL,
 compact_payload jsonb NOT NULL CHECK (jsonb_typeof(compact_payload) = 'object'),
 assets jsonb NOT NULL CHECK (jsonb_typeof(assets) = 'object'),
 PRIMARY KEY (business_id,published_at)
);
ALTER TABLE public.published_menu_image_manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.published_menu_image_manifests FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.published_menu_image_manifests FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.published_menu_image_manifests TO service_role;

-- Derivatives live under the tenant prefix in the existing private purge bucket.
CREATE POLICY public_menu_variants_service_only ON storage.objects AS RESTRICTIVE
 FOR ALL TO anon,authenticated
 USING (split_part(name,'/',2) <> 'menu-images-v1')
 WITH CHECK (split_part(name,'/',2) <> 'menu-images-v1');

CREATE FUNCTION public.get_published_menu_with_images(p_slug text,p_bucket text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH selected AS (
  SELECT m.business_id,coalesce(a.compact_payload,m.payload) AS payload
  FROM public.published_menus m
  LEFT JOIN public.published_menu_image_manifests a
   ON a.business_id=m.business_id AND a.published_at=m.published_at AND a.bucket=p_bucket
   AND EXISTS (SELECT FROM storage.buckets b WHERE b.id=a.bucket AND NOT b.public)
  WHERE m.slug=p_slug AND public.business_is_publicly_eligible(m.business_id)
 )
 SELECT m.payload || jsonb_build_object(
 'allow_paid_template',public.menu_template_is_free(m.payload#>>'{design,template_key}')
  OR public.business_feature_entitlement(m.business_id,'THEMATIC_TEMPLATES') IS NOT DISTINCT FROM 'true'::jsonb,
 'remove_branding',public.business_feature_entitlement(m.business_id,'REMOVE_PINGOCHEF_BRANDING')
  IS NOT DISTINCT FROM 'true'::jsonb,
 'items',coalesce((
  SELECT jsonb_agg(x.item||jsonb_build_object('likes_count',coalesce(i.likes_count,(x.item->>'likes_count')::integer,0)) ORDER BY x.position)
  FROM jsonb_array_elements(m.payload->'items') WITH ORDINALITY x(item,position)
  LEFT JOIN public.menu_items i ON i.id=(x.item->>'id')::uuid AND i.business_id=m.business_id
 ),'[]'::jsonb),'media',coalesce((
  SELECT jsonb_agg(x.media ORDER BY x.position)
  FROM jsonb_array_elements(m.payload->'media') WITH ORDINALITY x(media,position)
  JOIN public.product_media live ON live.id=(x.media->>'id')::uuid AND live.business_id=m.business_id
  WHERE live.status='ready' AND live.is_published
 ),'[]'::jsonb))
 FROM selected m;
$$;

CREATE FUNCTION public.resolve_public_menu_image(p_slug text,p_bucket text,p_asset text,p_width int) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT m.business_id FROM public.published_menus m
 JOIN public.published_menu_image_manifests a
   ON a.business_id=m.business_id AND a.published_at=m.published_at AND a.bucket=p_bucket
 JOIN storage.buckets b ON b.id=a.bucket AND NOT b.public
 WHERE m.slug=p_slug AND public.business_is_publicly_eligible(m.business_id)
   AND p_asset ~ '^[a-f0-9]{64}$' AND p_width BETWEEN 1 AND 1280
   AND jsonb_typeof(a.assets->p_asset) = 'number'
   AND (a.assets->p_asset = to_jsonb(p_width)
        OR (p_width IN (160,320,640,1080,1280) AND a.assets->p_asset > to_jsonb(p_width)));
$$;

REVOKE ALL ON FUNCTION public.get_published_menu_with_images(text,text),
 public.resolve_public_menu_image(text,text,text,int) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_published_menu_with_images(text,text),
 public.resolve_public_menu_image(text,text,text,int) TO service_role;
NOTIFY pgrst,'reload schema';

COMMIT;
