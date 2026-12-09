BEGIN;

ALTER TABLE public.owner_sessions
 ADD COLUMN remember_device boolean NOT NULL DEFAULT false,
 ADD CONSTRAINT owner_sessions_remember_owner_only CHECK (NOT remember_device OR scope='owner'),
 ADD COLUMN idle_expires_at timestamptz GENERATED ALWAYS AS (
   ((last_seen_at AT TIME ZONE 'UTC') + CASE WHEN remember_device THEN interval '168 hours' ELSE interval '30 minutes' END)
    AT TIME ZONE 'UTC'
 ) STORED;

CREATE FUNCTION public.create_owner_session_v2(
 p_hash text,p_user_id uuid,p_scope text,p_tokens text,p_token_expires_at timestamptz,
 p_previous_hash text,p_auth_issued_at bigint,p_remember_device boolean,
 p_device_type text,p_browser_family text,p_os_family text,p_expires_cap timestamptz
) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE deadline timestamptz;
BEGIN
 IF p_scope IS NULL OR p_scope NOT IN ('owner','recovery') OR p_remember_device IS NULL
   OR (p_scope='recovery' AND p_remember_device) THEN RETURN NULL; END IF;
 deadline := least(p_expires_cap, now() + CASE
  WHEN p_scope='recovery' THEN interval '15 minutes'
  WHEN p_remember_device THEN interval '720 hours'
  ELSE interval '8 hours' END);
 PERFORM pg_advisory_xact_lock(hashtextextended('owner-sessions:' || p_user_id::text,0));
 IF deadline<=now() OR EXISTS(SELECT 1 FROM public.admin_identities WHERE user_id=p_user_id)
   OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_user_id) THEN RETURN NULL; END IF;
 IF p_scope='owner' AND (public.owner_email_verification_required(p_user_id) OR EXISTS (
  SELECT 1 FROM public.business_account_state s JOIN public.businesses b ON b.id=s.business_id
  WHERE b.owner_user_id=p_user_id AND s.sessions_revoked_at IS NOT NULL
    AND (p_auth_issued_at IS NULL OR to_timestamp(p_auth_issued_at)<=s.sessions_revoked_at)
 )) THEN RETURN NULL; END IF;
 IF p_previous_hash IS NOT NULL THEN
  UPDATE public.owner_sessions SET revoked_at=now(),encrypted_tokens='',refresh_lease=NULL,refresh_lease_until=NULL
  WHERE session_hash=p_previous_hash AND revoked_at IS NULL;
 END IF;
 INSERT INTO public.owner_sessions(session_hash,user_id,scope,encrypted_tokens,token_expires_at,expires_at,
  remember_device,device_type,browser_family,os_family)
 VALUES(p_hash,p_user_id,p_scope,p_tokens,p_token_expires_at,deadline,p_remember_device,
  p_device_type,p_browser_family,p_os_family);
 RETURN deadline;
END $$;

CREATE OR REPLACE FUNCTION public.claim_owner_session_refresh(p_hash text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE lease uuid:=gen_random_uuid();
BEGIN
 UPDATE public.owner_sessions SET refresh_lease=lease,refresh_lease_until=now()+interval '45 seconds'
 WHERE session_hash=p_hash AND revoked_at IS NULL AND expires_at>now() AND idle_expires_at>now()
  AND token_expires_at<=now()+interval '60 seconds'
  AND (refresh_lease_until IS NULL OR refresh_lease_until<=now());
 IF FOUND THEN RETURN lease; END IF;
 RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.complete_owner_session_refresh(p_hash text,p_lease uuid,p_tokens text,p_token_expires_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.owner_sessions SET encrypted_tokens=p_tokens,token_expires_at=p_token_expires_at,
  refresh_lease=NULL,refresh_lease_until=NULL
 WHERE session_hash=p_hash AND refresh_lease=p_lease AND refresh_lease_until>now()
  AND revoked_at IS NULL AND expires_at>now() AND idle_expires_at>now();
 RETURN FOUND;
END $$;

CREATE FUNCTION public.defer_owner_session_refresh(p_hash text,p_lease uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 UPDATE public.owner_sessions SET refresh_lease=NULL,refresh_lease_until=now()+interval '3 seconds'
 WHERE session_hash=p_hash AND refresh_lease=p_lease AND refresh_lease_until>now() AND revoked_at IS NULL;
$$;

CREATE FUNCTION public.reject_owner_session_refresh(p_hash text,p_lease uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.owner_sessions SET revoked_at=now(),encrypted_tokens='',refresh_lease=NULL,refresh_lease_until=NULL
 WHERE session_hash=p_hash AND refresh_lease=p_lease AND refresh_lease_until>now() AND revoked_at IS NULL;
 RETURN FOUND;
END $$;

CREATE FUNCTION public.touch_owner_session(p_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.owner_sessions SET last_seen_at=greatest(last_seen_at,now())
 WHERE session_hash=p_hash AND revoked_at IS NULL AND expires_at>now() AND idle_expires_at>now();
 RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.maintain_owner_auth_state_foundation() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE expired_intents integer;
BEGIN
 UPDATE public.registration_intents SET status='EXPIRED' WHERE expires_at<=now() AND status IN ('PENDING','READY');
 GET DIAGNOSTICS expired_intents=ROW_COUNT;
 UPDATE public.customer_invitations c SET status='ISSUED',reservation_id=NULL,reserved_at=NULL
 WHERE c.status='RESERVED' AND c.expires_at>now() AND EXISTS(SELECT 1 FROM public.registration_intents i
  WHERE i.invitation_id=c.id AND i.status='EXPIRED' AND i.invitation_reservation_id=c.reservation_id);
 DELETE FROM public.owner_sessions
 WHERE least(expires_at,idle_expires_at)<now()-interval '7 days' OR revoked_at<now()-interval '7 days';
 DELETE FROM public.owner_auth_attempts WHERE window_start<now()-interval '2 days';
 RETURN expired_intents;
END $$;

REVOKE ALL ON FUNCTION public.create_owner_session_v2(text,uuid,text,text,timestamptz,text,bigint,boolean,text,text,text,timestamptz),
 public.defer_owner_session_refresh(text,uuid),public.reject_owner_session_refresh(text,uuid),
 public.touch_owner_session(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_owner_session_v2(text,uuid,text,text,timestamptz,text,bigint,boolean,text,text,text,timestamptz),
 public.defer_owner_session_refresh(text,uuid),public.reject_owner_session_refresh(text,uuid),
 public.touch_owner_session(text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
