BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE public.customer_invitations
 ADD COLUMN plan_code text NOT NULL DEFAULT 'FREE' REFERENCES public.plans(code),
 ADD COLUMN plan_days integer,
 ADD CONSTRAINT customer_invitations_plan_duration_check CHECK (
  (plan_code='FREE' AND plan_days IS NULL) OR
  (plan_code IN ('BASIC','MEDIUM','PRO') AND plan_days IS NOT NULL AND plan_days BETWEEN 1 AND 365)
 );

-- The underlying subscription remains independent of the promotional access.
ALTER TABLE public.subscriptions
 ADD COLUMN invitation_plan_id uuid REFERENCES public.plans(id),
 ADD COLUMN invitation_plan_ends_at timestamptz,
 ADD CONSTRAINT subscriptions_invitation_plan_check CHECK (
  (invitation_plan_id IS NULL) = (invitation_plan_ends_at IS NULL)
 );

CREATE VIEW public.effective_subscription_plans WITH (security_invoker=true) AS
 SELECT s.business_id,s.status,s.provider,s.assignment_source,s.current_period_start,s.current_period_end,s.started_at,
  coalesce(invited.id,s.plan_id) AS plan_id,
  CASE WHEN invited.id IS NOT NULL THEN s.invitation_plan_ends_at END AS invitation_plan_ends_at
 FROM public.subscriptions s
 LEFT JOIN public.plans invited ON invited.id=s.invitation_plan_id AND invited.active
  AND s.assignment_source='PUBLIC' AND s.provider IS NULL AND s.status='active'
  AND s.invitation_plan_ends_at>statement_timestamp();
REVOKE ALL ON public.effective_subscription_plans FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.effective_subscription_plans TO service_role;

