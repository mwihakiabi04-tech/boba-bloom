import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { DrinkCustomisation, ToppingName } from '../types';
import {
  calculateCustomisedPrice,
  formatKsh,
  getDefaultCustomisation,
  ICE_LEVELS,
  MILK_OPTIONS,
  SUGAR_LEVELS,
  TOPPING_OPTIONS,
} from '../utils/boba';
import { DrinkImage } from './ProductCard';

export function DrinkCustomiserModal() {
  const { customiserTarget, closeCustomiser, addToCart, updateCartItemCustomisation } = useStore();

  const [custom, setCustom] = useState<DrinkCustomisation | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!customiserTarget) {
      setCustom(null);
      return;
    }
    if (customiserTarget.editingCartItem) {
      setCustom(customiserTarget.editingCartItem.customisation);
      setQuantity(customiserTarget.editingCartItem.quantity);
    } else {
      setCustom(getDefaultCustomisation(customiserTarget.drink));
      setQuantity(1);
    }
  }, [customiserTarget]);

  if (!customiserTarget || !custom) return null;

  const { drink, editingCartItem } = customiserTarget;
  const unitPrice = calculateCustomisedPrice(drink.priceKsh, drink.largeUpchargeKsh, custom);
  const totalLinePrice = unitPrice * quantity;

  const toggleTopping = (name: ToppingName) => {
    setCustom((prev) => {
      if (!prev) return prev;
      const exists = prev.toppings.includes(name);
      return {
        ...prev,
        toppings: exists ? prev.toppings.filter((t) => t !== name) : [...prev.toppings, name],
      };
    });
  };

  const handleConfirm = () => {
    if (editingCartItem) {
      updateCartItemCustomisation(editingCartItem.cartItemId, drink, custom, quantity);
    } else {
      addToCart(drink, custom, quantity);
    }
    closeCustomiser();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-xs" onClick={closeCustomiser} />
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-[#FAF5EE] rounded-3xl shadow-2xl border border-[#36241C]/10 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-white border-b border-[#36241C]/8 flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#F7E6D8] shrink-0">
            <DrinkImage src={drink.imageUrl} alt={drink.name} className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-[#587354] font-semibold">
              {drink.categoryName} {drink.isCaffeineFree ? '· Caffeine-Free' : ''}
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#36241C] truncate">{drink.name}</h2>
            <p className="text-xs text-[#70584D] truncate">{drink.shortDescription}</p>
          </div>
          <button
            type="button"
            onClick={closeCustomiser}
            aria-label="Close customiser"
            className="p-2 rounded-full hover:bg-[#FAF5EE]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Options */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* 1. Size Selection */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">1. Choose Size</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { size: 'Regular' as const, label: 'Regular (500 ml)', sub: formatKsh(drink.priceKsh) },
                {
                  size: 'Large' as const,
                  label: 'Large (700 ml)',
                  sub: `+${formatKsh(drink.largeUpchargeKsh)} (${formatKsh(drink.priceKsh + drink.largeUpchargeKsh)})`,
                },
              ].map((opt) => (
                <button
                  key={opt.size}
                  type="button"
                  onClick={() => setCustom({ ...custom, size: opt.size })}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    custom.size === opt.size
                      ? 'bg-white border-[#36241C] shadow-xs'
                      : 'bg-white/60 border-[#36241C]/12 hover:bg-white'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#36241C]">{opt.label}</p>
                  <p className="text-xs text-[#70584D] tabular-nums mt-0.5">{opt.sub}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Sugar Level */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">2. Sweetness Level</p>
            <div className="grid grid-cols-5 gap-2">
              {SUGAR_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setCustom({ ...custom, sugarLevel: lvl })}
                  className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors tabular-nums ${
                    custom.sugarLevel === lvl
                      ? 'bg-[#36241C] text-white border-[#36241C]'
                      : 'bg-white text-[#36241C] border-[#36241C]/12 hover:border-[#36241C]/35'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Ice Level */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">3. Ice Level</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ICE_LEVELS.map((ice) => (
                <button
                  key={ice}
                  type="button"
                  onClick={() => setCustom({ ...custom, iceLevel: ice })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-colors ${
                    custom.iceLevel === ice
                      ? 'bg-[#587354] text-white border-[#587354]'
                      : 'bg-white text-[#36241C] border-[#36241C]/12 hover:border-[#587354]/40'
                  }`}
                >
                  {ice}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Milk Alternatives */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">4. Milk Base</p>
            <div className="grid grid-cols-2 gap-2.5">
              {MILK_OPTIONS.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setCustom({ ...custom, milkOption: m.name })}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs border transition-colors ${
                    custom.milkOption === m.name
                      ? 'bg-white border-[#36241C] font-semibold text-[#36241C]'
                      : 'bg-white/60 border-[#36241C]/12 text-[#70584D] hover:bg-white'
                  }`}
                >
                  <span>{m.name}</span>
                  <span className="tabular-nums">{m.upchargeKsh === 0 ? 'Included' : `+${formatKsh(m.upchargeKsh)}`}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 5. Toppings */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">
              5. Add Toppings (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TOPPING_OPTIONS.map((t) => {
                const selected = custom.toppings.includes(t.name);
                return (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => toggleTopping(t.name)}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                      selected
                        ? 'bg-[#F7E6D8]/70 border-[#D9657A] text-[#36241C]'
                        : 'bg-white border-[#36241C]/10 hover:border-[#36241C]/30'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold text-[#36241C] flex items-center gap-1.5">
                        {selected && <Check className="w-3.5 h-3.5 text-[#D9657A]" />}
                        <span>{t.name}</span>
                      </p>
                      <p className="text-[11px] text-[#70584D] truncate">{t.description}</p>
                    </div>
                    <span className="text-xs font-semibold tabular-nums shrink-0 text-[#36241C]">
                      +{formatKsh(t.priceKsh)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="p-5 bg-white border-t border-[#36241C]/10 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center border border-[#36241C]/15 rounded-xl bg-[#FAF5EE] h-11">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="w-10 h-full flex items-center justify-center hover:bg-[#F7E6D8] rounded-l-xl"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-9 text-center text-sm font-semibold tabular-nums">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(drink.stockQuantity || 20, q + 1))}
              aria-label="Increase quantity"
              className="w-10 h-full flex items-center justify-center hover:bg-[#F7E6D8] rounded-r-xl"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={drink.stockQuantity <= 0}
            onClick={handleConfirm}
            className="flex-1 min-w-[200px] h-11 px-6 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {editingCartItem ? 'Update Drink' : 'Add to Bag'} — <span className="tabular-nums">{formatKsh(totalLinePrice)}</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
