BEGIN;

CREATE TABLE public.registration_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 private_beta boolean NOT NULL DEFAULT true
);
INSERT INTO public.registration_settings(singleton) VALUES (true);
ALTER TABLE public.registration_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.registration_settings FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.registration_settings TO service_role;

ALTER TABLE public.customer_invitations ALTER COLUMN email DROP NOT NULL,
 ADD COLUMN code_hint text CHECK(code_hint ~ '^[A-Z]••••[0-9]$'),
 ADD COLUMN recipient_name text CHECK(length(recipient_name)<=120),
 ADD COLUMN notes text CHECK(length(notes)<=500),
 ADD COLUMN revoked_by uuid REFERENCES public.admin_identities(user_id);
CREATE INDEX customer_invitations_status_expiry_idx ON public.customer_invitations(status,expires_at);

-- Keep only the fingerprint if account erasure removes the original invitation.
CREATE TABLE public.invitation_code_registry (code_hash text PRIMARY KEY);
INSERT INTO public.invitation_code_registry(code_hash) SELECT code_hash FROM public.customer_invitations;
ALTER TABLE public.invitation_code_registry ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.invitation_code_registry FROM PUBLIC,anon,authenticated,service_role;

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
 -- An existing identity cannot be rebound to a new intent by unauthenticated signup.
 IF EXISTS(SELECT 1 FROM auth.users WHERE lower(email)=lower(btrim(p_email))) THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM public.registration_intents WHERE email=lower(btrim(p_email)) AND status IN ('PENDING','READY')) THEN RETURN NULL; END IF;
 IF p_invitation_hash IS NOT NULL THEN
  SELECT * INTO v_invite FROM public.customer_invitations WHERE code_hash=p_invitation_hash FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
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
  IF (v_invite.email IS NOT NULL AND v_invite.email<>lower(btrim(p_email))) OR v_invite.expires_at<=now() OR v_invite.status<>'ISSUED' THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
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

CREATE OR REPLACE FUNCTION public.provision_owner_account(p_user_id uuid,p_intent_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_intent public.registration_intents%ROWTYPE; v_business uuid; v_invite public.customer_invitations%ROWTYPE; BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('owner-provision:'||p_user_id::text,0));
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_user_id)
  OR EXISTS(SELECT 1 FROM public.admin_identities WHERE user_id=p_user_id) THEN RAISE EXCEPTION 'OWNER_UNAUTHORIZED'; END IF;
 -- Supplying a forged intent must fail even for an already provisioned owner.
 IF p_intent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.registration_intents WHERE id=p_intent_id AND auth_user_id=p_user_id) THEN
  RAISE EXCEPTION 'INVALID_REGISTRATION_INTENT';
 END IF;
 SELECT id INTO v_business FROM public.businesses WHERE owner_user_id=p_user_id;
 IF v_business IS NOT NULL THEN RETURN v_business; END IF;
 SELECT * INTO v_intent FROM public.registration_intents WHERE auth_user_id=p_user_id
  AND (p_intent_id IS NULL OR id=p_intent_id) AND status='READY' ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF v_intent.expires_at<=now() THEN RAISE EXCEPTION 'REGISTRATION_EXPIRED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_user_id AND lower(email)=v_intent.email) THEN RAISE EXCEPTION 'INVALID_REGISTRATION_INTENT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.plans WHERE id=v_intent.selected_plan_id AND code='FREE' AND active) THEN
  RAISE EXCEPTION 'PAID_PLAN_UNAVAILABLE';
 END IF;
 IF v_intent.source='ADMIN_INVITE' THEN
  SELECT * INTO v_invite FROM public.customer_invitations WHERE id=v_intent.invitation_id FOR UPDATE;
  IF NOT FOUND OR v_invite.status<>'RESERVED' OR v_invite.reservation_id IS DISTINCT FROM v_intent.invitation_reservation_id
   OR v_invite.expires_at<=now() OR (v_invite.email IS NOT NULL AND v_invite.email<>v_intent.email) THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
 END IF;
 INSERT INTO public.profiles(id,full_name,phone) VALUES(p_user_id,v_intent.full_name,v_intent.phone) ON CONFLICT(id) DO NOTHING;
 INSERT INTO public.businesses(owner_user_id,name,slug,phone,whatsapp,status)
 VALUES(p_user_id,v_intent.business_name,v_intent.slug,v_intent.phone,v_intent.phone,'ACTIVE') RETURNING id INTO v_business;
 -- Subscription FREE/active is inserted by the business trigger in this transaction.
 IF v_intent.invitation_id IS NOT NULL THEN
  UPDATE public.customer_invitations SET status='CONSUMED',reservation_id=NULL,reserved_at=NULL,consumed_at=now(),consumed_by=p_user_id
  WHERE id=v_intent.invitation_id;
 END IF;
 UPDATE public.registration_intents SET status='COMPLETED',completed_at=now() WHERE id=v_intent.id;
 RETURN v_business;
