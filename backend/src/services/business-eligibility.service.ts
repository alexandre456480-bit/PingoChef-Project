import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { localDb, isDemoMode } from '../config/localDb';
import { findDemoPublishedBusiness } from './published-menu.service';

/** One decision boundary for menu, likes and public playback. Billing is not live yet. */
export class BusinessEligibilityService {
  async isAccountActive(businessId: string): Promise<boolean> {
    if (isSupabaseConfigured && !isDemoMode()) {
      const { data, error } = await supabaseAdmin.rpc('business_is_account_active', { p_business_id: businessId });
      if (error) throw new Error('BUSINESS_ELIGIBILITY_UNAVAILABLE');
      return data === true;
    }
    if (!isDemoMode()) throw new Error('BUSINESS_ELIGIBILITY_UNAVAILABLE');
    return localDb.businesses.some(b => b.id === businessId && b.status === 'ACTIVE');
  }

  async isPublicEligible(businessId: string): Promise<boolean> {
    if (isSupabaseConfigured && !isDemoMode()) {
      const { data, error } = await supabaseAdmin.rpc('business_is_publicly_eligible', { p_business_id: businessId });
      if (error) throw new Error('BUSINESS_ELIGIBILITY_UNAVAILABLE');
      return data === true;
    }
    if (!isDemoMode()) throw new Error('BUSINESS_ELIGIBILITY_UNAVAILABLE');
    return localDb.businesses.some(b => b.id === businessId && b.status === 'ACTIVE' && b.is_published !== false);
  }

  async findPublicBusinessBySlug(slug: string): Promise<{ id: string } | null> {
    if (isSupabaseConfigured && !isDemoMode()) {
      const { data, error } = await supabaseAdmin.rpc('resolve_published_menu_business', { p_slug: slug });
      if (error) throw new Error('BUSINESS_ELIGIBILITY_UNAVAILABLE');
      return typeof data === 'string' ? { id: data } : null;
    }
    if (!isDemoMode()) throw new Error('BUSINESS_ELIGIBILITY_UNAVAILABLE');
    return findDemoPublishedBusiness(slug);
  }
}

export const businessEligibility = new BusinessEligibilityService();
