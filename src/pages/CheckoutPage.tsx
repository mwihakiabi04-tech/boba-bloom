import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  MapPin,
  ShieldCheck,
  Smartphone,
  Tag,
  Truck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { DeliveryOption, Order, PaymentMethod } from '../types';
import { buildCustomisationSummary, formatKsh, KENYAN_COUNTIES } from '../utils/boba';
import { DrinkImage } from '../components/ProductCard';

export function CheckoutPage() {
  const { cart, cartSubtotal, clearCart, user, apiFetch, settings, navigate, showToast } = useStore();

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '+254');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('nairobi');
  const [county, setCounty] = useState('Nairobi');
  const [townEstate, setTownEstate] = useState('Westlands');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mpesa');
  const [mpesaPhone, setMpesaPhone] = useState(user?.phone || '+254');

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountKsh: number; percent: number } | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  // Payment verification flow state
  const [mpesaSession, setMpesaSession] = useState<{
    checkoutRequestId: string;
    isSandbox: boolean;
    message: string;
  } | null>(null);
  const [cardSession, setCardSession] = useState<{
    reference: string;
    isSandbox: boolean;
    provider: string;
  } | null>(null);
  const [verifyingPay, setVerifyingPay] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => (prev === '+254' || !prev ? user.phone || '+254' : prev));
      setMpesaPhone((prev) => (prev === '+254' || !prev ? user.phone || '+254' : prev));
    }
  }, [user]);

  useEffect(() => {
    if (deliveryOption === 'nairobi') {
      setCounty('Nairobi');
    }
  }, [deliveryOption]);

  // Poll order status when live Daraja STK push is pending
  useEffect(() => {
    if (!placedOrder || !mpesaSession || mpesaSession.isSandbox || placedOrder.paymentStatus === 'paid') {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const res = await apiFetch<{ order: Order }>(
          `/api/orders/${encodeURIComponent(placedOrder.orderNumber)}?email=${encodeURIComponent(placedOrder.customerEmail)}`
        );
        if (res.order.paymentStatus !== placedOrder.paymentStatus) {
          setPlacedOrder(res.order);
        }
      } catch {
        // ignore polling blip
      }
    }, 3500);
    return () => window.clearInterval(timer);
  }, [placedOrder, mpesaSession, apiFetch]);

  const discountKsh = appliedPromo ? appliedPromo.discountKsh : 0;
  const afterDiscount = Math.max(0, cartSubtotal - discountKsh);
  const deliveryFeeKsh =
    deliveryOption === 'pickup'
      ? settings.pickupFeeKsh
      : deliveryOption === 'nairobi'
      ? afterDiscount >= settings.freeDeliveryThresholdKsh
        ? 0
        : settings.nairobiDeliveryFeeKsh
      : settings.upcountryDeliveryFeeKsh;
  const grandTotalKsh = afterDiscount + deliveryFeeKsh;

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    setPromoLoading(true);
    try {
      const res = await apiFetch<{ code: string; discountPercent: number; discountKsh: number }>(
        '/api/discounts/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code: promoInput.trim(), subtotalKsh: cartSubtotal }),
        }
      );
      setAppliedPromo({ code: res.code, percent: res.discountPercent, discountKsh: res.discountKsh });
      showToast(`Applied ${res.code} (${res.discountPercent}% off)!`, 'success');
    } catch (err) {
      setAppliedPromo(null);
      showToast(err instanceof Error ? err.message : 'Invalid promo code.', 'error');
    } finally {
      setPromoLoading(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setPlacing(true);
    try {
      const payload = {
        customerName,
        customerEmail,
        customerPhone,
        county: deliveryOption === 'pickup' ? 'Nairobi' : county,
        townEstate: deliveryOption === 'pickup' ? 'Westlands Café Pickup' : townEstate,
        deliveryAddress:
          deliveryOption === 'pickup' ? 'Boba Bloom Café, Westlands Square' : deliveryAddress,
        deliveryInstructions,
        deliveryOption,
        discountCode: appliedPromo?.code || undefined,
        paymentMethod,
        items: cart.map((c) => ({
          drinkId: c.drinkId,
          quantity: c.quantity,
          customisation: c.customisation,
        })),
      };

      const { order } = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setPlacedOrder(order);
      clearCart();

      if (paymentMethod === 'mpesa') {
        const stk = await apiFetch<{
          checkoutRequestId: string;
          isSandbox: boolean;
          message: string;
        }>('/api/payments/mpesa/stkpush', {
          method: 'POST',
          body: JSON.stringify({
            orderNumber: order.orderNumber,
            phone: mpesaPhone || customerPhone,
          }),
        });
        setMpesaSession(stk);
      } else if (paymentMethod === 'card') {
        const card = await apiFetch<{
          reference: string;
          isSandbox: boolean;
          provider: string;
        }>('/api/payments/card/initiate', {
          method: 'POST',
          body: JSON.stringify({ orderNumber: order.orderNumber }),
        });
        setCardSession(card);
      } else {
        showToast(`Order ${order.orderNumber} received! Pay on delivery or pickup.`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not complete checkout.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  const handleMpesaSandboxAction = async (approve: boolean) => {
    if (!mpesaSession || !placedOrder) return;
    setVerifyingPay(true);
    try {
      const res = await apiFetch<{ status: string; receipt?: string; message: string }>(
        '/api/payments/mpesa/sandbox-confirm',
        {
          method: 'POST',
          body: JSON.stringify({ checkoutRequestId: mpesaSession.checkoutRequestId, approve }),
        }
      );
      const refreshed = await apiFetch<{ order: Order }>(
        `/api/orders/${encodeURIComponent(placedOrder.orderNumber)}?email=${encodeURIComponent(placedOrder.customerEmail)}`
      );
      setPlacedOrder(refreshed.order);
      showToast(res.message, res.status === 'paid' ? 'success' : 'error');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed.', 'error');
    } finally {
      setVerifyingPay(false);
    }
  };

  const handleCardVerify = async (approve: boolean) => {
    if (!cardSession || !placedOrder) return;
    setVerifyingPay(true);
    try {
      const res = await apiFetch<{ status: string; message: string }>('/api/payments/card/verify', {
        method: 'POST',
        body: JSON.stringify({ reference: cardSession.reference, approve }),
      });
      const refreshed = await apiFetch<{ order: Order }>(
        `/api/orders/${encodeURIComponent(placedOrder.orderNumber)}?email=${encodeURIComponent(placedOrder.customerEmail)}`
      );
      setPlacedOrder(refreshed.order);
      showToast(res.message, res.status === 'paid' ? 'success' : 'error');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Card authorization failed.', 'error');
    } finally {
      setVerifyingPay(false);
    }
  };

  if (placedOrder) {
    const isPaid = placedOrder.paymentStatus === 'paid';
    const isFailed = placedOrder.paymentStatus === 'failed';

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white rounded-3xl border border-[#36241C]/10 p-6 sm:p-10 space-y-6">
          <div className="flex items-start gap-4">
            {isFailed ? (
              <XCircle className="w-10 h-10 text-[#D9657A] shrink-0" />
            ) : (
              <CheckCircle2 className="w-10 h-10 text-[#587354] shrink-0" />
            )}
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-[#70584D] font-semibold">
                Order #{placedOrder.orderNumber}
              </p>
              <h1 className="font-serif text-3xl font-bold text-[#36241C] mt-1">
                {isPaid
                  ? 'Payment Confirmed — Brewing Your Drinks!'
                  : placedOrder.paymentMethod === 'cod'
                  ? 'Order Confirmed — Pay on Delivery'
                  : isFailed
                  ? 'Payment Cancelled'
                  : 'Complete Your Payment'}
              </h1>
              <p className="text-sm text-[#70584D] mt-1">
                {placedOrder.deliveryOption === 'pickup'
                  ? 'Pickup at Boba Bloom Café, Westlands Square, Nairobi.'
                  : `Delivering to ${placedOrder.townEstate}, ${placedOrder.county}.`}
              </p>
            </div>
          </div>

          {/* M-Pesa Payment Verification Panel */}
          {placedOrder.paymentMethod === 'mpesa' && !isPaid && mpesaSession && (
            <div className="rounded-2xl bg-[#FAF5EE] border border-[#587354]/30 p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#36241C]">
                <Smartphone className="w-4 h-4 text-[#587354]" />
                <span>
                  M-Pesa STK Push ({mpesaSession.isSandbox ? 'Sandbox Simulator' : 'Live Daraja'})
                </span>
              </div>
              <p className="text-sm text-[#70584D]">{mpesaSession.message}</p>
              {mpesaSession.isSandbox ? (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={verifyingPay}
                    onClick={() => handleMpesaSandboxAction(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#587354] text-white text-sm font-semibold hover:bg-[#496245] disabled:opacity-50"
                  >
                    {verifyingPay ? 'Confirming...' : `Confirm M-Pesa Payment (${formatKsh(placedOrder.totalKsh)})`}
                  </button>
                  <button
                    type="button"
                    disabled={verifyingPay}
                    onClick={() => handleMpesaSandboxAction(false)}
                    className="px-4 py-2.5 rounded-xl border border-[#36241C]/15 text-sm font-medium text-[#70584D] hover:bg-white"
                  >
                    Simulate Cancel
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#587354] font-medium">
                  Waiting for Safaricom M-Pesa PIN confirmation on {mpesaPhone}...
                </p>
              )}
            </div>
          )}

          {/* Card Payment Verification Panel */}
          {placedOrder.paymentMethod === 'card' && !isPaid && cardSession && (
            <div className="rounded-2xl bg-[#FAF5EE] border border-[#36241C]/15 p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#36241C]">
                <CreditCard className="w-4 h-4 text-[#D9657A]" />
                <span>
                  Card Gateway ({cardSession.provider} · {cardSession.isSandbox ? 'Sandbox' : 'Live'})
                </span>
              </div>
              <p className="text-xs text-[#70584D]">Reference: {cardSession.reference}</p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={verifyingPay}
                  onClick={() => handleCardVerify(true)}
                  className="px-5 py-2.5 rounded-xl bg-[#36241C] text-white text-sm font-semibold hover:bg-[#587354] disabled:opacity-50"
                >
                  {verifyingPay ? 'Authorizing...' : `Authorize Card (${formatKsh(placedOrder.totalKsh)})`}
                </button>
                <button
                  type="button"
                  disabled={verifyingPay}
                  onClick={() => handleCardVerify(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#36241C]/15 text-sm font-medium text-[#70584D]"
                >
                  Cancel Card Payment
                </button>
              </div>
            </div>
          )}

          {/* Itemized Receipt */}
          <div className="border-t border-[#36241C]/10 pt-5 space-y-3">
            <h2 className="font-serif text-lg font-bold text-[#36241C]">Drinks Ordered</h2>
            {(placedOrder.items || []).map((item) => (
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
                <span className="text-sm font-semibold tabular-nums shrink-0">{formatKsh(item.lineTotalKsh)}</span>
              </div>
            ))}

            <div className="pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#70584D]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatKsh(placedOrder.subtotalKsh)}</span>
              </div>
              {placedOrder.discountKsh > 0 && (
                <div className="flex justify-between text-[#587354]">
                  <span>Discount ({placedOrder.discountCode})</span>
                  <span className="tabular-nums">-{formatKsh(placedOrder.discountKsh)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#70584D]">
                <span>Delivery</span>
                <span className="tabular-nums">
                  {placedOrder.deliveryFeeKsh === 0 ? 'Free' : formatKsh(placedOrder.deliveryFeeKsh)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#36241C] pt-2 border-t border-[#36241C]/10">
                <span>Total</span>
                <span className="tabular-nums">{formatKsh(placedOrder.totalKsh)}</span>
              </div>
              {placedOrder.mpesaReceipt && (
                <p className="text-xs text-[#587354] font-semibold pt-1">
                  Receipt Reference: {placedOrder.mpesaReceipt}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(`/track-order?order=${encodeURIComponent(placedOrder.orderNumber)}`)}
              className="px-5 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
            >
              Track Order Live
            </button>
            <button
              type="button"
              onClick={() => navigate('/menu')}
              className="px-5 py-2.5 rounded-xl border border-[#36241C]/20 text-sm font-medium text-[#36241C]"
            >
              Order More Drinks
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold text-[#36241C] mb-3">Your Drink Bag is Empty</h1>
        <p className="text-sm text-[#70584D] mb-6">
          Pick your favourite milk tea, fruit infusion, matcha, or specialty Kenyan coffee before checking out.
        </p>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="px-6 py-3 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
        >
          Explore 42-Drink Menu
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="mb-8">
        <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold mb-1">
          Kenyan Checkout
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C]">
          Complete Your Boba Order
        </h1>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Customer & Delivery & Payment */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Contact Info */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#36241C]/10 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#36241C]">1. Contact Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#70584D] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Wanjiku Kamau"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#70584D] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#70584D] mb-1.5">
                Kenyan Phone Number (+254)
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+254712345678"
                className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />
            </div>
          </div>

          {/* 2. Delivery Option */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#36241C]/10 space-y-5">
            <h2 className="font-serif text-xl font-bold text-[#36241C]">2. Delivery or Café Pickup</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: 'nairobi' as const,
                  title: 'Nairobi Rider',
                  sub:
                    afterDiscount >= settings.freeDeliveryThresholdKsh
                      ? 'FREE (Over threshold)'
                      : formatKsh(settings.nairobiDeliveryFeeKsh),
                  icon: Truck,
                },
                {
                  id: 'pickup' as const,
                  title: 'Westlands Pickup',
                  sub: 'Free · Ready in 10 mins',
                  icon: MapPin,
                },
                {
                  id: 'upcountry' as const,
                  title: 'Kenya Courier',
                  sub: formatKsh(settings.upcountryDeliveryFeeKsh),
                  icon: Truck,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = deliveryOption === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDeliveryOption(opt.id)}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-[#FAF5EE] border-[#36241C] shadow-xs'
                        : 'bg-white border-[#36241C]/12 hover:border-[#36241C]/35'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-2 ${active ? 'text-[#D9657A]' : 'text-[#70584D]'}`} />
                    <p className="text-sm font-semibold text-[#36241C]">{opt.title}</p>
                    <p className="text-xs text-[#70584D] tabular-nums mt-0.5">{opt.sub}</p>
                  </button>
                );
              })}
            </div>

            {deliveryOption === 'pickup' ? (
              <div className="p-4 rounded-2xl bg-[#F7E6D8]/60 text-sm text-[#36241C]">
                Collect your chilled drinks at <strong>Boba Bloom Café, Westlands Square, Nairobi</strong> (Mon–Fri 8 AM–9 PM, Sat–Sun 9 AM–10 PM).
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#70584D] mb-1.5">County</label>
                    <select
                      value={county}
                      onChange={(e) => setCounty(e.target.value)}
                      disabled={deliveryOption === 'nairobi'}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                    >
                      {KENYAN_COUNTIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#70584D] mb-1.5">
                      Estate / Town / Campus
                    </label>
                    <input
                      type="text"
                      required
                      value={townEstate}
                      onChange={(e) => setTownEstate(e.target.value)}
                      placeholder="e.g. Kilimani, Karen, Kileleshwa"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#70584D] mb-1.5">
                    Street, Building or Apartment
                  </label>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="e.g. Woodvale Grove, 3rd Floor Suite 4"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#70584D] mb-1.5">
                    Rider Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="Call at the gate, extra straws..."
                    className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Payment Method */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#36241C]/10 space-y-5">
            <h2 className="font-serif text-xl font-bold text-[#36241C]">3. Payment Method</h2>
            <div className="space-y-3">
              {[
                {
                  id: 'mpesa' as const,
                  title: 'M-Pesa STK Push',
                  sub: 'Instant Safaricom M-Pesa prompt directly to your phone',
                  icon: Smartphone,
                },
                {
                  id: 'card' as const,
                  title: 'Visa / Mastercard',
                  sub: `Secured via ${settings.cardMode === 'live' ? 'live gateway' : 'card gateway sandbox'}`,
                  icon: CreditCard,
                },
                ...(settings.codEnabled
                  ? [
                      {
                        id: 'cod' as const,
                        title: 'Cash on Delivery / Pay at Counter',
                        sub: 'Settle via cash or M-Pesa Till upon arrival',
                        icon: ShieldCheck,
                      },
                    ]
                  : []),
              ].map((m) => {
                const Icon = m.icon;
                const selected = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border text-left transition-all ${
                      selected
                        ? 'bg-[#FAF5EE] border-[#36241C] shadow-xs'
                        : 'bg-white border-[#36241C]/12 hover:border-[#36241C]/35'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${selected ? 'text-[#587354]' : 'text-[#70584D]'}`} />
                    <div>
                      <p className="text-sm font-semibold text-[#36241C]">{m.title}</p>
                      <p className="text-xs text-[#70584D]">{m.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'mpesa' && (
              <div>
                <label className="block text-xs font-semibold text-[#70584D] mb-1.5">
                  M-Pesa Phone Number for STK Prompt
                </label>
                <input
                  type="tel"
                  required
                  value={mpesaPhone}
                  onChange={(e) => setMpesaPhone(e.target.value)}
                  placeholder="+254712345678"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Bag Summary & Promo Code */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-7 border border-[#36241C]/10 lg:sticky lg:top-24 space-y-5">
          <h2 className="font-serif text-xl font-bold text-[#36241C]">Order Summary</h2>

          <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.cartItemId} className="flex gap-3 pb-3 border-b border-[#36241C]/8">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F7E6D8] shrink-0">
                  <DrinkImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#36241C] truncate">
                    {item.quantity}x {item.name}
                  </p>
                  <p className="text-[11px] text-[#70584D] leading-snug">
                    {buildCustomisationSummary(item.customisation)}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums shrink-0">
                  {formatKsh(item.unitPriceKsh * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Discount Code */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-4 h-4 text-[#70584D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promo code (e.g. BLOOM10)"
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm uppercase"
              />
            </div>
            <button
              type="button"
              disabled={promoLoading}
              onClick={handleApplyPromo}
              className="h-11 px-4 rounded-xl border border-[#36241C]/20 text-xs font-semibold text-[#36241C] hover:bg-[#FAF5EE]"
            >
              {promoLoading ? '...' : 'Apply'}
            </button>
          </div>

          <div className="space-y-2 text-sm pt-2 border-t border-[#36241C]/10">
            <div className="flex justify-between text-[#70584D]">
              <span>Drinks Subtotal</span>
              <span className="tabular-nums">{formatKsh(cartSubtotal)}</span>
            </div>
            {appliedPromo && (
              <div className="flex justify-between text-[#587354] font-medium">
                <span>Promo ({appliedPromo.code})</span>
                <span className="tabular-nums">-{formatKsh(appliedPromo.discountKsh)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#70584D]">
              <span>Delivery Fee</span>
              <span className="tabular-nums">{deliveryFeeKsh === 0 ? 'Free' : formatKsh(deliveryFeeKsh)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold text-[#36241C] pt-3 border-t border-[#36241C]/10">
              <span>Total</span>
              <span className="tabular-nums">{formatKsh(grandTotalKsh)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placing}
            className="w-full h-12 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] transition-colors disabled:opacity-50"
          >
            {placing ? 'Placing Order...' : `Pay & Place Order · ${formatKsh(grandTotalKsh)}`}
          </button>
        </div>
      </form>
    </div>
  );
}
