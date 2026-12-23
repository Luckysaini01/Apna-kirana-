import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';
import {
  markBillPaid,
  markBillSent,
  sendBillWhatsApp,
  updateGeneratedBill,
  type Bill,
  type BillItem,
} from '../../lib/bills';

type BillWithShop = Bill & {
  shops: {
    name: string;
    address: string | null;
    owner_phone: string | null;
    whatsapp_number: string | null;
  } | null;
};

type EditableProduct = {
  id: string;
  name: string;
  unit: string;
  price_per_unit: number;
};

export default function BillPreview() {
  const { id } = useParams();
  const [bill, setBill] = useState<BillWithShop | null>(null);
  const [items, setItems] = useState<BillItem[]>([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [discountInput, setDiscountInput] = useState(0);
  const [products, setProducts] = useState<EditableProduct[]>([]);
  const [productSearch, setProductSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data: bill, error: billError } = await supabase
        .from('bills')
        .select('*, shops(*)')
        .eq('id', id!)
        .single();
      const { data: items, error: itemsError } = await supabase
        .from('bill_items')
        .select('*')
        .eq('bill_id', id!);

      if (billError) {
        toast.error(billError.message);
        return;
      }
      if (itemsError) {
        toast.error(itemsError.message);
        return;
      }

      setBill(bill as BillWithShop);
      const loadedItems = (items ?? []) as BillItem[];
      setItems(loadedItems);
      setDiscountInput(Number((bill as BillWithShop).discount));

      const { data: productsData } = await supabase
        .from('products')
        .select('id, name, unit, price_per_unit')
        .eq('shop_id', SHOP_ID)
        .eq('is_active', true)
        .order('name');
      setProducts((productsData ?? []) as EditableProduct[]);
    })();
  }, [id]);

  async function handleSend() {
    if (!bill) return;

    try {
      sendBillWhatsApp(
        bill,
        items,
        bill.shops?.name ?? undefined,
        bill.shops?.address ?? undefined,
        bill.shops?.owner_phone ?? bill.shops?.whatsapp_number ?? undefined,
      );
      await markBillSent(bill.id);
      toast.success('WhatsApp opened — bill customer ko bhejo');
      setBill({
        ...bill,
        wa_to_customer_sent: true,
        wa_sent_at: new Date().toISOString(),
      });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not mark bill as sent');
    }
  }

  async function handleMarkPaid() {
    if (!bill) return;

    try {
      await markBillPaid(bill.id);
      toast.success('Marked as paid');
      setBill({ ...bill, status: 'paid' });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not update bill');
    }
  }

  function updateItem(itemId: string, field: 'qty' | 'rate', value: number) {
    setItems((current) =>
      current.map((item) =>
        item.id === itemId
          ? {
              ...item,
              [field]: Math.max(value, 0),
              amount: field === 'qty'
                ? Math.max(value, 0) * item.rate
                : item.qty * Math.max(value, 0),
            }
          : item,
      ),
    );
  }

  function addProduct(product: EditableProduct) {
    setItems((current) => {
      const existing = current.find((item) => item.product_id === product.id);
      if (existing) {
        return current.map((item) =>
          item.product_id === product.id
            ? { ...item, qty: item.qty + 1, amount: (item.qty + 1) * item.rate }
            : item,
        );
      }
      return [
        ...current,
        {
          id: `new-${product.id}`,
          product_id: product.id,
          product_name: product.name,
          qty: 1,
          unit: product.unit,
          rate: product.price_per_unit,
          amount: product.price_per_unit,
        },
      ];
    });
  }

  async function saveBillEdit() {
    if (!bill) return;
    if (items.length === 0) {
      toast.error('Bill mein kam se kam ek item hona chahiye');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateGeneratedBill(
        bill.id,
        discountInput,
        items.map((item) => ({
          product_id: item.product_id,
          qty: item.qty,
          rate: item.rate,
        })),
      );

      const { data: refreshedItems, error: itemsError } = await supabase
        .from('bill_items')
        .select('*')
        .eq('bill_id', bill.id);
      if (itemsError) throw itemsError;

      setBill({ ...bill, ...updated });
      setItems((refreshedItems ?? []) as BillItem[]);
      setEditing(false);
      toast.success('Bill updated');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not update bill');
    } finally {
      setSaving(false);
    }
  }

  const subtotal = items.reduce((sum, item) => {
    return sum + Number(item.qty) * Number(item.rate);
  }, 0);
  const previewTotal = Math.max(subtotal - discountInput, 0);

  function downloadBill() {
    if (!bill) return;

    const downloadSubtotal = editing ? subtotal : Number(bill.subtotal);
    const downloadDiscount = editing ? discountInput : Number(bill.discount);
    const downloadTotal = editing ? previewTotal : Number(bill.total);
    const rows = items.map((item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${item.product_name}</td>
        <td>${item.qty} ${item.unit}</td>
        <td>Rs. ${Number(item.rate).toFixed(2)}</td>
        <td>Rs. ${Number(item.qty * item.rate).toFixed(2)}</td>
      </tr>
    `).join('');

    const html = `<!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${bill.bill_no}</title>
        <style>
          body{font-family:Arial,sans-serif;max-width:760px;margin:24px auto;color:#111}
          .center{text-align:center}.muted{color:#666;font-size:13px}
          table{width:100%;border-collapse:collapse;margin-top:16px}
          th,td{border-bottom:1px solid #ddd;padding:8px;text-align:right}
          th:first-child,td:first-child{text-align:center}th:nth-child(2),td:nth-child(2){text-align:left}
          .total{text-align:right;margin-top:16px;font-size:16px}.total strong{font-size:22px}
          .footer{text-align:center;margin-top:30px;font-size:12px;color:#666}
        </style>
      </head>
      <body>
        <div class="center">
          <h1>${bill.shops?.name || 'Apna Kirana'}</h1>
          ${bill.shops?.address ? `<div class="muted">${bill.shops.address}</div>` : ''}
          ${(bill.shops?.owner_phone || bill.shops?.whatsapp_number)
            ? `<div class="muted">Phone: ${bill.shops.owner_phone || bill.shops.whatsapp_number}</div>`
            : ''}
        </div>
        <p><strong>Bill:</strong> ${bill.bill_no}</p>
        <p><strong>Customer:</strong> ${bill.customer_name}<br><strong>Phone:</strong> ${bill.customer_phone}</p>
        <table>
          <thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="total">
          <p>Subtotal: Rs. ${downloadSubtotal.toFixed(2)}</p>
          ${downloadDiscount > 0 ? `<p>Discount: -Rs. ${downloadDiscount.toFixed(2)}</p>` : ''}
          <p><strong>Total: Rs. ${downloadTotal.toFixed(2)}</strong></p>
        </div>
        ${bill.upi_id ? `<p><strong>UPI:</strong> ${bill.upi_id}</p>` : ''}
        ${bill.pickup_address ? `<p><strong>Pickup:</strong> ${bill.pickup_address} · ${bill.pickup_time ?? ''}</p>` : ''}
        <div class="footer">Thank you for shopping with us</div>
      </body>
      </html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${bill.bill_no}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('Bill downloaded');
  }

  if (!bill) return <div className="p-10 text-center">Loading...</div>;

  return (
    <div id="bill-sheet" className="max-w-md mx-auto">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{bill.bill_no}</h1>
        {bill.status !== 'paid' && (
          <button
            type="button"
            onClick={() => setEditing((current) => !current)}
            className="rounded-lg border border-blue-600 px-3 py-2 text-sm font-bold text-blue-700"
          >
            {editing ? 'Cancel Edit' : 'Edit Bill'}
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl p-6 shadow">
        <div className="mb-4 border-b pb-3 text-center">
          <p className="text-lg font-bold">{bill.shops?.name || 'Apna Kirana'}</p>
          {bill.shops?.address && (
            <p className="text-xs text-gray-500">{bill.shops.address}</p>
          )}
          {(bill.shops?.owner_phone || bill.shops?.whatsapp_number) && (
            <p className="text-xs text-gray-500">
              📞 {bill.shops.owner_phone || bill.shops.whatsapp_number}
            </p>
          )}
        </div>
        <div className="mb-3 text-xs text-gray-600">
          <p className="font-semibold text-gray-900">{bill.customer_name}</p>
          <p>📱 {bill.customer_phone}</p>
        </div>

        {editing ? (
          <div className="mb-4 space-y-3">
            {items.map((item) => (
              <div key={item.id} className="grid grid-cols-[1fr_70px_80px_28px] items-end gap-2 border-b pb-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{item.product_name}</p>
                  <p className="text-xs text-gray-500">{item.unit}</p>
                </div>
                <label className="text-xs text-gray-500">
                  Qty
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={item.qty}
                    onChange={(event) => updateItem(item.id, 'qty', Number(event.target.value))}
                    className="mt-1 w-full rounded border p-2"
                  />
                </label>
                <label className="text-xs text-gray-500">
                  Rate
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    onChange={(event) => updateItem(item.id, 'rate', Number(event.target.value))}
                    className="mt-1 w-full rounded border p-2"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}
                  className="mb-2 text-red-600"
                  aria-label={`Remove ${item.product_name}`}
                >
                  ✕
                </button>
              </div>
            ))}

            <input
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
              placeholder="Add another product..."
              className="w-full rounded-lg border p-2 text-sm"
            />
            {productSearch.trim() && (
              <div className="max-h-32 space-y-1 overflow-y-auto">
                {products
                  .filter((product) =>
                    product.name.toLowerCase().includes(productSearch.trim().toLowerCase()),
                  )
                  .slice(0, 8)
                  .map((product) => (
                    <button
                      type="button"
                      key={product.id}
                      onClick={() => {
                        addProduct(product);
                        setProductSearch('');
                      }}
                      className="flex w-full justify-between rounded border px-2 py-2 text-left text-xs"
                    >
                      <span>{product.name}</span>
                      <strong>₹{product.price_per_unit}/{product.unit}</strong>
                    </button>
                  ))}
              </div>
            )}

            <label className="block text-sm text-gray-600">
              Discount ₹
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountInput}
                onChange={(event) => setDiscountInput(Number(event.target.value))}
                className="mt-1 w-full rounded-lg border p-2"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-1 mb-4">
            {items.map((i) => (
              <div key={i.id} className="flex justify-between text-sm">
                <span>{i.product_name} × {i.qty} {i.unit}</span>
                <span>₹{i.amount}</span>
              </div>
            ))}
          </div>
        )}

        <div className="border-t pt-2 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>₹{editing ? subtotal.toFixed(2) : bill.subtotal}</span>
          </div>
          {(editing ? discountInput : Number(bill.discount)) > 0 && (
            <div className="flex justify-between text-red-600">
              <span>Discount</span>
              <span>-₹{editing ? discountInput : bill.discount}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base mt-1">
            <span>Total</span>
            <span>₹{editing ? previewTotal.toFixed(2) : bill.total}</span>
          </div>
        </div>

        <div className="text-xs text-gray-500 mt-4">
          UPI: {bill.upi_id}
          <br />
          Pickup: {bill.pickup_address} · {bill.pickup_time}
        </div>
      </div>

      {editing && (
        <button
          type="button"
          onClick={() => void saveBillEdit()}
          disabled={saving}
          className="mt-4 w-full rounded-lg bg-blue-600 py-3 font-bold text-white disabled:opacity-50"
        >
          {saving ? 'Saving bill...' : 'Save Bill Changes'}
        </button>
      )}

      <button
        type="button"
        onClick={() => window.print()}
        className="mt-3 w-full rounded-lg border border-gray-300 bg-white py-3 font-bold text-gray-700"
      >
        🖨️ Print / Save as PDF
      </button>

      <button
        type="button"
        onClick={downloadBill}
        className="mt-2 w-full rounded-lg border border-green-600 bg-green-50 py-3 font-bold text-green-700"
      >
        ⬇️ Download Bill
      </button>

      <button
        onClick={handleSend}
        disabled={bill.wa_to_customer_sent}
        className="w-full mt-4 bg-green-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
      >
        {bill.wa_to_customer_sent ? '✅ Bill Sent' : '📱 Send on WhatsApp'}
      </button>

      {bill.status === 'unpaid' && (
        <button
          onClick={handleMarkPaid}
          className="w-full mt-2 bg-blue-600 text-white py-3 rounded-lg font-semibold"
        >
          💰 Mark as Paid
        </button>
      )}

      {bill.status === 'paid' && (
        <p className="text-center text-green-600 font-medium mt-3">✅ Paid</p>
      )}
    </div>
  );
}