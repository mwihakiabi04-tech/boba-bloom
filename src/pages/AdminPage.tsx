import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  CupSoda,
  LogOut,
  Package,
  Plus,
  Settings,
  Shield,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { DiscountCode, Drink, Order, StoreSettings, User } from '../types';
import { formatKsh } from '../utils/boba';
import { DrinkImage } from '../components/ProductCard';

interface AnalyticsData {
  totalSalesKsh: number;
  paidRevenueKsh: number;
  totalOrders: number;
  totalCustomers: number;
  lowStockDrinks: Drink[];
  bestSelling: Array<{ drinkId: number; drinkName: string; unitsSold: number; revenueKsh: number }>;
}

export function AdminPage() {
  const { user, token, setSession, clearSession, apiFetch, categories, settings, refreshSettings, showToast } =
    useStore();

  const [statusLoading, setStatusLoading] = useState(true);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [envPasscodeActive, setEnvPasscodeActive] = useState(false);

  // Claim / Login forms
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPasscode, setLoginPasscode] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard tabs
  const [tab, setTab] = useState<'overview' | 'drinks' | 'orders' | 'discounts' | 'settings'>('overview');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);

  // Drink editor modal / inline state
  const [editingDrink, setEditingDrink] = useState<Partial<Drink> | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingDrink, setSavingDrink] = useState(false);

  // Discount create state
  const [newCode, setNewCode] = useState('');
  const [newPercent, setNewPercent] = useState(10);
  const [newMinKsh, setNewMinKsh] = useState(0);

  // Store settings local copy
  const [localSettings, setLocalSettings] = useState<StoreSettings>(settings);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const checkAdminStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await apiFetch<{
        adminConfigured: boolean;
        envPasscodeActive: boolean;
        isAdminAuthenticated: boolean;
      }>('/api/admin/status');
      setAdminConfigured(res.adminConfigured);
      setEnvPasscodeActive(res.envPasscodeActive);
    } catch {
      // ignore
    } finally {
      setStatusLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    checkAdminStatus();
  }, [checkAdminStatus]);

  const loadDashboardData = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    try {
      const [an, dr, or, di] = await Promise.all([
        apiFetch<AnalyticsData>('/api/admin/analytics'),
        apiFetch<{ drinks: Drink[] }>('/api/drinks'),
        apiFetch<{ orders: Order[] }>('/api/admin/orders'),
        apiFetch<{ discounts: DiscountCode[] }>('/api/admin/discounts'),
      ]);
      setAnalytics(an);
      setDrinks(dr.drinks || []);
      setOrders(or.orders || []);
      setDiscounts(di.discounts || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load café dashboard.', 'error');
    }
  }, [token, user, apiFetch, showToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      const res = await apiFetch<{ user: User; token: string }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ fullName: claimName, email: claimEmail, password: claimPassword }),
      });
      setSession(res.user, res.token);
      setAdminConfigured(true);
      showToast('Admin workspace claimed and signed in!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim admin.', 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      const res = await apiFetch<{ user: User; token: string }>('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify(
          loginPasscode.trim()
            ? { passcode: loginPasscode.trim() }
            : { email: loginEmail, password: loginPassword }
        ),
      });
      setSession(res.user, res.token);
      showToast('Signed in to Boba Bloom Admin.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Admin sign-in failed.', 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingDrink) return;
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiFetch<{ imageUrl: string }>('/api/admin/upload-image', {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, dataUrl: String(reader.result || '') }),
        });
        setEditingDrink((prev) => (prev ? { ...prev, imageUrl: res.imageUrl } : prev));
        showToast('Drink image uploaded!', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDrink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDrink) return;
    setSavingDrink(true);
    try {
      if (editingDrink.id) {
        await apiFetch(`/api/admin/drinks/${editingDrink.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingDrink),
        });
        showToast('Drink updated.', 'success');
      } else {
        await apiFetch('/api/admin/drinks', {
          method: 'POST',
          body: JSON.stringify(editingDrink),
        });
        showToast('New drink added to menu!', 'success');
      }
      setEditingDrink(null);
      await loadDashboardData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save drink.', 'error');
    } finally {
      setSavingDrink(false);
    }
  };

  const handleDeleteDrink = async (id: number) => {
    try {
      await apiFetch(`/api/admin/drinks/${id}`, { method: 'DELETE' });
      showToast('Drink deleted.', 'info');
      await loadDashboardData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cannot delete drink.', 'error');
    }
  };

  const handleUpdateOrder = async (orderId: number, orderStatus: string, paymentStatus: string) => {
    try {
      await apiFetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ orderStatus, paymentStatus }),
      });
      showToast('Order updated.', 'success');
      await loadDashboardData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update order.', 'error');
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/discounts', {
        method: 'POST',
        body: JSON.stringify({ code: newCode, discountPercent: newPercent, minPurchaseKsh: newMinKsh }),
      });
      setNewCode('');
      showToast('Promo code created!', 'success');
      await loadDashboardData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create promo code.', 'error');
    }
  };

  const handleToggleDiscount = async (d: DiscountCode) => {
    try {
      await apiFetch(`/api/admin/discounts/${d.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !d.active }),
      });
      await loadDashboardData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to toggle promo.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          codEnabled: localSettings.codEnabled,
          nairobiDeliveryFeeKsh: localSettings.nairobiDeliveryFeeKsh,
          upcountryDeliveryFeeKsh: localSettings.upcountryDeliveryFeeKsh,
          freeDeliveryThresholdKsh: localSettings.freeDeliveryThresholdKsh,
        }),
      });
      await refreshSettings();
      showToast('Café delivery & payment settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    }
  };

  if (statusLoading) {
    return <div className="max-w-lg mx-auto px-4 py-20 text-center text-sm text-[#70584D]">Loading café admin...</div>;
  }

  if (!user || user.role !== 'admin' || !token) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl p-7 sm:p-8 border border-[#36241C]/10 space-y-5">
          <div className="text-center">
            <Shield className="w-8 h-8 text-[#D9657A] mx-auto mb-2" />
            <p className="text-xs uppercase tracking-[0.14em] text-[#587354] font-semibold">
              Protected Café Console
            </p>
            <h1 className="font-serif text-3xl font-bold text-[#36241C] mt-1">
              {adminConfigured ? 'Boba Bloom Admin Sign In' : 'Claim Café Admin'}
            </h1>
            <p className="text-xs text-[#70584D] mt-1">
              {adminConfigured
                ? 'Sign in with your administrator credentials to manage drinks, stock, orders, and promos.'
                : 'First-time setup: create the primary Boba Bloom Café administrator account.'}
            </p>
          </div>

          {!adminConfigured ? (
            <form onSubmit={handleClaimAdmin} className="space-y-3.5">
              <input
                type="text"
                required
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                placeholder="Manager Full Name"
                className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />
              <input
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder="Admin Email"
                className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="Strong Password (min 8 characters)"
                className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full h-11 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
              >
                {authSubmitting ? 'Setting Up...' : 'Claim Admin Workspace'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-3.5">
              {envPasscodeActive && (
                <div>
                  <label className="block text-xs font-semibold text-[#70584D] mb-1">
                    Admin Passcode (or sign in below)
                  </label>
                  <input
                    type="password"
                    value={loginPasscode}
                    onChange={(e) => setLoginPasscode(e.target.value)}
                    placeholder="ADMIN_PASSCODE"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                  />
                </div>
              )}
              {!loginPasscode && (
                <>
                  <input
                    type="email"
                    required={!loginPasscode}
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Admin Email"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                  />
                  <input
                    type="password"
                    required={!loginPasscode}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Admin Password"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                  />
                </>
              )}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full h-11 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
              >
                {authSubmitting ? 'Signing In...' : 'Enter Admin Dashboard'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#36241C]/10 mb-8">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#D9657A] font-semibold">Boba Bloom Operations</p>
          <h1 className="font-serif text-3xl font-bold text-[#36241C]">Café Management Console</h1>
          <p className="text-xs text-[#70584D] mt-0.5">Signed in as {user.fullName} ({user.email})</p>
        </div>
        <button
          type="button"
          onClick={clearSession}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#36241C]/15 text-xs font-semibold text-[#36241C] hover:bg-white self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-8">
        {[
          { id: 'overview' as const, label: 'Analytics', icon: BarChart3 },
          { id: 'drinks' as const, label: `Drink Menu (${drinks.length})`, icon: CupSoda },
          { id: 'orders' as const, label: `Orders (${orders.length})`, icon: Package },
          { id: 'discounts' as const, label: 'Promo Codes', icon: Tag },
          { id: 'settings' as const, label: 'Delivery & COD', icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                tab === t.id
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

      {/* 1. Analytics Overview */}
      {tab === 'overview' && analytics && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { label: 'Total Order Volume', value: formatKsh(analytics.totalSalesKsh) },
              { label: 'Paid Revenue (M-Pesa / Card)', value: formatKsh(analytics.paidRevenueKsh) },
              { label: 'Total Orders', value: String(analytics.totalOrders) },
              { label: 'Registered Customers', value: String(analytics.totalCustomers) },
            ].map((stat) => (
              <div key={stat.label} className="bg-white rounded-2xl p-6 border border-[#36241C]/10">
                <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] mb-2">{stat.label}</p>
                <p className="font-serif text-3xl font-bold text-[#36241C] tabular-nums">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-[#36241C]/10">
              <h2 className="font-serif text-xl font-bold text-[#36241C] mb-4">Top Selling Drinks</h2>
              {analytics.bestSelling.length === 0 ? (
                <p className="text-sm text-[#70584D]">No completed drink sales recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {analytics.bestSelling.map((b) => (
                    <div key={b.drinkId} className="flex items-center justify-between text-sm py-2 border-b border-[#36241C]/6">
                      <span className="font-semibold text-[#36241C]">{b.drinkName}</span>
                      <span className="text-xs text-[#70584D] tabular-nums">
                        {b.unitsSold} cups · {formatKsh(b.revenueKsh)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 border border-[#36241C]/10">
              <h2 className="font-serif text-xl font-bold text-[#36241C] mb-4">Low Stock Alerts (&le; 15 Cups)</h2>
              {analytics.lowStockDrinks.length === 0 ? (
                <p className="text-sm text-[#587354]">All 42+ drinks are well stocked.</p>
              ) : (
                <div className="space-y-3">
                  {analytics.lowStockDrinks.map((d) => (
                    <div key={d.id} className="flex items-center justify-between text-sm py-2 border-b border-[#36241C]/6">
                      <span className="font-semibold text-[#36241C]">{d.name}</span>
                      <span className="text-xs font-semibold text-[#D9657A] tabular-nums">
                        {d.stockQuantity} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Drink Menu CRUD */}
      {tab === 'drinks' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-serif text-2xl font-bold text-[#36241C]">Menu Catalogue</h2>
            <button
              type="button"
              onClick={() =>
                setEditingDrink({
                  name: '',
                  categoryId: categories[0]?.id || 1,
                  priceKsh: 550,
                  largeUpchargeKsh: 100,
                  shortDescription: '',
                  fullDescription: '',
                  stockQuantity: 45,
                  isBestseller: false,
                  isSeasonal: false,
                  isCaffeineFree: false,
                  imageUrl: '/src/assets/images/drink_brown_sugar_boba_1796368391989.jpg',
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-xs font-semibold hover:bg-[#587354]"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Drink</span>
            </button>
          </div>

          {editingDrink && (
            <form onSubmit={handleSaveDrink} className="bg-white rounded-3xl p-6 border border-[#36241C]/15 space-y-4">
              <h3 className="font-serif text-xl font-bold text-[#36241C]">
                {editingDrink.id ? `Edit: ${editingDrink.name}` : 'Create New Drink'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={editingDrink.name || ''}
                  onChange={(e) => setEditingDrink({ ...editingDrink, name: e.target.value })}
                  placeholder="Drink Name"
                  className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
                <select
                  value={editingDrink.categoryId || categories[0]?.id || 1}
                  onChange={(e) => setEditingDrink({ ...editingDrink, categoryId: Number(e.target.value) })}
                  className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    required
                    min={100}
                    value={editingDrink.priceKsh ?? 550}
                    onChange={(e) => setEditingDrink({ ...editingDrink, priceKsh: Number(e.target.value) })}
                    placeholder="Price KSh"
                    className="h-11 px-3 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={editingDrink.stockQuantity ?? 40}
                    onChange={(e) => setEditingDrink({ ...editingDrink, stockQuantity: Number(e.target.value) })}
                    placeholder="Stock"
                    className="h-11 px-3 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                  />
                </div>
              </div>

              <input
                type="text"
                required
                value={editingDrink.shortDescription || ''}
                onChange={(e) => setEditingDrink({ ...editingDrink, shortDescription: e.target.value })}
                placeholder="Short description"
                className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <input
                  type="text"
                  value={editingDrink.imageUrl || ''}
                  onChange={(e) => setEditingDrink({ ...editingDrink, imageUrl: e.target.value })}
                  placeholder="Image URL or upload file"
                  className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
                <label className="inline-flex items-center gap-2 px-4 h-11 rounded-xl border border-[#36241C]/20 bg-[#FAF5EE] text-xs font-semibold cursor-pointer hover:bg-[#F7E6D8]">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload PNG/JPG/WebP Image'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageFile} className="hidden" />
                </label>
              </div>

              <div className="flex flex-wrap gap-5 text-xs font-medium text-[#36241C]">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editingDrink.isBestseller)}
                    onChange={(e) => setEditingDrink({ ...editingDrink, isBestseller: e.target.checked })}
                  />
                  <span>Bestseller</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editingDrink.isSeasonal)}
                    onChange={(e) => setEditingDrink({ ...editingDrink, isSeasonal: e.target.checked })}
                  />
                  <span>Seasonal Drop</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editingDrink.isCaffeineFree)}
                    onChange={(e) => setEditingDrink({ ...editingDrink, isCaffeineFree: e.target.checked })}
                  />
                  <span>Caffeine-Free</span>
                </label>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={savingDrink}
                  className="px-5 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-xs font-semibold hover:bg-[#587354]"
                >
                  {savingDrink ? 'Saving...' : 'Save Drink'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingDrink(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#36241C]/15 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {drinks.map((d) => (
              <div key={d.id} className="bg-white rounded-2xl p-4 border border-[#36241C]/10 flex gap-3.5">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F7E6D8] shrink-0">
                  <DrinkImage src={d.imageUrl} alt={d.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-[#36241C] truncate">{d.name}</p>
                  <p className="text-xs text-[#70584D] truncate">{d.categoryName}</p>
                  <p className="text-xs font-semibold text-[#36241C] tabular-nums mt-1">
                    {formatKsh(d.priceKsh)} · Stock: {d.stockQuantity}
                  </p>
                  <div className="flex gap-3 mt-2">
                    <button
                      type="button"
                      onClick={() => setEditingDrink(d)}
                      className="text-xs font-semibold text-[#587354] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDrink(d.id)}
                      className="text-xs font-semibold text-[#D9657A] hover:underline inline-flex items-center gap-0.5"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Orders Management */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-sm text-[#70584D] border border-[#36241C]/10">
              No orders placed yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-white rounded-2xl p-5 border border-[#36241C]/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm text-[#36241C]">
                      #{ord.orderNumber} · {ord.customerName} ({ord.customerPhone})
                    </p>
                    <p className="text-xs text-[#70584D]">
                      {ord.deliveryOption === 'pickup' ? 'Westlands Pickup' : `${ord.townEstate}, ${ord.county}`} ·{' '}
                      {ord.paymentMethod.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm tabular-nums mr-2">{formatKsh(ord.totalKsh)}</span>
                    <select
                      value={ord.orderStatus}
                      onChange={(e) => handleUpdateOrder(ord.id, e.target.value, ord.paymentStatus)}
                      className="h-9 px-2.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-xs font-semibold"
                    >
                      {['pending', 'preparing', 'ready', 'dispatched', 'delivered', 'cancelled'].map((s) => (
                        <option key={s} value={s}>
                          Order: {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={ord.paymentStatus}
                      onChange={(e) => handleUpdateOrder(ord.id, ord.orderStatus, e.target.value)}
                      className="h-9 px-2.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-xs font-semibold"
                    >
                      {['pending', 'paid', 'failed', 'pending_cod'].map((p) => (
                        <option key={p} value={p}>
                          Pay: {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#36241C]/8 space-y-1">
                  {(ord.items || []).map((it) => (
                    <p key={it.id} className="text-xs text-[#70584D]">
                      <strong className="text-[#36241C]">
                        {it.quantity}x {it.drinkName}
                      </strong>{' '}
                      — {it.customisationSummary}
                    </p>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. Discount Codes */}
      {tab === 'discounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateDiscount} className="lg:col-span-5 bg-white rounded-3xl p-6 border border-[#36241C]/10 space-y-4 h-fit">
            <h2 className="font-serif text-xl font-bold text-[#36241C]">Create Promo Code</h2>
            <input
              type="text"
              required
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              placeholder="CODE (e.g. FRIDAY20)"
              className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm uppercase"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#70584D] mb-1">Discount %</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={newPercent}
                  onChange={(e) => setNewPercent(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#70584D] mb-1">Min Order (KSh)</label>
                <input
                  type="number"
                  min={0}
                  value={newMinKsh}
                  onChange={(e) => setNewMinKsh(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#36241C] text-[#FAF5EE] text-xs font-semibold hover:bg-[#587354]"
            >
              Add Promo Code
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {discounts.map((d) => (
              <div key={d.id} className="bg-white rounded-2xl p-5 border border-[#36241C]/10 flex items-center justify-between">
                <div>
                  <p className="font-mono text-sm font-bold text-[#36241C]">
                    {d.code} · {d.discountPercent}% OFF
                  </p>
                  <p className="text-xs text-[#70584D]">
                    Min purchase: {formatKsh(d.minPurchaseKsh)} · Used {d.usageCount} times
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleDiscount(d)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                    d.active ? 'bg-[#587354] text-white' : 'bg-[#FAF5EE] text-[#70584D] border border-[#36241C]/15'
                  }`}
                >
                  {d.active ? 'Active' : 'Paused'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Kenyan Delivery & COD Settings */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="max-w-xl bg-white rounded-3xl p-6 sm:p-8 border border-[#36241C]/10 space-y-5">
          <h2 className="font-serif text-xl font-bold text-[#36241C]">Kenyan Delivery &amp; Cash on Delivery</h2>
          <label className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF5EE] border border-[#36241C]/10 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#36241C]">Enable Cash on Delivery / Counter Pay</p>
              <p className="text-xs text-[#70584D]">Allow Nairobi customers to pay on delivery or pickup</p>
            </div>
            <input
              type="checkbox"
              checked={localSettings.codEnabled}
              onChange={(e) => setLocalSettings({ ...localSettings, codEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#587354]"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#70584D] mb-1">Nairobi Rider (KSh)</label>
              <input
                type="number"
                min={0}
                value={localSettings.nairobiDeliveryFeeKsh}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, nairobiDeliveryFeeKsh: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#70584D] mb-1">Upcountry (KSh)</label>
              <input
                type="number"
                min={0}
                value={localSettings.upcountryDeliveryFeeKsh}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, upcountryDeliveryFeeKsh: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#70584D] mb-1">Free Threshold (KSh)</label>
              <input
                type="number"
                min={0}
                value={localSettings.freeDeliveryThresholdKsh}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, freeDeliveryThresholdKsh: Number(e.target.value) })
                }
                className="w-full h-11 px-3 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
          >
            <Check className="w-4 h-4" />
            <span>Save Café Settings</span>
          </button>
        </form>
      )}
    </div>
  );
}