END $$;

CREATE OR REPLACE FUNCTION public.resume_owner_registration(p_user_id uuid,p_full_name text,p_business_name text,p_slug text,p_phone text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_intent public.registration_intents%ROWTYPE; v_id uuid; BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('owner-provision:'||p_user_id::text,0));
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_user_id)
  OR EXISTS(SELECT 1 FROM public.admin_identities WHERE user_id=p_user_id) THEN RAISE EXCEPTION 'Owner unauthorized'; END IF;
 SELECT id INTO v_id FROM public.businesses WHERE owner_user_id=p_user_id;
 IF v_id IS NOT NULL THEN RETURN v_id; END IF;
 -- Resume only an identity that was originally bound to a legitimate server intent.
 SELECT * INTO v_intent FROM public.registration_intents WHERE auth_user_id=p_user_id
  AND status IN ('READY','EXPIRED') ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN
  -- Recover a signup whose Auth identity was created before a temporary binding
  -- failure. This is available only after a successful password login.
  SELECT i.* INTO v_intent FROM public.registration_intents i JOIN auth.users u ON lower(u.email)=i.email
   WHERE u.id=p_user_id AND i.auth_user_id IS NULL AND i.status='PENDING'
    AND u.created_at>=i.created_at-interval '5 seconds' ORDER BY i.created_at DESC LIMIT 1 FOR UPDATE OF i;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_REGISTRATION_INTENT'; END IF;
  UPDATE public.registration_intents SET auth_user_id=p_user_id WHERE id=v_intent.id;
 END IF;
 IF v_intent.source='ADMIN_INVITE' AND NOT EXISTS(SELECT 1 FROM public.customer_invitations
  WHERE id=v_intent.invitation_id AND status='RESERVED' AND reservation_id=v_intent.invitation_reservation_id AND expires_at>now()) THEN
  IF coalesce((SELECT private_beta FROM public.registration_settings WHERE singleton),true) THEN
   RAISE EXCEPTION 'INVALID_INVITATION';
  END IF;
  -- An authenticated owner can continue on the public Free path after an invitation expires.
  UPDATE public.registration_intents SET invitation_id=NULL,invitation_reservation_id=NULL,source='PUBLIC' WHERE id=v_intent.id;
 END IF;
 UPDATE public.registration_intents SET full_name=p_full_name,business_name=p_business_name,slug=p_slug,phone=p_phone,
  expires_at=now()+interval '24 hours',status='READY',selected_plan_id=(SELECT id FROM public.plans WHERE code='FREE' AND active)
 WHERE id=v_intent.id;
 RETURN public.provision_owner_account(p_user_id,v_intent.id);
END $$;

CREATE OR REPLACE FUNCTION public.bind_owner_registration(p_intent_id uuid,p_user_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.registration_intents WHERE id=p_intent_id AND auth_user_id=p_user_id
    AND status IN ('READY','COMPLETED')) THEN RETURN true; END IF;
 UPDATE public.registration_intents i SET auth_user_id=p_user_id,status='READY'
 WHERE i.id=p_intent_id AND i.status='PENDING' AND i.expires_at>now()
 AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=p_user_id AND lower(u.email)=i.email
  AND u.created_at>=i.created_at-interval '5 seconds')
 AND NOT EXISTS(SELECT 1 FROM public.businesses WHERE owner_user_id=p_user_id);
 RETURN FOUND;
END $$;

