import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';

type DashboardStats = {
  newOrders: number;
  totalBills: number;
  todaySales: number;
};

type DailySale = {
  sale_date: string;
  bill_count: number;
  total_sales: number;
};

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    newOrders: 0,
    totalBills: 0,
    todaySales: 0,
  });
  const [dailySales, setDailySales] = useState<DailySale[]>([]);
  const [lowStock, setLowStock] = useState<Array<{ id: string; name: string; stock_qty: number; low_stock_threshold: number; unit: string }>>([]);

  useEffect(() => {
    let active = true;

    async function loadStats() {
      const [
        { count: newOrders, error: orderError },
        { data: bills, error: billError },
        { data: history, error: historyError },
        { data: products, error: productsError },
      ] = await Promise.all([
          supabase
            .from('orders')
            .select('*', { count: 'exact', head: true })
            .eq('shop_id', SHOP_ID)
            .eq('status', 'new'),
          supabase
            .from('bills')
            .select('total, created_at')
            .eq('shop_id', SHOP_ID),
          supabase
            .from('daily_sales')
            .select('sale_date, bill_count, total_sales')
            .eq('shop_id', SHOP_ID)
            .order('sale_date', { ascending: false })
            .limit(31),
          supabase
            .from('products')
            .select('id, name, stock_qty, low_stock_threshold, unit')
            .eq('shop_id', SHOP_ID)
            .eq('is_active', true)
            .order('stock_qty'),
        ]);

      if (!active) return;
      if (orderError || billError || historyError || productsError) {
        toast.error(orderError?.message ?? billError?.message ?? historyError?.message ?? productsError?.message ?? 'Could not load stats');
        return;
      }

      const historyRows = (history ?? []) as DailySale[];
      const nowParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date());
      const todayPart = (type: 'year' | 'month' | 'day') =>
        nowParts.find((part) => part.type === type)?.value ?? '';
      const today = `${todayPart('year')}-${todayPart('month')}-${todayPart('day')}`;
      const todayRow = historyRows.find((row) => row.sale_date === today);
      const todaySales = todayRow ? Number(todayRow.total_sales) : 0;

      setStats({
        newOrders: newOrders ?? 0,
        totalBills: bills?.length ?? 0,
        todaySales,
      });
      setDailySales(historyRows);
      setLowStock((products ?? []).filter((product) => Number(product.stock_qty) <= Number(product.low_stock_threshold)));
    }

    loadStats();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/admin/orders"
          className="bg-white p-6 rounded-xl shadow hover:shadow-md"
        >
          <p className="text-sm text-gray-500">New Orders</p>
          <p className="text-3xl font-bold text-red-600">{stats.newOrders}</p>
        </Link>
        <div className="bg-white p-6 rounded-xl shadow">
          <p className="text-sm text-gray-500">Total Bills</p>
          <p className="text-3xl font-bold">{stats.totalBills}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow">
          <p className="text-sm text-gray-500">Today's Sales</p>
          <p className="text-3xl font-bold text-green-600">₹{stats.todaySales}</p>
        </div>
      </div>

      <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-amber-900">Low stock</h2>
          <Link to="/admin/products" className="text-sm font-semibold text-amber-800 underline">Manage products</Link>
        </div>
        {lowStock.length === 0 ? <p className="text-sm text-amber-800">All active products are above their low stock thresholds.</p> : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lowStock.map((product) => <li key={product.id} className="flex justify-between rounded-lg bg-white p-3 text-sm"><span className="font-medium">{product.name}</span><span className="font-bold text-red-700">{Number(product.stock_qty)} {product.unit} left</span></li>)}
          </ul>
        )}
      </section>

      <section className="mt-6 bg-white rounded-xl shadow overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <h2 className="font-bold text-lg">Daily Sales History</h2>
            <p className="text-xs text-gray-500">Saved automatically by bill date</p>
          </div>
          <span className="text-sm font-semibold text-green-700">
            7-day: ₹{dailySales.slice(0, 7).reduce((sum, row) => sum + Number(row.total_sales), 0).toFixed(2)}
          </span>
        </div>

        {dailySales.length === 0 ? (
          <p className="text-center text-gray-500 py-10">No sales history yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-5 py-3 text-left">Date</th>
                  <th className="px-5 py-3 text-left">Bills</th>
                  <th className="px-5 py-3 text-right">Sales</th>
                </tr>
              </thead>
              <tbody>
                {dailySales.map((row) => {
                  const [year, month, day] = row.sale_date.split('-');
                  return (
                    <tr key={row.sale_date} className="border-t">
                      <td className="px-5 py-3 font-semibold">
                        {day}/{month}/{year}
                      </td>
                      <td className="px-5 py-3 text-gray-600">{row.bill_count}</td>
                      <td className="px-5 py-3 text-right font-bold text-green-700">
                        ₹{Number(row.total_sales).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
