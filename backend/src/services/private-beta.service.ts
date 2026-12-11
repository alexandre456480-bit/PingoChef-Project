import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase';
import { ownerError } from './owner-session.service';

export const betaCode = z.string().trim().toUpperCase().regex(/^[A-Z]{3}[0-9]{3}$/);

export function generateBetaCode(): string {
  const letters = Array.from({ length: 3 }, () => String.fromCharCode(65 + randomInt(26))).join('');
  return letters + String(randomInt(1000)).padStart(3, '0');
}

export async function readPrivateBeta(): Promise<boolean> {
  const { data, error } = await supabaseAdmin.from('registration_settings')
    .select('private_beta').eq('singleton', true).single();
  if (error || typeof data?.private_beta !== 'boolean') {
    throw ownerError(503, 'REGISTRATION_UNAVAILABLE');
  }
  return data.private_beta;
}