-- Auth writes app_metadata after inserting the user, within the same transaction.
-- Read the final row at commit time. Only the server can set app_metadata.
CREATE FUNCTION public.guard_and_finalize_owner_signup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE beta boolean; intent uuid; registration public.registration_intents%ROWTYPE; identity auth.users%ROWTYPE;
BEGIN
 SELECT * INTO identity FROM auth.users WHERE id=NEW.id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 SELECT private_beta INTO beta FROM public.registration_settings WHERE singleton FOR SHARE;
 IF identity.raw_app_meta_data->>'pc_registration_intent' IS NULL THEN
  IF coalesce(beta,true) THEN RAISE EXCEPTION 'PRIVATE_BETA_INVITATION_REQUIRED'; END IF;
  RETURN NEW;
 END IF;
 intent:=(identity.raw_app_meta_data->>'pc_registration_intent')::uuid;
 SELECT * INTO registration FROM public.registration_intents WHERE id=intent FOR UPDATE;
 IF NOT FOUND OR registration.status<>'PENDING' OR registration.auth_user_id IS NOT NULL
  OR registration.expires_at<=now() OR lower(identity.email) IS DISTINCT FROM registration.email
  OR (coalesce(beta,true) AND registration.invitation_id IS NULL) THEN
  RAISE EXCEPTION 'INVALID_REGISTRATION_INTENT';
 END IF;
 IF NOT public.bind_owner_registration(intent,NEW.id) THEN RAISE EXCEPTION 'INVALID_REGISTRATION_INTENT'; END IF;
 IF public.provision_owner_account(NEW.id,intent) IS NULL THEN
  RAISE EXCEPTION 'INVALID_REGISTRATION_INTENT';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_and_finalize_owner_signup() FROM PUBLIC,anon,authenticated;
CREATE CONSTRAINT TRIGGER pc_guard_and_finalize_owner_signup AFTER INSERT ON auth.users
 DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION public.guard_and_finalize_owner_signup();

CREATE FUNCTION public.validate_beta_invitation(p_hash text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.customer_invitations c WHERE c.code_hash=p_hash AND c.expires_at>now()
  AND (c.status='ISSUED' OR (c.status='RESERVED' AND c.reserved_at<=now()-interval '15 minutes' AND NOT EXISTS (
   SELECT 1 FROM public.registration_intents i
   WHERE i.invitation_id=c.id AND i.invitation_reservation_id=c.reservation_id
    AND ((i.status<>'EXPIRED' AND (i.status<>'PENDING' OR i.expires_at>now()))
      OR i.auth_user_id IS NOT NULL OR EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=i.email
       AND u.created_at>=i.created_at-interval '5 seconds'))
  ))));
$$;
REVOKE ALL ON FUNCTION public.validate_beta_invitation(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.validate_beta_invitation(text) TO service_role;

CREATE OR REPLACE FUNCTION public.abandon_owner_registration(p_intent_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_intent public.registration_intents%ROWTYPE;
BEGIN
 SELECT i.* INTO v_intent FROM public.registration_intents i
 WHERE i.id=p_intent_id AND i.auth_user_id IS NULL AND i.status='PENDING'
  AND NOT EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=i.email
   AND u.created_at>=i.created_at-interval '5 seconds')
 FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 UPDATE public.registration_intents SET status='EXPIRED' WHERE id=p_intent_id;
 UPDATE public.owner_plan_intents SET consumed_at=NULL,terms_version=NULL
 WHERE id=v_intent.plan_selection_intent_id AND consumed_at=v_intent.terms_accepted_at;
 UPDATE public.customer_invitations SET status='ISSUED',reservation_id=NULL,reserved_at=NULL
 WHERE id=v_intent.invitation_id AND reservation_id=v_intent.invitation_reservation_id
  AND status='RESERVED' AND expires_at>now();
END $$;

CREATE OR REPLACE FUNCTION public.maintain_owner_auth_state_foundation() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE expired_intents integer;
BEGIN
 UPDATE public.registration_intents SET status='EXPIRED' WHERE expires_at<=now() AND status IN ('PENDING','READY');
 GET DIAGNOSTICS expired_intents=ROW_COUNT;
 UPDATE public.customer_invitations c SET status='ISSUED',reservation_id=NULL,reserved_at=NULL
 WHERE c.status='RESERVED' AND c.expires_at>now() AND EXISTS(SELECT 1 FROM public.registration_intents i
  WHERE i.invitation_id=c.id AND i.status='EXPIRED' AND i.invitation_reservation_id=c.reservation_id
   AND i.auth_user_id IS NULL AND NOT EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=i.email
    AND u.created_at>=i.created_at-interval '5 seconds'));
 DELETE FROM public.owner_sessions
 WHERE least(expires_at,idle_expires_at)<now()-interval '7 days' OR revoked_at<now()-interval '7 days';
 DELETE FROM public.owner_auth_attempts WHERE window_start<now()-interval '2 days';
 RETURN expired_intents;
