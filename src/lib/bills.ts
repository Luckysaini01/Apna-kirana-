import { supabase } from './supabase'

export type BillItem = {
  id: string
  product_id: string
  product_name: string
  qty: number
  unit: string
  rate: number
  amount: number
}

export type Bill = {
  id: string
  bill_no: string
  customer_name: string
  customer_phone: string
  subtotal: number
  discount: number
  total: number
  upi_id: string | null
  pickup_address: string | null
  pickup_time: string | null
  status: 'unpaid' | 'paid'
  wa_to_customer_sent: boolean
  wa_sent_at: string | null
}

export async function generateBillFromOrder(orderId: string): Promise<Bill> {
  const { data, error } = await supabase.rpc('generate_bill', {
    p_order_id: orderId,
  })

  if (error) throw error
  if (!data) throw new Error('Could not generate the bill.')

  return data as Bill
}

export type ManualBillItem = {
  product_id: string
  qty: number
  rate: number
}

export async function createManualBill(
  shopId: string,
  customerName: string,
  customerPhone: string,
  discount: number,
  items: ManualBillItem[],
): Promise<Bill> {
  const { data, error } = await supabase.rpc('create_manual_bill', {
    p_shop_id: shopId,
    p_customer_name: customerName,
    p_customer_phone: customerPhone,
    p_discount: discount,
    p_items: items,
  })

  if (error) throw error
  if (!data) throw new Error('Could not create the bill.')
  return data as Bill
}

export async function markBillPaid(billId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_bill_paid', {
    p_bill_id: billId,
  })

  if (error) throw error
}

export async function markBillSent(billId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_bill_sent', {
    p_bill_id: billId,
  })

  if (error) throw error
}

export type EditableBillItem = {
  product_id: string
  qty: number
  rate: number
}

export async function updateGeneratedBill(
  billId: string,
  discount: number,
  items: EditableBillItem[],
): Promise<Bill> {
  const { data, error } = await supabase.rpc('update_generated_bill', {
    p_bill_id: billId,
    p_discount: discount,
    p_items: items,
  })

  if (error) throw error
  if (!data) throw new Error('Could not update the bill.')
  return data as Bill
}

export function sendBillWhatsApp(
  bill: Bill,
  items: BillItem[],
  shopName?: string,
  shopAddress?: string,
  shopPhone?: string,
): void {
  const itemsText = items
    .map(
      (item, index) =>
        `${index + 1}. ${item.product_name} × ${item.qty}${item.unit} = ₹${item.amount}`,
    )
    .join('\n')

  const message = `🧾 *${shopName ? `${shopName} - ` : ''}BILL ${bill.bill_no}*
━━━━━━━━━━━━━━━━
${shopAddress ? `📍 ${shopAddress}\n` : ''}
${shopPhone ? `📞 ${shopPhone}\n` : ''}
━━━━━━━━━━━━━━━━
👤 ${bill.customer_name}
${bill.pickup_address ? `📍 Pickup: ${bill.pickup_address}\n` : ''}
${bill.pickup_time ? `🕐 Time: ${bill.pickup_time}\n` : ''}
*ITEMS:*
${itemsText}
━━━━━━━━━━━━━━━━
Subtotal: ₹${bill.subtotal}
${Number(bill.discount) > 0 ? `Discount: -₹${bill.discount}\n` : ''}
*TOTAL: ₹${bill.total}*
${bill.upi_id ? `\nUPI: ${bill.upi_id}` : ''}`

  window.open(
    `https://wa.me/${bill.customer_phone}?text=${encodeURIComponent(message)}`,
    '_blank',
    'noopener,noreferrer',
  )
}
