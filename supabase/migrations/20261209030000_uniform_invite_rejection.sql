-- Respond uniformly to unusable invitations before handling existing or pending accounts.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE OR REPLACE FUNCTION public.start_owner_registration(p_email text,p_full_name text,p_business_name text,p_slug text,
 p_phone text,p_plan_code text,p_invitation_hash text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_plan uuid; v_invite public.customer_invitations%ROWTYPE; v_id uuid; v_reservation uuid; v_beta boolean; BEGIN
 SELECT private_beta INTO v_beta FROM public.registration_settings WHERE singleton FOR SHARE;
 IF coalesce(v_beta,true) AND p_invitation_hash IS NULL THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
 -- A browser choice is an intent, never authority to receive a paid plan.
 IF p_plan_code IS DISTINCT FROM 'FREE' THEN RAISE EXCEPTION 'PAID_PLAN_UNAVAILABLE'; END IF;
 SELECT id INTO v_plan FROM public.plans WHERE code='FREE' AND active;
 IF v_plan IS NULL THEN RAISE EXCEPTION 'FREE plan unavailable'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('registration-email:'||lower(btrim(p_email)),0));
 -- Release only stale attempts that never created an Auth identity.
 WITH stale AS (
  UPDATE public.registration_intents i SET status='EXPIRED'
  WHERE i.email=lower(btrim(p_email)) AND i.status='PENDING' AND i.expires_at<=now()
   AND i.auth_user_id IS NULL AND NOT EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=i.email)
  RETURNING i.invitation_id,i.invitation_reservation_id
 )
 UPDATE public.customer_invitations c SET status='ISSUED',reservation_id=NULL,reserved_at=NULL
 FROM stale WHERE c.id=stale.invitation_id AND c.reservation_id=stale.invitation_reservation_id AND c.status='RESERVED';
 IF p_invitation_hash IS NOT NULL THEN
  SELECT * INTO v_invite FROM public.customer_invitations WHERE code_hash=p_invitation_hash FOR UPDATE;
  IF NOT FOUND OR v_invite.expires_at<=now()
   OR (v_invite.email IS NOT NULL AND v_invite.email<>lower(btrim(p_email))) THEN
   RAISE EXCEPTION 'INVALID_INVITATION';
  END IF;
  IF v_invite.status='RESERVED' THEN
   WITH stale AS (
    SELECT i.id FROM public.registration_intents i WHERE i.invitation_id=v_invite.id
     AND i.invitation_reservation_id=v_invite.reservation_id AND i.status='PENDING' AND i.expires_at<=now()
     AND i.auth_user_id IS NULL AND NOT EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=i.email)
    FOR UPDATE SKIP LOCKED
   )
   UPDATE public.registration_intents SET status='EXPIRED' WHERE id IN (SELECT id FROM stale);
  END IF;
  IF v_invite.status='RESERVED' AND v_invite.reserved_at<=now()-interval '15 minutes'
   AND NOT EXISTS (SELECT 1 FROM public.registration_intents i WHERE i.invitation_id=v_invite.id
      AND i.invitation_reservation_id=v_invite.reservation_id
      AND (i.status<>'EXPIRED' OR i.auth_user_id IS NOT NULL
        OR EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=i.email
         AND u.created_at>=i.created_at-interval '5 seconds'))) THEN
   UPDATE public.customer_invitations SET status='ISSUED',reservation_id=NULL,reserved_at=NULL
    WHERE id=v_invite.id RETURNING * INTO v_invite;
  END IF;
  IF v_invite.status<>'ISSUED' THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
 END IF;

 -- An unusable invitation always fails before duplicate or pending-account handling.
 IF EXISTS(SELECT 1 FROM auth.users WHERE lower(email)=lower(btrim(p_email))) THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM public.registration_intents WHERE email=lower(btrim(p_email)) AND status IN ('PENDING','READY')) THEN RETURN NULL; END IF;
 IF p_invitation_hash IS NOT NULL THEN
  v_reservation:=gen_random_uuid();
  UPDATE public.customer_invitations SET status='RESERVED',reservation_id=v_reservation,reserved_at=now(),
   attempt_count=attempt_count+1 WHERE id=v_invite.id;
 END IF;
 INSERT INTO public.registration_intents(email,selected_plan_id,source,full_name,business_name,slug,phone,
  invitation_id,invitation_reservation_id,expires_at)
 VALUES(lower(btrim(p_email)),v_plan,CASE WHEN p_invitation_hash IS NULL THEN 'PUBLIC' ELSE 'ADMIN_INVITE' END,
  btrim(p_full_name),btrim(p_business_name),p_slug,p_phone,v_invite.id,v_reservation,
  least(now()+interval '15 minutes',coalesce(v_invite.expires_at,now()+interval '15 minutes')))
 RETURNING id INTO v_id;
 RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.start_owner_registration(text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.start_owner_registration(text,text,text,text,text,text,text) TO service_role;

COMMIT;
