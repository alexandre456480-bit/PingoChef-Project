BEGIN;

ALTER TABLE public.owner_sessions
 ADD COLUMN device_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
 ADD COLUMN device_type text CHECK (device_type IN ('desktop','mobile','tablet')),
 ADD COLUMN browser_family text CHECK (browser_family IN ('Edge','Opera','Firefox','Chrome','Safari','Samsung Internet')),
 ADD COLUMN os_family text CHECK (os_family IN ('Windows','macOS','Linux','ChromeOS','Android','iOS','iPadOS'));

CREATE FUNCTION public.create_owner_session_with_device(
 p_hash text,p_user_id uuid,p_scope text,p_tokens text,p_token_expires_at timestamptz,
 p_expires_at timestamptz,p_previous_hash text,p_auth_issued_at bigint,
 p_device_type text,p_browser_family text,p_os_family text
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF public.create_owner_session(p_hash,p_user_id,p_scope,p_tokens,p_token_expires_at,
  p_expires_at,p_previous_hash,p_auth_issued_at) IS DISTINCT FROM true THEN RETURN false; END IF;
 UPDATE public.owner_sessions SET device_type=p_device_type,browser_family=p_browser_family,os_family=p_os_family
 WHERE session_hash=p_hash AND user_id=p_user_id AND scope='owner';
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.create_owner_session_with_device(text,uuid,text,text,timestamptz,timestamptz,text,bigint,text,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_owner_session_with_device(text,uuid,text,text,timestamptz,timestamptz,text,bigint,text,text,text)
 TO service_role;

CREATE FUNCTION public.revoke_owner_device(p_user_id uuid,p_hash text,p_auth_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('owner-sessions:'||p_user_id::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.owner_sessions WHERE session_hash=p_hash AND user_id=p_user_id
   AND scope='owner' AND revoked_at IS NULL) THEN RETURN; END IF;
 PERFORM public.revoke_owner_sessions(p_user_id,p_hash);
 IF p_auth_session IS NOT NULL THEN
  DELETE FROM auth.sessions WHERE id=p_auth_session AND user_id=p_user_id;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.revoke_owner_device(uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_owner_device(uuid,text,uuid) TO service_role;

CREATE FUNCTION public.owner_deletion_retention_days() RETURNS integer
 LANGUAGE sql IMMUTABLE SET search_path='' AS $$ SELECT 30; $$;
REVOKE ALL ON FUNCTION public.owner_deletion_retention_days() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.owner_deletion_retention_days() TO service_role;

CREATE OR REPLACE FUNCTION public.owner_schedule_account_deletion(p_user_id uuid,p_confirm_business_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_business uuid; v_status text; v_due timestamptz; v_days integer:=public.owner_deletion_retention_days(); BEGIN
 SELECT b.id INTO v_business FROM public.businesses b WHERE b.owner_user_id=p_user_id;
 IF v_business IS NULL OR v_business<>p_confirm_business_id THEN RAISE EXCEPTION 'OWNER_CONFIRMATION_REQUIRED'; END IF;
 SELECT lifecycle_status,deletion_scheduled_at INTO v_status,v_due
 FROM public.business_account_state WHERE business_id=v_business FOR UPDATE;
 IF v_status='PENDING_DELETION' THEN RETURN v_due; END IF;
 IF v_status NOT IN ('ACTIVE','SUSPENDED') THEN RAISE EXCEPTION 'INVALID_LIFECYCLE_TRANSITION'; END IF;
 v_due:=now()+make_interval(days=>v_days);
 UPDATE public.business_account_state SET lifecycle_status='PENDING_DELETION',
 deletion_scheduled_at=v_due,is_published=false,updated_at=now() WHERE business_id=v_business;
 INSERT INTO public.owner_account_audit(user_id,action,business_id,details)
 VALUES(p_user_id,'DELETION_SCHEDULED',v_business,
 jsonb_build_object('from',v_status,'to','PENDING_DELETION','source','OWNER','retentionDays',v_days));
 PERFORM public.revoke_owner_sessions(p_user_id,NULL);
 RETURN v_due;
END $$;

CREATE OR REPLACE FUNCTION public.business_entitlement_snapshot(p_business_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('plan',jsonb_build_object('code',p.code,'name',p.name),
  'subscription',jsonb_build_object('status',s.status,'provider',s.provider,'assignmentSource',s.assignment_source,
   'currentPeriodStart',s.current_period_start,'currentPeriodEnd',s.current_period_end,
   'startedAt',CASE WHEN s.assignment_source<>'ADMIN_GRANT' THEN s.started_at END),
  'entitlements',CASE WHEN p.active AND public.business_is_account_active(p_business_id) AND s.status IN ('trialing','active','past_due','grace')
    AND public.business_is_commercially_eligible(p_business_id)
   THEN coalesce((SELECT jsonb_object_agg(feature_key,value) FROM public.plan_entitlements WHERE plan_id=p.id),'{}'::jsonb)
   ELSE '{}'::jsonb END,'usage',public.business_usage(p_business_id))
 FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.business_id=p_business_id;
$$;

NOTIFY pgrst,'reload schema';
COMMIT;
