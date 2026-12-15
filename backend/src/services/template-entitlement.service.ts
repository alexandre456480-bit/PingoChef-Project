import { supabaseAdmin } from '../config/supabase';
import { isDemoMode } from '../config/localDb';
import { DEFAULT_TEMPLATE_KEY, templateRequiresPaidPlan, normalizeTemplateKey } from '../constants/menu-template';

/** Saving/importing a design never grants public access to a paid template. */
export async function publicTemplateKey(businessId: string, selected: unknown, entitled?: boolean) {
  const key = normalizeTemplateKey(selected);
  if (!templateRequiresPaidPlan(key)) return key;
  if (isDemoMode()) return DEFAULT_TEMPLATE_KEY;
  if (typeof entitled === 'boolean') return entitled ? key : DEFAULT_TEMPLATE_KEY;
  const { data, error } = await supabaseAdmin.rpc('business_feature_entitlement', {
    p_business_id: businessId, p_feature_key: 'THEMATIC_TEMPLATES'
  });
  return !error && data === true ? key : DEFAULT_TEMPLATE_KEY;
}