END $$;

CREATE FUNCTION public.admin_set_private_beta(p_actor uuid,p_enabled boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_enabled IS NULL OR NOT EXISTS(SELECT 1 FROM public.admin_identities
  WHERE user_id=p_actor AND active AND revoked_at IS NULL) THEN RAISE EXCEPTION 'Admin unauthorized'; END IF;
 UPDATE public.registration_settings SET private_beta=p_enabled WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION 'REGISTRATION_UNAVAILABLE'; END IF;
 INSERT INTO public.admin_audit_log(actor_user_id,action,target_type,target_id,details)
 VALUES(p_actor,'registration.beta_changed','registration_settings','singleton',jsonb_build_object('enabled',p_enabled));
 RETURN p_enabled;
END $$;

CREATE FUNCTION public.create_beta_invitation(p_actor uuid,p_email text,p_code_hash text,p_expires_at timestamptz,
 p_code_hint text,p_recipient_name text,p_notes text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE invite uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.admin_identities WHERE user_id=p_actor AND active AND revoked_at IS NULL)
  THEN RAISE EXCEPTION 'Admin unauthorized'; END IF;
 IF p_code_hash IS NULL OR p_code_hash!~'^[a-f0-9]{64}$' OR p_code_hint IS NULL
  OR p_expires_at IS NULL OR p_expires_at<=now() OR p_expires_at>now()+interval '90 days'
  THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
 INSERT INTO public.invitation_code_registry(code_hash) VALUES(p_code_hash) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN NULL; END IF;
 INSERT INTO public.customer_invitations(code_hash,email,created_by,expires_at,code_hint,recipient_name,notes)
 VALUES(p_code_hash,lower(btrim(p_email)),p_actor,p_expires_at,p_code_hint,p_recipient_name,p_notes)
 RETURNING id INTO invite;
 IF invite IS NOT NULL THEN
  INSERT INTO public.admin_audit_log(actor_user_id,action,target_type,target_id)
  VALUES(p_actor,'invitation.created','invitation',invite::text);
 END IF;
 RETURN invite;
END $$;

CREATE OR REPLACE FUNCTION public.revoke_customer_invitation(p_actor uuid,p_invitation_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.admin_identities WHERE user_id=p_actor AND active AND revoked_at IS NULL)
  THEN RAISE EXCEPTION 'Admin unauthorized'; END IF;
 UPDATE public.customer_invitations SET status='REVOKED',revoked_at=now(),revoked_by=p_actor
 WHERE id=p_invitation_id AND status='ISSUED' AND expires_at>now();
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO public.admin_audit_log(actor_user_id,action,target_type,target_id)
 VALUES(p_actor,'invitation.revoked','invitation',p_invitation_id::text);
 RETURN true;
END $$;

CREATE VIEW public.admin_invitation_list WITH (security_invoker=true) AS
 SELECT id,email,code_hint,recipient_name,notes,created_by,consumed_by,revoked_by,created_at,expires_at,consumed_at,revoked_at,
 CASE WHEN status IN ('ISSUED','RESERVED') AND expires_at<=now() THEN 'EXPIRED' ELSE status END AS status
 FROM public.customer_invitations;
REVOKE ALL ON public.admin_invitation_list FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.admin_invitation_list TO service_role;
CREATE FUNCTION public.admin_invitation_stats() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('total',count(*),'issued',count(*) FILTER(WHERE status='ISSUED'),
  'reserved',count(*) FILTER(WHERE status='RESERVED'),'consumed',count(*) FILTER(WHERE status='CONSUMED'),
  'expired',count(*) FILTER(WHERE status='EXPIRED'),'revoked',count(*) FILTER(WHERE status='REVOKED'))
 FROM public.admin_invitation_list;
$$;
REVOKE ALL ON FUNCTION public.admin_invitation_stats() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_invitation_stats() TO service_role;
REVOKE ALL ON FUNCTION public.admin_set_private_beta(uuid,boolean),
 public.create_beta_invitation(uuid,text,text,timestamptz,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_private_beta(uuid,boolean),
 public.create_beta_invitation(uuid,text,text,timestamptz,text,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
