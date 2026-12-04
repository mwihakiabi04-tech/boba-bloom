import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Heart, Minus, Plus, ShoppingBag, Star, Zap } from 'lucide-react';
import type { Drink, DrinkCustomisation, Review, ToppingName } from '../types';
import { useStore } from '../context/StoreContext';
import {
  calculateCustomisedPrice,
  formatKsh,
  getDefaultCustomisation,
  ICE_LEVELS,
  MILK_OPTIONS,
  SUGAR_LEVELS,
  TOPPING_OPTIONS,
} from '../utils/boba';
import { DrinkCard, DrinkImage } from '../components/ProductCard';

export function DrinkDetailPage({ slug }: { slug: string }) {
  const { navigate, user, apiFetch, addToCart, favouriteIds, toggleFavourite, showToast } = useStore();
  const [drink, setDrink] = useState<Drink | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(true);

  const [custom, setCustom] = useState<DrinkCustomisation | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Review form state
  const [revName, setRevName] = useState('');
  const [revLocation, setRevLocation] = useState('Nairobi');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/drinks/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Drink not found');
        return (await res.json()) as { drink: Drink; reviews: Review[]; related: Drink[] };
      })
      .then((data) => {
        setDrink(data.drink);
        setReviews(data.reviews || []);
        setRelated(data.related || []);
        setCustom(getDefaultCustomisation(data.drink));
        setQuantity(1);
      })
      .catch(() => {
        setDrink(null);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="aspect-[4/3] rounded-3xl bg-white/70 animate-pulse" />
          <div className="space-y-4">
            <div className="h-8 w-2/3 bg-white/70 rounded-xl animate-pulse" />
            <div className="h-24 bg-white/70 rounded-xl animate-pulse" />
            <div className="h-64 bg-white/70 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!drink || !custom) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold text-[#36241C] mb-3">Drink Not Found</h1>
        <p className="text-sm text-[#70584D] mb-6">This drink may have moved or sold out for the season.</p>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="px-6 py-3 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold"
        >
          Back to Menu
        </button>
      </div>
    );
  }

  const isFav = favouriteIds.includes(drink.id);
  const unitPrice = calculateCustomisedPrice(drink.priceKsh, drink.largeUpchargeKsh, custom);
  const totalPrice = unitPrice * quantity;
  const outOfStock = drink.stockQuantity <= 0;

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

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const payload = {
        authorName: user?.fullName || revName,
        location: revLocation,
        rating: revRating,
        title: revTitle,
        comment: revComment,
      };
      const res = await apiFetch<{ review: Review }>(`/api/drinks/${drink.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setReviews((prev) => [res.review, ...prev]);
      setRevTitle('');
      setRevComment('');
      showToast('Thank you for reviewing this drink!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate('/menu')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#70584D] hover:text-[#36241C] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Menu</span>
      </button>

      {/* Main Two-Column Product + Customiser View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
          <div className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-[#F7E6D8] border border-[#36241C]/10 shadow-sm">
            <DrinkImage src={drink.imageUrl} alt={drink.name} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => toggleFavourite(drink.id)}
              aria-label={isFav ? 'Remove from favourites' : 'Save to favourites'}
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/95 flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
            >
              <Heart className={`w-5 h-5 ${isFav ? 'fill-[#D9657A] text-[#D9657A]' : 'text-[#36241C]'}`} />
            </button>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-[#36241C]/8 space-y-3">
            <p className="text-xs uppercase tracking-[0.12em] text-[#587354] font-semibold">
              Tasting Notes &amp; Barista Craft
            </p>
            <p className="text-sm text-[#70584D] leading-relaxed">{drink.fullDescription}</p>
            {drink.notes.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {drink.notes.map((n) => (
                  <span
                    key={n}
                    className="px-3 py-1 rounded-xl bg-[#FAF5EE] border border-[#36241C]/10 text-xs font-medium text-[#36241C]"
                  >
                    {n}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Inline Drink Customisation Panel */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-[#36241C]/10 space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#D9657A]">
                {drink.categoryName} {drink.isCaffeineFree ? '· Caffeine-Free' : ''}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#36241C] tabular-nums">
                <Star className="w-4 h-4 fill-[#D9657A] text-[#D9657A]" />
                {drink.ratingAvg.toFixed(1)} ({reviews.length || drink.reviewCount} reviews)
              </span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C]">{drink.name}</h1>
            <p className="text-sm sm:text-base text-[#70584D] mt-2">{drink.shortDescription}</p>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-serif text-2xl font-bold text-[#36241C] tabular-nums">
                {formatKsh(unitPrice)}
              </span>
              <span className="text-xs text-[#70584D]">
                {outOfStock ? 'Sold out right now' : `${drink.stockQuantity} cups available today`}
              </span>
            </div>
          </div>

          {/* 1. Size */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">1. Size</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { size: 'Regular' as const, label: 'Regular (500 ml)', sub: formatKsh(drink.priceKsh) },
                {
                  size: 'Large' as const,
                  label: 'Large (700 ml)',
                  sub: `+${formatKsh(drink.largeUpchargeKsh)}`,
                },
              ].map((opt) => (
                <button
                  key={opt.size}
                  type="button"
                  onClick={() => setCustom({ ...custom, size: opt.size })}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    custom.size === opt.size
                      ? 'bg-[#FAF5EE] border-[#36241C] shadow-xs'
                      : 'bg-white border-[#36241C]/12 hover:border-[#36241C]/35'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#36241C]">{opt.label}</p>
                  <p className="text-xs text-[#70584D] tabular-nums mt-0.5">{opt.sub}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Sugar */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">2. Sugar Level</p>
            <div className="grid grid-cols-5 gap-2">
              {SUGAR_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setCustom({ ...custom, sugarLevel: lvl })}
                  className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors tabular-nums ${
                    custom.sugarLevel === lvl
                      ? 'bg-[#36241C] text-white border-[#36241C]'
                      : 'bg-[#FAF5EE]/60 text-[#36241C] border-[#36241C]/12 hover:bg-[#FAF5EE]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Ice */}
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
                      : 'bg-[#FAF5EE]/60 text-[#36241C] border-[#36241C]/12 hover:bg-[#FAF5EE]'
                  }`}
                >
                  {ice}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Milk */}
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-[#70584D] font-semibold mb-2.5">4. Milk Base</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MILK_OPTIONS.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setCustom({ ...custom, milkOption: m.name })}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-xs border transition-colors ${
                    custom.milkOption === m.name
                      ? 'bg-[#FAF5EE] border-[#36241C] font-semibold text-[#36241C]'
                      : 'bg-white border-[#36241C]/12 text-[#70584D] hover:bg-[#FAF5EE]/50'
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
              5. Toppings (Optional)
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
                        : 'bg-white border-[#36241C]/12 hover:border-[#36241C]/35'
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

          {/* Quantity & Actions */}
          <div className="pt-4 border-t border-[#36241C]/10 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center border border-[#36241C]/15 rounded-xl bg-[#FAF5EE] h-12">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-full flex items-center justify-center hover:bg-[#F7E6D8] rounded-l-xl"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(drink.stockQuantity || 20, q + 1))}
                aria-label="Increase quantity"
                className="w-11 h-full flex items-center justify-center hover:bg-[#F7E6D8] rounded-r-xl"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(drink, custom, quantity)}
              className="flex-1 min-w-[180px] h-12 px-6 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Add to Bag · {formatKsh(totalPrice)}</span>
            </button>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                addToCart(drink, custom, quantity);
                navigate('/checkout');
              }}
              className="h-12 px-5 rounded-xl bg-[#D9657A] text-white text-sm font-semibold hover:bg-[#c55368] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              <span>Order Now</span>
            </button>
          </div>
        </div>
      </div>

      {/* Customer Reviews + Write Review */}
      <section className="mt-16 pt-12 border-t border-[#36241C]/10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-5">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#36241C]">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-[#36241C]/8 text-sm text-[#70584D]">
              Be the first to review {drink.name} after your sip!
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="bg-white rounded-2xl p-5 border border-[#36241C]/8">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating ? 'fill-[#D9657A] text-[#D9657A]' : 'text-[#36241C]/20'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#70584D]">
                      {rev.authorName} · {rev.location}
                    </span>
                  </div>
                  <p className="font-semibold text-sm text-[#36241C] mb-1">{rev.title}</p>
                  <p className="text-sm text-[#70584D] leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReviewSubmit} className="bg-white rounded-3xl p-6 border border-[#36241C]/10 space-y-4">
            <h3 className="font-serif text-xl font-bold text-[#36241C]">Share Your Sip Review</h3>
            {!user && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  placeholder="Your name"
                  className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
                <input
                  type="text"
                  value={revLocation}
                  onChange={(e) => setRevLocation(e.target.value)}
                  placeholder="Estate / Town (e.g. Westlands)"
                  className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#70584D] mb-1.5">Rating</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRevRating(star)}
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                      revRating >= star
                        ? 'bg-[#F7E6D8] border-[#D9657A] text-[#D9657A]'
                        : 'bg-white border-[#36241C]/12 text-[#70584D]'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${revRating >= star ? 'fill-[#D9657A]' : ''}`} />
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              required
              value={revTitle}
              onChange={(e) => setRevTitle(e.target.value)}
              placeholder="Headline (e.g. Best oat matcha in Nairobi!)"
              className="w-full h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
            <textarea
              rows={3}
              required
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="Tell us your favourite sweetness level and toppings..."
              className="w-full p-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full h-11 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] disabled:opacity-50"
            >
              {submittingReview ? 'Posting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      </section>

      {/* Related Drinks */}
      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#36241C]/10">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#36241C] mb-6">
            Pair It With Another Sip
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((item) => (
              <DrinkCard key={item.id} drink={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
