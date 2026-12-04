import React, { useEffect, useState } from 'react';
import { Heart, LogOut, Package, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Drink, Order, User } from '../types';
import { formatKsh } from '../utils/boba';
import { DrinkCard } from '../components/ProductCard';

export function AccountPage() {
  const { user, token, setSession, clearSession, apiFetch, navigate, showToast } = useStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+254');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<'orders' | 'favourites' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [favourites, setFavourites] = useState<Drink[]>([]);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  useEffect(() => {
    if (!token || !user) return;
    setEditName(user.fullName);
    setEditPhone(user.phone || '');
    apiFetch<{ orders: Order[] }>('/api/account/orders')
      .then((res) => setOrders(res.orders || []))
      .catch(() => {});
    apiFetch<{ drinks: Drink[] }>('/api/account/favourites')
      .then((res) => setFavourites(res.drinks || []))
      .catch(() => {});
  }, [token, user, apiFetch]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' ? { email, password } : { fullName, email, phone, password };
      const res = await apiFetch<{ user: User; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSession(res.user, res.token);
      showToast(`Welcome${mode === 'register' ? ' to Boba Bloom' : ' back'}, ${res.user.fullName}!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: User }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: editName, phone: editPhone }),
      });
      if (token) setSession(res.user, token);
      showToast('Profile saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    }
  };

  if (!user || !token) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl p-7 sm:p-8 border border-[#36241C]/10 space-y-6">
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.14em] text-[#D9657A] font-semibold mb-1">
              Boba Bloom Club
            </p>
            <h1 className="font-serif text-3xl font-bold text-[#36241C]">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h1>
            <p className="text-xs text-[#70584D] mt-1">
              Track your drinks, reorder favourites, and save delivery details.
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#FAF5EE] border border-[#36241C]/10">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-2 rounded-lg text-xs font-semibold ${
                mode === 'login' ? 'bg-white text-[#36241C] shadow-xs' : 'text-[#70584D]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-2 rounded-lg text-xs font-semibold ${
                mode === 'register' ? 'bg-white text-[#36241C] shadow-xs' : 'text-[#70584D]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {mode === 'register' && (
              <>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Kenyan phone (+2547...)"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
              </>
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] disabled:opacity-50"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#36241C]/10 mb-8">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#587354] font-semibold">My Boba Bloom Account</p>
          <h1 className="font-serif text-3xl font-bold text-[#36241C]">Karibu, {user.fullName}</h1>
          <p className="text-xs text-[#70584D] mt-0.5">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 rounded-xl bg-[#D9657A] text-white text-xs font-semibold"
            >
              Café Admin
            </button>
          )}
          <button
            type="button"
            onClick={clearSession}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#36241C]/15 text-xs font-semibold text-[#36241C] hover:bg-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-8">
        {[
          { id: 'orders' as const, label: `Order History (${orders.length})`, icon: Package },
          { id: 'favourites' as const, label: `Favourite Drinks (${favourites.length})`, icon: Heart },
          { id: 'profile' as const, label: 'Profile Settings', icon: UserIcon },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-[#36241C] text-[#FAF5EE]'
                  : 'bg-white border border-[#36241C]/10 text-[#36241C]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-[#36241C]/10">
              <p className="font-serif text-xl font-bold mb-2">No orders yet</p>
              <p className="text-sm text-[#70584D] mb-5">Your custom boba and coffee orders will appear here.</p>
              <button
                type="button"
                onClick={() => navigate('/menu')}
                className="px-5 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold"
              >
                Browse 42 Drinks
              </button>
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="bg-white rounded-2xl p-6 border border-[#36241C]/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#36241C]/8">
                  <div>
                    <p className="font-semibold text-sm text-[#36241C]">Order #{order.orderNumber}</p>
                    <p className="text-xs text-[#70584D]">
                      {new Date(order.createdAt).toLocaleDateString('en-KE', {
                        dateStyle: 'medium',
                      })}{' '}
                      · Status: <strong className="uppercase text-[#587354]">{order.orderStatus}</strong> · Payment:{' '}
                      <strong className="uppercase">{order.paymentStatus}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-base tabular-nums">{formatKsh(order.totalKsh)}</span>
                    <button
                      type="button"
                      onClick={() => navigate(`/track-order?order=${encodeURIComponent(order.orderNumber)}`)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#FAF5EE] border border-[#36241C]/15 text-xs font-semibold hover:bg-[#F7E6D8]"
                    >
                      Track
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  {(order.items || []).map((it) => (
                    <div key={it.id} className="flex justify-between gap-4 text-xs">
                      <div>
                        <span className="font-semibold text-[#36241C]">
                          {it.quantity}x {it.drinkName}
                        </span>
                        <span className="text-[#70584D] ml-2">{it.customisationSummary}</span>
                      </div>
                      <span className="tabular-nums font-medium">{formatKsh(it.lineTotalKsh)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'favourites' && (
        <div>
          {favourites.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-[#36241C]/10">
              <p className="font-serif text-xl font-bold mb-2">No saved favourites yet</p>
              <p className="text-sm text-[#70584D] mb-5">Tap the heart icon on any drink to keep it handy for quick reordering.</p>
              <button
                type="button"
                onClick={() => navigate('/menu')}
                className="px-5 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold"
              >
                Explore Menu
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {favourites.map((drink) => (
                <DrinkCard key={drink.id} drink={drink} />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-lg bg-white rounded-3xl p-6 sm:p-8 border border-[#36241C]/10 space-y-4">
          <h2 className="font-serif text-xl font-bold text-[#36241C]">Personal Details</h2>
          <div>
            <label className="block text-xs font-semibold text-[#70584D] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#70584D] mb-1.5">Kenyan Phone</label>
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
          >
            Save Changes
          </button>
        </form>
      )}
    </div>
  );
}
