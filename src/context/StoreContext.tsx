import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CartItem, Category, Drink, DrinkCustomisation, StoreSettings, User } from '../types';
import { buildCartItemId, calculateCustomisedPrice } from '../utils/boba';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  currentPath: string;
  navigate: (path: string) => void;
  user: User | null;
  token: string | null;
  setSession: (user: User, token: string) => void;
  clearSession: () => void;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  cart: CartItem[];
  addToCart: (drink: Drink, customisation: DrinkCustomisation, quantity?: number) => void;
  updateCartItemCustomisation: (oldCartItemId: string, drink: Drink, customisation: DrinkCustomisation, quantity: number) => void;
  updateCartQuantity: (cartItemId: string, quantity: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  customiserTarget: { drink: Drink; editingCartItem?: CartItem } | null;
  openCustomiser: (drink: Drink, editingCartItem?: CartItem) => void;
  closeCustomiser: () => void;
  favouriteIds: number[];
  toggleFavourite: (drinkId: number) => Promise<void>;
  categories: Category[];
  settings: StoreSettings;
  refreshSettings: () => Promise<void>;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
}

const DEFAULT_SETTINGS: StoreSettings = {
  codEnabled: true,
  nairobiDeliveryFeeKsh: 200,
  upcountryDeliveryFeeKsh: 400,
  pickupFeeKsh: 0,
  freeDeliveryThresholdKsh: 2000,
  mpesaMode: 'sandbox',
  cardMode: 'sandbox',
};

const CART_STORAGE_KEY = 'boba_bloom_cart_v1';
const FAV_STORAGE_KEY = 'boba_bloom_favs_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname + window.location.search);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [favouriteIds, setFavouriteIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as number[]) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [customiserTarget, setCustomiserTarget] = useState<{ drink: Drink; editingCartItem?: CartItem } | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4000);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    if (normalized !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', normalized);
      setCurrentPath(normalized);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setIsSearchOpen(false);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init?: RequestInit): Promise<T> => {
      const headers = new Headers(init?.headers || {});
      if (!headers.has('Content-Type') && init?.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const refreshSettings = useCallback(async () => {
    try {
      const data = await fetch('/api/store/settings').then((r) => r.json());
      setSettings(data as StoreSettings);
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d: { categories?: Category[] }) => setCategories(d.categories || []))
      .catch(() => {});
    refreshSettings();
  }, [refreshSettings]);

  const setSession = useCallback((nextUser: User, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setToken(null);
  }, []);

  useEffect(() => {
    if (!token || !user || user.role !== 'customer') return;
    apiFetch<{ drinks: Drink[] }>('/api/account/favourites')
      .then((res) => setFavouriteIds(res.drinks.map((d) => d.id)))
      .catch(() => {});
  }, [token, user, apiFetch]);

  const openCustomiser = useCallback((drink: Drink, editingCartItem?: CartItem) => {
    setCustomiserTarget({ drink, editingCartItem });
  }, []);

  const closeCustomiser = useCallback(() => {
    setCustomiserTarget(null);
  }, []);

  const addToCart = useCallback(
    (drink: Drink, customisation: DrinkCustomisation, quantity = 1) => {
      if (drink.stockQuantity <= 0) {
        showToast(`${drink.name} is sold out right now.`, 'error');
        return;
      }
      const cartItemId = buildCartItemId(drink.id, customisation);
      const unitPriceKsh = calculateCustomisedPrice(drink.priceKsh, drink.largeUpchargeKsh, customisation);
      setCart((prev) => {
        const existing = prev.find((i) => i.cartItemId === cartItemId);
        if (existing) {
          return prev.map((i) =>
            i.cartItemId === cartItemId
              ? { ...i, quantity: Math.min(drink.stockQuantity, i.quantity + quantity) }
              : i
          );
        }
        return [
          ...prev,
          {
            cartItemId,
            drinkId: drink.id,
            slug: drink.slug,
            name: drink.name,
            imageUrl: drink.imageUrl,
            basePriceKsh: drink.priceKsh,
            largeUpchargeKsh: drink.largeUpchargeKsh,
            stockQuantity: drink.stockQuantity,
            quantity,
            customisation,
            unitPriceKsh,
          },
        ];
      });
      showToast(`Added ${drink.name} (${customisation.size}) to your bag!`, 'success');
      setIsCartOpen(true);
    },
    [showToast]
  );

  const updateCartItemCustomisation = useCallback(
    (oldCartItemId: string, drink: Drink, customisation: DrinkCustomisation, quantity: number) => {
      const nextCartItemId = buildCartItemId(drink.id, customisation);
      const unitPriceKsh = calculateCustomisedPrice(drink.priceKsh, drink.largeUpchargeKsh, customisation);
      setCart((prev) =>
        prev.map((item) =>
          item.cartItemId === oldCartItemId
            ? {
                ...item,
                cartItemId: nextCartItemId,
                customisation,
                unitPriceKsh,
                quantity,
              }
            : item
        )
      );
      showToast(`Updated ${drink.name} customisation.`, 'success');
    },
    [showToast]
  );

  const updateCartQuantity = useCallback((cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.cartItemId === cartItemId ? { ...i, quantity: Math.min(i.stockQuantity || 50, quantity) } : i
      )
    );
  }, []);

  const removeFromCart = useCallback((cartItemId: string) => {
    setCart((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleFavourite = useCallback(
    async (drinkId: number) => {
      const exists = favouriteIds.includes(drinkId);
      if (token && user) {
        try {
          if (exists) {
            await apiFetch(`/api/account/favourites/${drinkId}`, { method: 'DELETE' });
            setFavouriteIds((prev) => prev.filter((id) => id !== drinkId));
            showToast('Removed from favourite drinks.', 'info');
          } else {
            await apiFetch(`/api/account/favourites/${drinkId}`, { method: 'POST' });
            setFavouriteIds((prev) => [...prev, drinkId]);
            showToast('Saved to favourite drinks!', 'success');
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to update favourites.', 'error');
        }
        return;
      }

      const next = exists ? favouriteIds.filter((id) => id !== drinkId) : [...favouriteIds, drinkId];
      setFavouriteIds(next);
      try {
        localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast(exists ? 'Removed from favourites.' : 'Saved to favourites!', 'info');
    },
    [favouriteIds, token, user, apiFetch, showToast]
  );

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce((acc, item) => acc + item.unitPriceKsh * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        currentPath,
        navigate,
        user,
        token,
        setSession,
        clearSession,
        apiFetch,
        cart,
        addToCart,
        updateCartItemCustomisation,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        setIsCartOpen,
        isSearchOpen,
        setIsSearchOpen,
        customiserTarget,
        openCustomiser,
        closeCustomiser,
        favouriteIds,
        toggleFavourite,
        categories,
        settings,
        refreshSettings,
        toast,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
