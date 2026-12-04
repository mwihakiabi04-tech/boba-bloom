import React, { useEffect, useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import type { Drink } from '../types';
import { useStore } from '../context/StoreContext';
import { DrinkCard } from '../components/ProductCard';

export function ShopPage() {
  const { currentPath, navigate, categories } = useStore();

  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(true);

  const searchParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const initialCategory = searchParams.get('category') || 'all';
  const initialSeasonal = searchParams.get('seasonal') === 'true';
  const initialBestseller = searchParams.get('bestseller') === 'true';
  const initialSearch = searchParams.get('search') || '';

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [onlySeasonal, setOnlySeasonal] = useState(initialSeasonal);
  const [onlyBestsellers, setOnlyBestsellers] = useState(initialBestseller);
  const [onlyCaffeineFree, setOnlyCaffeineFree] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sortBy, setSortBy] = useState('popular');

  useEffect(() => {
    const params = new URLSearchParams(currentPath.split('?')[1] || '');
    setSelectedCategory(params.get('category') || 'all');
    setOnlySeasonal(params.get('seasonal') === 'true');
    setOnlyBestsellers(params.get('bestseller') === 'true');
    if (params.get('search') !== null) {
      setSearchQuery(params.get('search') || '');
    }
  }, [currentPath]);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (selectedCategory && selectedCategory !== 'all') qs.set('category', selectedCategory);
    if (onlySeasonal) qs.set('seasonal', 'true');
    if (onlyBestsellers) qs.set('bestseller', 'true');
    if (onlyCaffeineFree) qs.set('caffeineFree', 'true');
    if (searchQuery.trim()) qs.set('search', searchQuery.trim());
    if (sortBy) qs.set('sort', sortBy);

    fetch(`/api/drinks?${qs.toString()}`)
      .then((r) => r.json())
      .then((data: { drinks?: Drink[] }) => setDrinks(data.drinks || []))
      .catch(() => setDrinks([]))
      .finally(() => setLoading(false));
  }, [selectedCategory, onlySeasonal, onlyBestsellers, onlyCaffeineFree, searchQuery, sortBy]);

  const resetFilters = () => {
    setSelectedCategory('all');
    setOnlySeasonal(false);
    setOnlyBestsellers(false);
    setOnlyCaffeineFree(false);
    setSearchQuery('');
    setSortBy('popular');
    navigate('/menu');
  };

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {/* Menu Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#36241C]/10">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold mb-2">
            Boba Bloom Drink Bar
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#36241C]">
            {activeCategoryObj ? activeCategoryObj.name : 'Complete Drink Menu'}
          </h1>
          <p className="text-sm sm:text-base text-[#70584D] mt-2 max-w-2xl">
            {activeCategoryObj
              ? activeCategoryObj.description
              : 'All 42 handcrafted milk teas, fruit infusions, ceremonial matcha lattes, specialty Kenyan coffees, signature boba, and fruit smoothies. Customise sweetness, ice, milk, and toppings on any drink.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-[#70584D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flavours, tea, coffee..."
              className="h-11 w-full sm:w-64 pl-10 pr-8 rounded-xl border border-[#36241C]/15 bg-white text-sm focus:outline-none focus:border-[#36241C]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#70584D] hover:text-[#36241C]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort drinks"
            className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-white text-sm font-medium text-[#36241C] focus:outline-none"
          >
            <option value="popular">Sort: Most Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest Creations</option>
          </select>
        </div>
      </div>

      {/* Category Tabs & Quick Dietary Toggles */}
      <div className="py-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#36241C] text-[#FAF5EE]'
                : 'bg-white border border-[#36241C]/12 text-[#36241C] hover:bg-[#F7E6D8]/60'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                selectedCategory === cat.slug
                  ? 'bg-[#36241C] text-[#FAF5EE]'
                  : 'bg-white border border-[#36241C]/12 text-[#36241C] hover:bg-[#F7E6D8]/60'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyBestsellers(!onlyBestsellers)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                onlyBestsellers
                  ? 'bg-[#D9657A] text-white border-[#D9657A]'
                  : 'bg-white text-[#70584D] border-[#36241C]/12 hover:text-[#36241C]'
              }`}
            >
              Bestsellers Only
            </button>
            <button
              type="button"
              onClick={() => setOnlySeasonal(!onlySeasonal)}
              className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                onlySeasonal
                  ? 'bg-[#D9657A] text-white border-[#D9657A]'
                  : 'bg-white text-[#70584D] border-[#36241C]/12 hover:text-[#36241C]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Seasonal Drops</span>
            </button>
            <button
              type="button"
              onClick={() => setOnlyCaffeineFree(!onlyCaffeineFree)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                onlyCaffeineFree
                  ? 'bg-[#587354] text-white border-[#587354]'
                  : 'bg-white text-[#70584D] border-[#36241C]/12 hover:text-[#36241C]'
              }`}
            >
              Caffeine-Free
            </button>

            {(selectedCategory !== 'all' || onlySeasonal || onlyBestsellers || onlyCaffeineFree || searchQuery) && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#D9657A] hover:underline ml-1"
              >
                Reset filters
              </button>
            )}
          </div>

          <p className="text-xs text-[#70584D] tabular-nums">
            Showing <strong className="text-[#36241C]">{drinks.length}</strong> drink{drinks.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Drinks Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-96 rounded-2xl bg-white/70 animate-pulse border border-[#36241C]/8" />
          ))}
        </div>
      ) : drinks.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#36241C]/10 p-12 text-center my-8">
          <h2 className="font-serif text-2xl font-bold text-[#36241C] mb-2">No drinks match these filters</h2>
          <p className="text-sm text-[#70584D] mb-6 max-w-md mx-auto">
            Try clearing your search or switching back to all 42 menu creations.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-3 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
          >
            Show Full 42-Drink Menu
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {drinks.map((drink) => (
            <DrinkCard key={drink.id} drink={drink} />
          ))}
        </div>
      )}
    </div>
  );
}
