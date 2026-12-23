import { supabase, SHOP_ID } from './supabase'

export type CustomerRecord = {
  id: string
  customer_code: string
  name: string
  phone: string
  shop_id: string
}

type CustomerSession = Pick<
  CustomerRecord,
  'customer_code' | 'name' | 'phone' | 'shop_id'
> & {
  customer_id: string
  session_token: string
  expires_at: number
}

type CustomerAuthResult = CustomerRecord & {
  session_token: string
}

export async function registerCustomer(
  name: string,
  phone: string,
  pin: string,
): Promise<CustomerRecord> {
  if (!/^\d{10}$/.test(phone)) throw new Error('Phone must be 10 digits')
  if (!/^\d{4}$/.test(pin)) throw new Error('PIN must be 4 digits')

  const { data, error } = await supabase.rpc('register_customer', {
    p_shop_id: SHOP_ID,
    p_name: name,
    p_phone: phone,
    p_pin: pin,
  })

  if (error) throw error

  const customer = parseCustomerAuthResult(data)
  saveSession(customer)
  return customer
}

export async function loginCustomer(
  phone: string,
  pin: string,
): Promise<CustomerRecord> {
  const { data, error } = await supabase.rpc('login_customer', {
    p_shop_id: SHOP_ID,
    p_phone: phone,
    p_pin: pin,
  })

  if (error) throw error
  const customer = parseCustomerAuthResult(data)

  saveSession(customer)
  return customer
}

function parseCustomerAuthResult(data: unknown): CustomerAuthResult {
  if (
    typeof data !== 'object' ||
    data === null ||
    !('id' in data) ||
    typeof data.id !== 'string' ||
    !('customer_code' in data) ||
    typeof data.customer_code !== 'string' ||
    !('name' in data) ||
    typeof data.name !== 'string' ||
    !('phone' in data) ||
    typeof data.phone !== 'string' ||
    !('shop_id' in data) ||
    typeof data.shop_id !== 'string' ||
    !('session_token' in data) ||
    typeof data.session_token !== 'string' ||
    !/^[0-9a-f]{64}$/.test(data.session_token)
  ) {
    throw new Error('Authentication response did not include a valid customer session.')
  }

  return data as CustomerAuthResult
}

function saveSession(customer: CustomerAuthResult): void {
  const session: CustomerSession = {
    customer_id: customer.id,
    session_token: customer.session_token,
    customer_code: customer.customer_code,
    name: customer.name,
    phone: customer.phone,
    shop_id: customer.shop_id,
    expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
  }

  localStorage.setItem('customer_session', JSON.stringify(session))
  window.dispatchEvent(new Event('customer-auth-changed'))
}

export function getSession(): CustomerSession | null {
  const raw = localStorage.getItem('customer_session')
  if (!raw) return null

  let session: unknown
  try {
    session = JSON.parse(raw)
  } catch {
    localStorage.removeItem('customer_session')
    throw new Error('Stored customer session is invalid.')
  }

  if (!isCustomerSession(session)) {
    localStorage.removeItem('customer_session')
    return null
  }

  if (session.expires_at < Date.now()) {
    localStorage.removeItem('customer_session')
    return null
  }

  return session
}

function isCustomerSession(value: unknown): value is CustomerSession {
  return (
    typeof value === 'object' &&
    value !== null &&
    'customer_id' in value &&
    typeof value.customer_id === 'string' &&
    'session_token' in value &&
    typeof value.session_token === 'string' &&
    /^[0-9a-f]{64}$/.test(value.session_token) &&
    'customer_code' in value &&
    typeof value.customer_code === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'phone' in value &&
    typeof value.phone === 'string' &&
    'shop_id' in value &&
    typeof value.shop_id === 'string' &&
    'expires_at' in value &&
    typeof value.expires_at === 'number'
  )
}

export const logoutCustomer = (): void => {
  localStorage.removeItem('customer_session')
  window.dispatchEvent(new Event('customer-auth-changed'))
}
