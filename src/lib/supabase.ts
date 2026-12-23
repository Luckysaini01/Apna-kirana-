import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const SHOP_ID = import.meta.env.VITE_SHOP_ID
export const OWNER_PHONE = normalizePhone(import.meta.env.VITE_OWNER_PHONE)

if (!SHOP_ID) {
  throw new Error('Missing VITE_SHOP_ID')
}

export const SUPABASE_CONFIG_ERROR = getSupabaseConfigError(
  supabaseUrl,
  supabaseAnonKey,
  SHOP_ID,
)

export const supabase = createClient(
  supabaseUrl && supabaseUrl.startsWith('https://') ? supabaseUrl : 'https://invalid.local',
  supabaseAnonKey && !supabaseAnonKey.includes('xxx') ? supabaseAnonKey : 'placeholder',
)

function getSupabaseConfigError(
  url: string | undefined,
  anonKey: string | undefined,
  shopId: string | undefined,
): string | null {
  if (!url || !anonKey || !shopId) {
    return 'Supabase environment variables are missing.'
  }

  if (
    url.includes('xxxx') ||
    anonKey.includes('xxx') ||
    shopId.includes('xxxx')
  ) {
    return 'Supabase is not configured yet. Replace the placeholder values in .env.'
  }

  try {
    new URL(url)
  } catch {
    return 'VITE_SUPABASE_URL is not a valid URL.'
  }

  return null
}

function normalizePhone(phone: string | undefined): string {
  const digits = phone?.replace(/\D/g, '') ?? ''

  if (digits.length === 10) return `91${digits}`
  if (digits.length >= 11 && digits.length <= 15) return digits

  throw new Error('VITE_OWNER_PHONE must contain a valid international phone number')
}
