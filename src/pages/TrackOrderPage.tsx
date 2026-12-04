import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';
import { formatKsh } from '../utils/boba';
import { DrinkImage } from '../components/ProductCard';

const STATUS_STEPS = [
  { key: 'pending', label: 'Order Received' },
  { key: 'preparing', label: 'Brewing & Shaking' },
  { key: 'ready', label: 'Sealed & Ready' },
  { key: 'dispatched', label: 'Out With Rider' },
  { key: 'delivered', label: 'Delivered' },
];

export function TrackOrderPage() {
  const { currentPath, apiFetch, user } = useStore();
  const params = new URLSearchParams(currentPath.split('?')[1] || '');
  const [orderNumber, setOrderNumber] = useState(params.get('order') || '');
  const [email, setEmail] = useState(user?.email || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const lookupOrder = async (num: string, mail: string) => {
    if (!num.trim()) return;
    setLoading(true);
    setError('');
    try {
      const qs = mail.trim() ? `?email=${encodeURIComponent(mail.trim())}` : '';
      const res = await apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(num.trim())}${qs}`);
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const pre = params.get('order');
    if (pre && (user || email)) {
      lookupOrder(pre, email);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupOrder(orderNumber, email);
  };

  const currentIdx = order ? STATUS_STEPS.findIndex((s) => s.key === order.orderStatus) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="text-center mb-8">
        <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold mb-2">
          Live Bar &amp; Rider Status
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C]">Track Your Drink Order</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 border border-[#36241C]/10 grid grid-cols-1 sm:grid-cols-12 gap-3 mb-8">
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
          placeholder="Order Number (e.g. BB-26A1B2C3)"
          className="sm:col-span-5 h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm uppercase"
        />
        <input
          type="email"
          required={!user}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Order Email Address"
          className="sm:col-span-5 h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-2 h-11 rounded-xl bg-[#36241C] text-[#FAF5EE] text-xs font-semibold hover:bg-[#587354] inline-flex items-center justify-center gap-1.5"
        >
          <Search className="w-4 h-4" />
          <span>{loading ? '...' : 'Track'}</span>
        </button>
      </form>

      {error && (
        <div className="rounded-2xl bg-[#F7E6D8] border border-[#D9657A]/30 p-4 text-sm text-[#36241C] mb-6">
          {error}
        </div>
      )}

      {order && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#36241C]/10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#36241C]/10">
            <div>
              <p className="font-serif text-2xl font-bold text-[#36241C]">Order #{order.orderNumber}</p>
              <p className="text-xs text-[#70584D] mt-0.5">
                {order.deliveryOption === 'pickup'
                  ? 'Westlands Café Pickup'
                  : `${order.townEstate}, ${order.county}`}{' '}
                · Payment: <strong className="uppercase">{order.paymentStatus}</strong>
              </p>
            </div>
            <span className="font-serif text-xl font-bold text-[#36241C] tabular-nums">
              {formatKsh(order.totalKsh)}
            </span>
          </div>

          {order.orderStatus === 'cancelled' ? (
            <div className="p-4 rounded-2xl bg-[#F7E6D8] text-sm font-semibold text-[#D9657A]">
              This order has been cancelled.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {STATUS_STEPS.map((st, idx) => {
                const done = idx <= currentIdx;
                return (
                  <div
                    key={st.key}
                    className={`p-3 rounded-2xl border text-center ${
                      done
                        ? 'bg-[#587354]/10 border-[#587354] text-[#36241C]'
                        : 'bg-[#FAF5EE]/60 border-[#36241C]/10 text-[#70584D]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-[#587354] mx-auto mb-1.5" />
                    ) : (
                      <Truck className="w-5 h-5 text-[#70584D]/40 mx-auto mb-1.5" />
                    )}
                    <p className="text-xs font-semibold">{st.label}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-3 pt-2">
            {(order.items || []).map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 py-2 border-b border-[#36241C]/6">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F7E6D8] shrink-0">
                    <DrinkImage src={item.drinkImage} alt={item.drinkName} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#36241C] truncate">
                      {item.quantity}x {item.drinkName}
                    </p>
                    <p className="text-xs text-[#70584D] truncate">{item.customisationSummary}</p>
                  </div>
                </div>
                <span className="text-sm font-semibold tabular-nums">{formatKsh(item.lineTotalKsh)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
