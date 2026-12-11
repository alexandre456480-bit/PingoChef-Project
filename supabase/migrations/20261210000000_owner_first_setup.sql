BEGIN;

-- Existing profiles keep access to the dashboard. New profiles start at step zero.
ALTER TABLE public.profiles ADD COLUMN owner_setup_step smallint NOT NULL DEFAULT 6
  CHECK (owner_setup_step BETWEEN 0 AND 6);
ALTER TABLE public.profiles ALTER COLUMN owner_setup_step SET DEFAULT 0;

CREATE FUNCTION public.advance_owner_setup(
  p_user uuid, p_business uuid, p_step smallint, p_product_name text DEFAULT NULL,
  p_product_price numeric DEFAULT NULL
) RETURNS smallint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_step smallint;
  v_category uuid;
BEGIN
  IF p_step IS NULL OR p_step NOT BETWEEN 0 AND 5 THEN RAISE EXCEPTION 'INVALID_SETUP_STEP'; END IF;
  PERFORM public.lock_business_capacity(p_business);
  IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = p_business AND owner_user_id = p_user)
    OR NOT public.business_is_account_active(p_business) THEN RAISE EXCEPTION 'SETUP_UNAUTHORIZED'; END IF;

  SELECT owner_setup_step INTO v_step FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR p_step > v_step THEN RAISE EXCEPTION 'INVALID_SETUP_STEP'; END IF;
  IF p_step < v_step THEN RETURN v_step; END IF;

  IF p_step = 4 AND NOT EXISTS (SELECT 1 FROM public.menu_items WHERE business_id = p_business) THEN
    IF p_product_name IS NULL OR length(btrim(p_product_name)) NOT BETWEEN 2 AND 100
      OR p_product_price IS NULL OR p_product_price NOT BETWEEN 0.01 AND 999999.99
      OR p_product_price <> round(p_product_price, 2) THEN RAISE EXCEPTION 'INVALID_SETUP_PRODUCT'; END IF;

    SELECT id INTO v_category FROM public.categories WHERE business_id = p_business AND is_active
      ORDER BY display_order, id LIMIT 1;
    IF v_category IS NULL THEN
      INSERT INTO public.categories (business_id, name) VALUES (p_business, 'Cardápio')
        RETURNING id INTO v_category;
    END IF;
    INSERT INTO public.menu_items (business_id, category_id, name, price)
    VALUES (p_business, v_category, btrim(p_product_name), p_product_price);
  END IF;

  UPDATE public.profiles SET owner_setup_step = v_step + 1 WHERE id = p_user
    RETURNING owner_setup_step INTO v_step;
  RETURN v_step;
END;
$$;

REVOKE ALL ON FUNCTION public.advance_owner_setup(uuid, uuid, smallint, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.advance_owner_setup(uuid, uuid, smallint, text, numeric) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
