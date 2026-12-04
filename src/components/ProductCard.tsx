import React, { useState } from 'react';
import { Heart, ShoppingBag, SlidersHorizontal, Star } from 'lucide-react';
import type { Drink } from '../types';
import { calculateCustomisedPrice, formatKsh, getDefaultCustomisation } from '../utils/boba';
import { useStore } from '../context/StoreContext';

export function DrinkImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className={`flex flex-col items-center justify-center bg-[#F7E6D8] text-[#70584D] p-6 text-center ${className}`}>
        <span className="font-serif text-lg font-semibold text-[#36241C]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}

export function DrinkCard({ drink }: { drink: Drink }) {
  const { navigate, addToCart, openCustomiser, favouriteIds, toggleFavourite } = useStore();
  const isFav = favouriteIds.includes(drink.id);
  const outOfStock = drink.stockQuantity <= 0;
  const defaultCustom = getDefaultCustomisation(drink);
  const defaultTotal = calculateCustomisedPrice(drink.priceKsh, drink.largeUpchargeKsh, defaultCustom);

  return (
    <article className="group flex flex-col bg-white border border-[#36241C]/8 rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(54,36,28,0.08)]">
      <div className="relative aspect-[4/3] bg-[#F7E6D8]/50 overflow-hidden">
        <button
          type="button"
          onClick={() => navigate(`/drink/${drink.slug}`)}
          className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9657A]"
          aria-label={`View ${drink.name}`}
        >
          <DrinkImage
            src={drink.imageUrl}
            alt={`${drink.name} — Boba Bloom Nairobi`}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => toggleFavourite(drink.id)}
          aria-label={isFav ? `Remove ${drink.name} from favourites` : `Save ${drink.name} to favourites`}
          className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center text-[#36241C] hover:bg-white transition-colors shadow-xs"
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-[#D9657A] text-[#D9657A]' : 'text-[#36241C]/75'}`} />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#70584D] mb-1.5">
          <span>
            {drink.categoryName || 'Signature'} <span aria-hidden="true">·</span> Regular / Large
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-[#D9657A] text-[#D9657A]" />
            {drink.ratingAvg.toFixed(1)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate(`/drink/${drink.slug}`)}
          className="text-left font-serif text-xl font-semibold text-[#36241C] leading-snug hover:text-[#D9657A] transition-colors mb-1.5"
        >
          {drink.name}
        </button>

        <p className="text-sm text-[#70584D] line-clamp-2 leading-relaxed mb-4 flex-1">
          {drink.shortDescription}
        </p>

        <div className="pt-3.5 border-t border-[#36241C]/8 flex items-center justify-between gap-2">
          <div>
            <span className="text-[15px] font-semibold text-[#36241C] tabular-nums block">
              {formatKsh(drink.priceKsh)}
            </span>
            {defaultTotal > drink.priceKsh && (
              <span className="text-[11px] text-[#70584D] tabular-nums">
                {formatKsh(defaultTotal)} w/ toppings
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => openCustomiser(drink)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#36241C]/15 text-xs font-medium text-[#36241C] hover:bg-[#FAF5EE] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Customise</span>
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(drink, defaultCustom, 1)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                outOfStock
                  ? 'bg-[#E6DCD0] text-[#70584D] cursor-not-allowed'
                  : 'bg-[#36241C] text-[#FAF5EE] hover:bg-[#587354]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{outOfStock ? 'Sold Out' : 'Add'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
