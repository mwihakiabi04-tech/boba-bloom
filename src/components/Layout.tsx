import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Instagram,
  MapPin,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildCustomisationSummary, formatKsh } from '../utils/boba';
import type { Drink } from '../types';
import { DrinkImage } from './ProductCard';
import { DrinkCustomiserModal } from './DrinkCustomiserModal';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    currentPath,
    navigate,
    user,
    cart,
    cartCount,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    openCustomiser,
    isCartOpen,
    setIsCartOpen,
    isSearchOpen,
    setIsSearchOpen,
    settings,
    toast,
    dismissToast,
  } = useStore();

  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Menu', path: '/menu' },
    { label: 'Seasonal', path: '/menu?seasonal=true' },
    { label: 'Our Café', path: '/about' },
    { label: 'Track Order', path: '/track-order' },
    { label: 'Contact', path: '/contact' },
  ];

  const freeThreshold = settings.freeDeliveryThresholdKsh || 2000;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotal);

  const handleEditCartItem = async (item: typeof cart[number]) => {
    try {
      const res = await fetch(`/api/drinks/${encodeURIComponent(item.slug)}`);
      const data = (await res.json()) as { drink?: Drink };
      if (data.drink) {
        setIsCartOpen(false);
        openCustomiser(data.drink, item);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF5EE] text-[#36241C]">
      {showAnnouncement && (
        <div className="bg-[#36241C] text-[#FAF5EE] text-xs py-2 px-4 flex items-center justify-center relative">
          <p className="text-center pr-6 truncate">
            Warm pearls brewed hourly in Westlands · Free Nairobi delivery over {formatKsh(freeThreshold)} · Code BLOOM10 for 10% off
          </p>
          <button
            type="button"
            onClick={() => setShowAnnouncement(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#FAF5EE]/75 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Clean 3-zone Top Navigation */}
      <header className="sticky top-0 z-40 bg-[#FAF5EE]/95 backdrop-blur-md border-b border-[#36241C]/8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-2 -ml-2 text-[#36241C] hover:bg-[#F7E6D8] rounded-xl"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="font-serif text-xl sm:text-2xl font-bold tracking-[0.04em] text-[#36241C] whitespace-nowrap shrink-0"
            >
              BOBA BLOOM
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#70584D]">
            {navItems.map((item) => {
              const active = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-[#36241C] border-[#D9657A]'
                      : 'border-transparent hover:text-[#36241C] hover:border-[#D9657A]/40'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search drinks"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-[#36241C] hover:bg-[#F7E6D8] transition-colors"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => navigate(user?.role === 'admin' ? '/admin' : '/account')}
              aria-label="Account"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-[#36241C] hover:bg-[#F7E6D8] transition-colors"
            >
              <UserIcon className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#36241C] text-[#FAF5EE] text-xs font-semibold hover:bg-[#587354] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Order Bag</span>
              <span className="tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Café Footer */}
      <footer className="bg-[#36241C] text-[#FAF5EE] mt-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 border-b border-white/10">
          <div>
            <p className="font-serif text-2xl font-bold tracking-[0.04em] mb-2">BOBA BLOOM</p>
            <p className="text-xs uppercase tracking-[0.14em] text-[#F7E6D8] mb-4">Sip Something Beautiful.</p>
            <p className="text-sm text-[#FAF5EE]/75 leading-relaxed mb-4">
              Handcrafted Taiwanese-inspired bubble tea, Uji matcha, and Kenyan AA specialty coffee brewed fresh daily in Nairobi.
            </p>
            <div className="flex items-center gap-2.5 text-sm text-[#FAF5EE]/85">
              <MapPin className="w-4 h-4 text-[#E47B8D] shrink-0" />
              <span>Westlands Square, Nairobi, Kenya</span>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#FAF5EE]/60 mb-4">Drink Menu</p>
            <ul className="space-y-2.5 text-sm text-[#FAF5EE]/85">
              <li><button type="button" onClick={() => navigate('/menu?category=milk-teas')} className="hover:text-white">Milk Teas</button></li>
              <li><button type="button" onClick={() => navigate('/menu?category=fruit-teas')} className="hover:text-white">Fruit Teas</button></li>
              <li><button type="button" onClick={() => navigate('/menu?category=matcha-collection')} className="hover:text-white">Matcha Collection</button></li>
              <li><button type="button" onClick={() => navigate('/menu?category=specialty-coffee')} className="hover:text-white">Specialty Coffee</button></li>
              <li><button type="button" onClick={() => navigate('/menu?category=signature-boba')} className="hover:text-white">Signature Boba</button></li>
              <li><button type="button" onClick={() => navigate('/menu?category=refreshers-smoothies')} className="hover:text-white">Refreshers &amp; Smoothies</button></li>
            </ul>
          </div>

          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#FAF5EE]/60 mb-4">Opening Hours &amp; Care</p>
            <div className="space-y-2 text-sm text-[#FAF5EE]/85 mb-5">
              <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#8AB075]" /> Mon–Fri: 8:00 AM – 9:00 PM</p>
              <p className="pl-6">Sat–Sun: 9:00 AM – 10:00 PM</p>
            </div>
            <ul className="space-y-2 text-sm text-[#FAF5EE]/85">
              <li><button type="button" onClick={() => navigate('/account')} className="hover:text-white">My Account &amp; Favourites</button></li>
              <li><button type="button" onClick={() => navigate('/track-order')} className="hover:text-white">Track Order</button></li>
              <li><button type="button" onClick={() => navigate('/admin')} className="hover:text-white">Café Admin Dashboard</button></li>
            </ul>
          </div>

          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#FAF5EE]/60 mb-4">Contact &amp; Payments</p>
            <p className="text-sm text-[#FAF5EE]/85 mb-1.5">hello@bobabloom.co.ke (Sample)</p>
            <p className="text-sm text-[#FAF5EE]/85 mb-4">+254 700 000 000 (Sample WhatsApp)</p>
            <a
              href="#instagram"
              onClick={(e) => {
                e.preventDefault();
                navigate('/about');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#F7E6D8] hover:text-white mb-4"
            >
              <Instagram className="w-4 h-4" /> <span>@bobabloom.ke</span>
            </a>
            <p className="text-xs text-[#FAF5EE]/60 leading-relaxed">
              M-Pesa STK Push (Daraja) · Visa &amp; Mastercard · Cash on Delivery · Westlands Counter Pickup
            </p>
          </div>
        </div>
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FAF5EE]/60">
          <p>© {new Date().getFullYear()} Boba Bloom Café Nairobi. All rights reserved.</p>
          <p>All prices in Kenyan Shillings (KSh).</p>
        </div>
      </footer>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-[#FAF5EE] h-full p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#36241C]/10">
                <span className="font-serif text-xl font-bold">BOBA BLOOM</span>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-2"><X className="w-5 h-5" /></button>
              </div>
              <nav className="mt-6 flex flex-col gap-4 text-base font-medium">
                {navItems.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      navigate(item.path);
                      setMobileMenuOpen(false);
                    }}
                    className="text-left py-1.5 text-[#36241C]"
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    navigate('/account');
                    setMobileMenuOpen(false);
                  }}
                  className="text-left py-1.5 text-[#70584D]"
                >
                  Account &amp; Favourites
                </button>
              </nav>
            </div>
            <button
              type="button"
              onClick={() => {
                navigate('/admin');
                setMobileMenuOpen(false);
              }}
              className="text-left text-xs text-[#70584D] pt-4 border-t border-[#36241C]/10"
            >
              Admin Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Slide-Over Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setIsCartOpen(false)} />
          <aside className="relative w-full max-w-md bg-[#FAF5EE] h-full flex flex-col shadow-2xl">
            <div className="px-6 py-5 border-b border-[#36241C]/10 flex items-center justify-between bg-white">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#36241C]">Your Drink Bag</h2>
                <p className="text-xs text-[#70584D] tabular-nums">{cartCount} drink{cartCount === 1 ? '' : 's'}</p>
              </div>
              <button type="button" onClick={() => setIsCartOpen(false)} aria-label="Close bag" className="p-2 rounded-xl hover:bg-[#FAF5EE]">
                <X className="w-5 h-5" />
              </button>
            </div>

            {cart.length > 0 && (
              <div className="px-6 py-3 bg-[#F7E6D8] text-xs text-[#36241C]">
                {remainingForFree === 0 ? (
                  <p className="font-semibold text-[#587354]">Unlocked free Nairobi delivery!</p>
                ) : (
                  <p>
                    Add <span className="font-semibold tabular-nums">{formatKsh(remainingForFree)}</span> more for free Nairobi delivery.
                  </p>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-[#70584D]/50 mb-3" />
                  <p className="font-serif text-xl font-semibold mb-1">Your bag is empty</p>
                  <p className="text-sm text-[#70584D] mb-6 max-w-xs">
                    Explore 42 handcrafted milk teas, fruit teas, matcha lattes, and Kenyan specialty coffees.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/menu');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-medium hover:bg-[#587354]"
                  >
                    Explore Menu
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.cartItemId} className="flex gap-4 pb-5 border-b border-[#36241C]/8">
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#F7E6D8] shrink-0">
                      <DrinkImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-[#36241C] truncate">{item.name}</p>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.cartItemId)}
                          aria-label={`Remove ${item.name}`}
                          className="text-[#70584D] hover:text-[#D9657A] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#70584D] leading-snug mt-0.5">
                        {buildCustomisationSummary(item.customisation)}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleEditCartItem(item)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#587354] hover:underline"
                      >
                        <SlidersHorizontal className="w-3 h-3" /> Edit Customisation
                      </button>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#36241C]/15 rounded-xl bg-white">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.cartItemId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="w-8 h-8 flex items-center justify-center hover:bg-[#FAF5EE]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-semibold tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.cartItemId, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="w-8 h-8 flex items-center justify-center hover:bg-[#FAF5EE]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold tabular-nums">
                          {formatKsh(item.unitPriceKsh * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-[#36241C]/10 bg-white space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#70584D]">Subtotal</span>
                  <span className="text-base font-semibold tabular-nums">{formatKsh(cartSubtotal)}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/menu');
                    }}
                    className="py-3 px-4 rounded-xl border border-[#36241C]/20 text-sm font-medium text-[#36241C] hover:bg-[#FAF5EE]"
                  >
                    Add More Drinks
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/checkout');
                    }}
                    className="py-3 px-4 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
                  >
                    Checkout
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Customiser Modal */}
      <DrinkCustomiserModal />

      {/* Search Overlay */}
      {isSearchOpen && <SearchOverlay onClose={() => setIsSearchOpen(false)} />}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl shadow-lg border flex items-center gap-3 text-sm bg-[#36241C] text-[#FAF5EE] ${
            toast.tone === 'error' ? 'border-[#D9657A]' : 'border-white/15'
          }`}
        >
          <CheckCircle2 className={`w-4 h-4 shrink-0 ${toast.tone === 'error' ? 'text-[#D9657A]' : 'text-[#8AB075]'}`} />
          <span className="flex-1">{toast.message}</span>
          <button type="button" onClick={dismissToast} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const { navigate, openCustomiser } = useStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const q = query.trim();
      if (!q) {
        setResults([]);
        return;
      }
      setLoading(true);
      fetch(`/api/drinks?search=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d: { drinks?: Drink[] }) => setResults(d.drinks || []))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const suggestions = ['Brown Sugar', 'Matcha', 'Strawberry', 'Passion Fruit', 'Latte', 'Oreo'];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-[#FAF5EE] rounded-3xl shadow-2xl border border-[#36241C]/10 overflow-hidden">
        <div className="p-4 border-b border-[#36241C]/10 flex items-center gap-3 bg-white">
          <Search className="w-5 h-5 text-[#70584D]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 42 drinks by flavour, tea base, or coffee..."
            className="flex-1 bg-transparent text-sm text-[#36241C] placeholder:text-[#70584D]/70 focus:outline-none"
          />
          <button type="button" onClick={onClose} aria-label="Close search" className="p-1.5 rounded-lg hover:bg-[#FAF5EE]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 max-h-[65vh] overflow-y-auto">
          {!query.trim() ? (
            <div>
              <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] mb-3">Trending Sips</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#F7E6D8] hover:bg-[#eed5c1] text-xs font-medium text-[#36241C]"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : loading ? (
            <p className="text-sm text-[#70584D] py-6 text-center">Searching menu...</p>
          ) : results.length === 0 ? (
            <div className="py-8 text-center">
              <p className="font-serif text-xl font-semibold mb-1">No drinks matched “{query}”</p>
              <p className="text-sm text-[#70584D] mb-4">Try Matcha, Brown Sugar, Taro, Passion, or Cold Brew.</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/menu');
                }}
                className="px-4 py-2 rounded-xl bg-[#36241C] text-white text-xs font-medium"
              >
                View All 42 Drinks
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {results.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center gap-4 p-2.5 rounded-2xl hover:bg-white border border-transparent hover:border-[#36241C]/10 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/drink/${d.slug}`);
                    }}
                    className="w-16 h-14 rounded-xl overflow-hidden bg-[#F7E6D8] shrink-0"
                  >
                    <DrinkImage src={d.imageUrl} alt={d.name} className="w-full h-full object-cover" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/drink/${d.slug}`);
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p className="text-sm font-semibold text-[#36241C] truncate">{d.name}</p>
                    <p className="text-xs text-[#70584D] truncate">{d.shortDescription}</p>
                  </button>
                  <span className="text-sm font-semibold tabular-nums shrink-0">{formatKsh(d.priceKsh)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openCustomiser(d);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#36241C] text-white text-xs font-medium shrink-0"
                  >
                    Customise
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