CREATE OR REPLACE FUNCTION public.business_feature_entitlement(p_business_id uuid,p_feature_key text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT e.value
 FROM public.effective_subscription_plans s
 JOIN public.plans p ON p.id=s.plan_id AND p.active
 JOIN public.plan_entitlements e ON e.plan_id=p.id
 WHERE s.business_id=p_business_id AND e.feature_key=p_feature_key
  AND s.status IN ('trialing','active','past_due','grace')
  AND public.business_is_account_active(p_business_id)
  AND public.business_is_commercially_eligible(p_business_id);
$$;

CREATE OR REPLACE FUNCTION public.business_entitlement_snapshot(p_business_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('plan',jsonb_build_object('code',p.code,'name',p.name),
  'subscription',jsonb_build_object('status',s.status,'provider',s.provider,'assignmentSource',s.assignment_source,
   'currentPeriodStart',s.current_period_start,'currentPeriodEnd',s.current_period_end,
   'startedAt',CASE WHEN s.assignment_source<>'ADMIN_GRANT' THEN s.started_at END,
   'invitationPlanEndsAt',s.invitation_plan_ends_at),
  'entitlements',CASE WHEN p.active AND public.business_is_account_active(p_business_id) AND s.status IN ('trialing','active','past_due','grace')
    AND public.business_is_commercially_eligible(p_business_id)
   THEN coalesce((SELECT jsonb_object_agg(feature_key,value) FROM public.plan_entitlements WHERE plan_id=p.id),'{}'::jsonb)
   ELSE '{}'::jsonb END,'usage',public.business_usage(p_business_id))
 FROM public.effective_subscription_plans s JOIN public.plans p ON p.id=s.plan_id WHERE s.business_id=p_business_id;
$$;

DROP FUNCTION public.create_beta_invitation(uuid,text,text,timestamptz,text,text,text);
CREATE FUNCTION public.create_beta_invitation(p_actor uuid,p_email text,p_code_hash text,p_expires_at timestamptz,
 p_code_hint text,p_recipient_name text,p_notes text,p_plan_code text DEFAULT 'FREE',p_plan_days integer DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE invite uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.admin_identities WHERE user_id=p_actor AND active AND revoked_at IS NULL)
  THEN RAISE EXCEPTION 'Admin unauthorized'; END IF;
 IF p_code_hash IS NULL OR p_code_hash!~'^[a-f0-9]{64}$' OR p_code_hint IS NULL
  OR p_expires_at IS NULL OR p_expires_at<=now() OR p_expires_at>now()+interval '90 days'
  THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
 IF p_plan_code IS NULL OR p_plan_code NOT IN ('FREE','BASIC','MEDIUM','PRO')
  OR (p_plan_code='FREE' AND p_plan_days IS NOT NULL)
  OR (p_plan_code<>'FREE' AND (p_plan_days IS NULL OR p_plan_days NOT BETWEEN 1 AND 365))
  OR NOT EXISTS(SELECT 1 FROM public.plans WHERE code=p_plan_code AND active)
  THEN RAISE EXCEPTION 'INVALID_INVITATION_PLAN'; END IF;
 INSERT INTO public.invitation_code_registry(code_hash) VALUES(p_code_hash) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN NULL; END IF;
 INSERT INTO public.customer_invitations(code_hash,email,created_by,expires_at,code_hint,recipient_name,notes,plan_code,plan_days)
 VALUES(p_code_hash,lower(btrim(p_email)),p_actor,p_expires_at,p_code_hint,p_recipient_name,p_notes,p_plan_code,p_plan_days)
 RETURNING id INTO invite;
 INSERT INTO public.admin_audit_log(actor_user_id,action,target_type,target_id,details)
 VALUES(p_actor,'invitation.created','invitation',invite::text,
  jsonb_build_object('planCode',p_plan_code,'planDays',p_plan_days,'expiresAt',p_expires_at));
 RETURN invite;
END $$;
REVOKE ALL ON FUNCTION public.create_beta_invitation(uuid,text,text,timestamptz,text,text,text,text,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_beta_invitation(uuid,text,text,timestamptz,text,text,text,text,integer) TO service_role;

CREATE OR REPLACE VIEW public.admin_invitation_list WITH (security_invoker=true) AS
 SELECT id,email,code_hint,recipient_name,notes,created_by,consumed_by,revoked_by,created_at,expires_at,consumed_at,revoked_at,
 CASE WHEN status IN ('ISSUED','RESERVED') AND expires_at<=now() THEN 'EXPIRED' ELSE status END AS status,
 plan_code,plan_days
 FROM public.customer_invitations;

CREATE OR REPLACE FUNCTION public.provision_owner_account(p_user_id uuid,p_intent_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_intent public.registration_intents%ROWTYPE; v_business uuid; v_invite public.customer_invitations%ROWTYPE; v_invited_plan uuid; BEGIN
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
 IF v_intent.source='ADMIN_INVITE' THEN
  IF v_invite.plan_code<>'FREE' THEN
   SELECT id INTO v_invited_plan FROM public.plans WHERE code=v_invite.plan_code AND active;
   IF v_invited_plan IS NULL THEN RAISE EXCEPTION 'INVALID_INVITATION'; END IF;
   UPDATE public.subscriptions SET invitation_plan_id=v_invited_plan,
    invitation_plan_ends_at=statement_timestamp()+make_interval(hours=>24*v_invite.plan_days)
   WHERE business_id=v_business;
  END IF;
  UPDATE public.customer_invitations SET status='CONSUMED',reservation_id=NULL,reserved_at=NULL,consumed_at=now(),consumed_by=p_user_id
  WHERE id=v_intent.invitation_id;
 END IF;
 UPDATE public.registration_intents SET status='COMPLETED',completed_at=now() WHERE id=v_intent.id;
 RETURN v_business;
END $$;

CREATE OR REPLACE FUNCTION public.admin_business_list(p_search text,p_lifecycle text,p_subscription text,
  p_plan text,p_published boolean,p_created_from timestamptz,p_created_to timestamptz,
  p_page integer,p_limit integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_result jsonb;
BEGIN
  IF p_page NOT BETWEEN 1 AND 10000 OR p_limit NOT BETWEEN 1 AND 100
    OR (p_created_from IS NOT NULL AND p_created_to IS NOT NULL AND p_created_from>=p_created_to)
    OR (p_lifecycle IS NOT NULL AND p_lifecycle NOT IN ('ACTIVE','SUSPENDED','PENDING_DELETION','DELETED'))
    OR (p_subscription IS NOT NULL AND p_subscription NOT IN
      ('pending','trialing','active','past_due','grace','suspended','canceled')) THEN
    RAISE EXCEPTION 'Invalid business list filter';
  END IF;
  WITH filtered AS (
    SELECT b.id,b.owner_user_id,b.name,b.slug,b.created_at,u.email,
      a.lifecycle_status,a.is_published,s.status AS subscription_status,p.code AS plan_code
    FROM public.businesses b JOIN auth.users u ON u.id=b.owner_user_id
    JOIN public.business_account_state a ON a.business_id=b.id
    LEFT JOIN public.effective_subscription_plans s ON s.business_id=b.id
    LEFT JOIN public.plans p ON p.id=s.plan_id
    WHERE (p_search IS NULL OR b.name ILIKE '%'||p_search||'%'
      OR b.slug ILIKE '%'||p_search||'%' OR u.email ILIKE '%'||p_search||'%'
      OR b.id::text=p_search)
      AND (p_lifecycle IS NULL OR a.lifecycle_status=p_lifecycle)
      AND (p_subscription IS NULL OR s.status=p_subscription)
      AND (p_plan IS NULL OR p.code=p_plan)
      AND (p_published IS NULL OR a.is_published=p_published)
      AND (p_created_from IS NULL OR b.created_at>=p_created_from)
      AND (p_created_to IS NULL OR b.created_at<p_created_to)
  ), page_rows AS (
    SELECT * FROM filtered ORDER BY created_at DESC,id DESC
    OFFSET (p_page-1)*p_limit LIMIT p_limit
  )
  SELECT jsonb_build_object(
    'total',(SELECT count(*) FROM filtered),
    'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id',r.id,'name',r.name,'slug',r.slug,'email',r.email,
      'lifecycleStatus',r.lifecycle_status,'published',r.is_published,
      'subscriptionStatus',r.subscription_status,'plan',r.plan_code,'createdAt',r.created_at,
      'products',(SELECT count(*) FROM public.menu_items i WHERE i.business_id=r.id),
      'images',(SELECT count(*) FROM public.product_media m WHERE m.business_id=r.id AND m.media_type='image' AND m.status='ready'),
      'videos',(SELECT count(*) FROM public.product_media m WHERE m.business_id=r.id AND m.media_type='video' AND m.status='ready'),
      'lastActivity',(SELECT max(e.occurred_at) FROM public.platform_events e WHERE e.business_id=r.id)
    ) ORDER BY r.created_at DESC,r.id DESC) FROM page_rows r),'[]'::jsonb)
  ) INTO v_result;
  RETURN v_result;
END $$;

CREATE OR REPLACE FUNCTION public.admin_commercial_report(p_from timestamptz,p_to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_from>=p_to OR p_to-p_from>interval '2 years' OR p_to>now()+interval '1 day' THEN
    RAISE EXCEPTION 'Invalid commercial interval';
  END IF;
  RETURN jsonb_build_object(
    'statuses',coalesce((SELECT jsonb_object_agg(status,total) FROM
      (SELECT status,count(*) total FROM public.subscriptions GROUP BY status) s),'{}'::jsonb),
    'newSubscriptions',(SELECT count(*) FROM public.subscriptions WHERE created_at>=p_from AND created_at<p_to),
    'cancellations',(SELECT count(DISTINCT subscription_id) FROM public.subscription_events
      WHERE occurred_at>=p_from AND occurred_at<p_to AND metadata->>'status'='canceled'),
    'planDistribution',coalesce((SELECT jsonb_agg(jsonb_build_object('plan',code,'count',total)) FROM
      (SELECT coalesce(p.code,'NO_PLAN') code,count(*) total FROM public.effective_subscription_plans s
        LEFT JOIN public.plans p ON p.id=s.plan_id GROUP BY p.code ORDER BY total DESC) x),'[]'::jsonb),
    'graceDays',(SELECT grace_days FROM public.commercial_settings WHERE singleton),
    'billingEnforced',(SELECT billing_enforced FROM public.commercial_settings WHERE singleton),
    'financial',jsonb_build_object('mrr',NULL,'recognizedRevenue',NULL,'approvedPayments',NULL,
      'churn',NULL,'arpu',NULL,'delinquentAmount',NULL,'revenueByPlan',NULL,
      'availability','PROVIDER_NOT_CONFIGURED')
  );
END $$;

NOTIFY pgrst,'reload schema';
COMMIT;
