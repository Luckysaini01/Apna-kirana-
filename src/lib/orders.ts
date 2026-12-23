import { supabase, OWNER_PHONE } from './supabase'

export type OrderItemInput = {
  product_id: string
  product_name: string
  qty: number
  unit: string
  rate: number
  amount: number
}

type PlaceOrderInput = {
  sessionToken: string
  customerName: string
  customerPhone: string
  pickupTime: string
  notes?: string
  items: OrderItemInput[]
}

export async function placeOrder({
  sessionToken,
  customerName,
  customerPhone,
  pickupTime,
  notes,
  items,
}: PlaceOrderInput) {
  if (items.length === 0) throw new Error('Cannot place an empty order.')

  const { data: order, error } = await supabase.rpc('place_order', {
    p_session_token: sessionToken,
    p_pickup_time: pickupTime,
    p_notes: notes ?? '',
    p_items: items,
  })

  if (error) throw error
  if (!order) throw new Error('Could not create the order.')

  const orderNo = order.order_no as string
  const total = Number(order.total)
  const itemsText = items
    .map(
      (item, index) =>
        `${index + 1}. ${item.product_name} × ${item.qty}${item.unit} = ₹${item.amount}`,
    )
    .join('\n')

  const message = `🆕 *NEW ORDER ${orderNo}*
━━━━━━━━━━━━━━━━
👤 ${customerName}
📱 ${customerPhone}
🕐 Pickup: ${pickupTime}
${notes ? `📝 ${notes}\n` : ''}
*ITEMS:*
${itemsText}
━━━━━━━━━━━━━━━━
*TOTAL: ₹${total}*`

  window.open(
    `https://wa.me/${OWNER_PHONE}?text=${encodeURIComponent(message)}`,
    '_blank',
    'noopener,noreferrer',
  )

  return order
}
