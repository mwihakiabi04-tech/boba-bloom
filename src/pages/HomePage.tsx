import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Coffee, Heart, Instagram, MapPin, Sparkles, Star } from 'lucide-react';
import type { Drink } from '../types';
import { useStore } from '../context/StoreContext';
import { CAFE_IMAGES, formatKsh } from '../utils/boba';
import { DrinkCard, DrinkImage } from '../components/ProductCard';

export function HomePage() {
  const { navigate, categories, showToast } = useStore();
  const [bestsellers, setBestsellers] = useState<Drink[]>([]);
  const [seasonalDrinks, setSeasonalDrinks] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/drinks?bestseller=true').then((r) => r.json()),
      fetch('/api/drinks?seasonal=true').then((r) => r.json()),
    ])
      .then(([bestData, seasData]: [{ drinks?: Drink[] }, { drinks?: Drink[] }]) => {
        setBestsellers((bestData.drinks || []).slice(0, 8));
        setSeasonalDrinks((seasData.drinks || []).slice(0, 3));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not subscribe.');
      showToast(data.message || 'Subscribed to Boba Bloom!', 'success');
      setNewsletterEmail('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    } finally {
      setSubscribing(false);
    }
  };

  const categoryCards = [
    {
      slug: 'milk-teas',
      title: 'Milk Teas',
      count: '8 Drinks',
      note: 'Slow-brewed Assam, roasted Hokkaido & taro',
      image: CAFE_IMAGES.brownSugar,
    },
    {
      slug: 'fruit-teas',
      title: 'Fruit Teas',
      count: '8 Drinks',
      note: 'Kenyan passion fruit, mango & lychee jasmine',
      image: CAFE_IMAGES.passionFruit,
    },
    {
      slug: 'matcha-collection',
      title: 'Matcha Collection',
      count: '6 Drinks',
      note: 'Ceremonial Uji matcha layered with berries or oat',
      image: CAFE_IMAGES.strawberryMatcha,
    },
    {
      slug: 'specialty-coffee',
      title: 'Specialty Coffee',
      count: '8 Drinks',
      note: 'Single-origin Nyeri AA espresso & cold brew',
      image: CAFE_IMAGES.caramelLatte,
    },
    {
      slug: 'signature-boba',
      title: 'Signature Boba',
      count: '6 Drinks',
      note: 'Crème brûlée cheese foam & tiger-stripe boba',
      image: CAFE_IMAGES.cremeBrulee,
    },
    {
      slug: 'refreshers-smoothies',
      title: 'Refreshers & Smoothies',
      count: '6 Drinks',
      note: 'Real blended mangoes, berries & iced citrus',
      image: CAFE_IMAGES.mangoSmoothie,
    },
  ];

  const reviews = [
    {
      name: 'Wanjiku N.',
      location: 'Westlands, Nairobi',
      drink: 'Classic Brown Sugar Milk Tea',
      quote:
        'The brown sugar tapioca is still warm when the boda rider arrives at the office. Customising sugar to 50% makes it spot on every single afternoon.',
    },
    {
      name: 'Brian O.',
      location: 'Kilimani, Nairobi',
      drink: 'Iced Strawberry Matcha',
      quote:
        'Legit Uji matcha with real strawberry compote—not artificial syrup. M-Pesa STK checkout took five seconds and my drink was ready for pickup in 10 minutes.',
    },
    {
      name: 'Aisha M.',
      location: 'Kileleshwa, Nairobi',
      drink: 'Spanish Latte + Oat Milk',
      quote:
        'My go-to spot between lectures and study sessions. Having oat milk and cheese foam options for every drink makes Boba Bloom unmatched in Nairobi.',
    },
  ];

  const igGallery = [
    { src: CAFE_IMAGES.taro, caption: 'Real taro root swirl' },
    { src: CAFE_IMAGES.cremeBrulee, caption: 'Torched crème brûlée cap' },
    { src: CAFE_IMAGES.oreoBoba, caption: 'Oreo cheese foam crunch' },
    { src: CAFE_IMAGES.thai, caption: 'Spiced Thai condensed milk' },
    { src: CAFE_IMAGES.coconutCloud, caption: 'Butterfly pea coconut cloud' },
    { src: CAFE_IMAGES.blueberrySmoothie, caption: 'Wild blueberry popping boba' },
  ];

  return (
    <div>
      {/* 1. Editorial Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F7E6D8]/70 via-[#FAF5EE] to-[#FAF5EE] border-b border-[#36241C]/8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs uppercase tracking-[0.18em] font-semibold text-[#D9657A]">
              Boba Bloom · Westlands, Nairobi
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[56px] font-bold text-[#36241C] leading-[1.08] tracking-tight">
              Your Daily Dose of Happy.
            </h1>
            <p className="text-base sm:text-lg text-[#70584D] leading-relaxed max-w-xl">
              Sip Something Beautiful. Handcrafted Taiwanese-inspired milk teas, vibrant fruit infusions, ceremonial Uji matcha, and Kenyan AA specialty coffee—customised to your sweetness, ice, milk, and toppings.
            </p>
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/menu')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] transition-colors"
              >
                <span>Shop Drinks</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('popular-categories');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                  else navigate('/menu');
                }}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-[#36241C]/20 bg-white/80 text-[#36241C] text-sm font-semibold hover:bg-white transition-colors"
              >
                <span>Explore Our Menu</span>
              </button>
            </div>
            <div className="pt-4 grid grid-cols-3 gap-4 border-t border-[#36241C]/10 max-w-lg">
              <div>
                <p className="font-serif text-2xl font-bold text-[#36241C] tabular-nums">42</p>
                <p className="text-xs text-[#70584D]">Signature Drinks</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-bold text-[#36241C]">0–100%</p>
                <p className="text-xs text-[#70584D]">Sugar &amp; Ice Control</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-bold text-[#36241C]">M-Pesa</p>
                <p className="text-xs text-[#70584D]">Instant STK Checkout</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden shadow-[0_24px_60px_rgba(54,36,28,0.14)] border border-[#36241C]/8 aspect-[4/3] bg-[#F7E6D8]">
              <DrinkImage
                src={CAFE_IMAGES.hero}
                alt="Boba Bloom handcrafted iced bubble tea and matcha drinks in Nairobi"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-xs bg-[#FAF5EE]/95 backdrop-blur-md p-4 rounded-2xl border border-[#36241C]/10 shadow-lg">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#587354] font-semibold mb-1">
                  Fresh Batch Hourly
                </p>
                <p className="font-serif text-base font-semibold text-[#36241C]">
                  Warm caramelized tapioca pearls &amp; Nyeri AA espresso pulled to order.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Bestsellers */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold mb-2">
              Nairobi Crowd Favourites
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C]">
              Featured Bestsellers
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/menu?bestseller=true')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#36241C] hover:text-[#D9657A] transition-colors self-start sm:self-auto"
          >
            <span>Browse Full 42-Drink Menu</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-96 rounded-2xl bg-white/60 animate-pulse border border-[#36241C]/8" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bestsellers.map((drink) => (
              <DrinkCard key={drink.id} drink={drink} />
            ))}
          </div>
        )}
      </section>

      {/* 3. Introducing Boba Bloom Café */}
      <section className="bg-white border-y border-[#36241C]/8 py-16 sm:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="rounded-2xl overflow-hidden aspect-[3/4] bg-[#F7E6D8]">
              <DrinkImage src={CAFE_IMAGES.strawberryMatcha} alt="Iced Strawberry Matcha" className="w-full h-full object-cover" />
            </div>
            <div className="rounded-2xl overflow-hidden aspect-[3/4] bg-[#F7E6D8] mt-6">
              <DrinkImage src={CAFE_IMAGES.caramelLatte} alt="Iced Caramel Latte" className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs uppercase tracking-[0.16em] text-[#587354] font-semibold">
              Welcome to Boba Bloom
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C] leading-tight">
              Taiwanese Tea Craft Meets Kenyan Coffee Culture.
            </h2>
            <p className="text-base text-[#70584D] leading-relaxed">
              Born in Westlands, Nairobi, Boba Bloom is built for slow afternoons, post-lecture catchups, and creative work sprints. We simmer small-batch brown sugar tapioca pearls every hour, whisk first-harvest Uji matcha to order, and pull double shots of high-altitude Nyeri AA espresso.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {[
                { title: 'Whole-Leaf & Fresh Fruit', body: 'Loose-leaf oolong, jasmine green tea, and Kenyan passion fruit purée.' },
                { title: 'Dairy & Plant Milks', body: 'Fresh Kenyan whole milk alongside Oat, Almond, and Coconut alternatives.' },
                { title: 'Delivered Chilled', body: 'Sealed spill-proof cups dispatched fast across Nairobi estates & pickup.' },
              ].map((item) => (
                <div key={item.title} className="p-4 rounded-2xl bg-[#FAF5EE] border border-[#36241C]/8">
                  <Check className="w-4 h-4 text-[#587354] mb-2" />
                  <p className="font-semibold text-sm text-[#36241C] mb-1">{item.title}</p>
                  <p className="text-xs text-[#70584D] leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="px-5 py-3 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] transition-colors"
              >
                Visit Our Westlands Café
              </button>
              <span className="inline-flex items-center gap-1.5 text-sm text-[#70584D]">
                <MapPin className="w-4 h-4 text-[#D9657A]" />
                Westlands Square · Open Daily until 9–10 PM
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Popular Drink Categories */}
      <section id="popular-categories" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold mb-2">
            6 Crafted Collections
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C] mb-3">
            Explore Popular Drink Categories
          </h2>
          <p className="text-sm sm:text-base text-[#70584D]">
            From silky brown sugar boba and tangy passion green teas to bold Kenyan cold brews—every cup is made to your exact sweetness and ice preference.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categoryCards.map((cat) => {
            const matched = categories.find((c) => c.slug === cat.slug);
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => navigate(`/menu?category=${cat.slug}`)}
                className="group text-left bg-white rounded-2xl border border-[#36241C]/8 overflow-hidden hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(54,36,28,0.08)] transition-all"
              >
                <div className="aspect-[16/10] bg-[#F7E6D8] overflow-hidden relative">
                  <DrinkImage
                    src={cat.image}
                    alt={cat.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.1em] text-[#587354] font-semibold">
                      {cat.count}
                    </p>
                    <h3 className="font-serif text-xl font-semibold text-[#36241C] mt-0.5">
                      {matched?.name || cat.title}
                    </h3>
                    <p className="text-xs text-[#70584D] mt-1">{cat.note}</p>
                  </div>
                  <div className="w-9 h-9 rounded-full bg-[#FAF5EE] flex items-center justify-center text-[#36241C] group-hover:bg-[#36241C] group-hover:text-white transition-colors shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Seasonal Promotional Banner */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="rounded-3xl bg-[#36241C] text-[#FAF5EE] p-8 sm:p-12 overflow-hidden relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#F7E6D8] font-semibold">
                <Sparkles className="w-4 h-4 text-[#D9657A]" />
                <span>Limited Seasonal Drops</span>
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold leading-tight">
                Velvet Berry Matcha &amp; Torched Crème Brûlée Series
              </h2>
              <p className="text-sm sm:text-base text-[#FAF5EE]/80 leading-relaxed">
                Three fan-favourite limited pours layered with hand-mashed Kenyan strawberries, whipped sea-salt cheese foam, and roasted coconut cream. Use code <strong className="text-white">MATCHA15</strong> on orders over KSh 1,200.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/menu?seasonal=true')}
                  className="px-6 py-3 rounded-xl bg-[#D9657A] text-white text-sm font-semibold hover:bg-[#c55368] transition-colors"
                >
                  Shop Seasonal Drinks
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/menu')}
                  className="px-6 py-3 rounded-xl border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors"
                >
                  View All 42 Drinks
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {seasonalDrinks.map((sd) => (
                <button
                  key={sd.id}
                  type="button"
                  onClick={() => navigate(`/drink/${sd.slug}`)}
                  className="group text-left bg-white/10 hover:bg-white/15 border border-white/10 rounded-2xl p-3 transition-colors"
                >
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#F7E6D8] mb-3">
                    <DrinkImage src={sd.imageUrl} alt={sd.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  </div>
                  <p className="font-serif text-sm font-semibold text-white truncate">{sd.name}</p>
                  <p className="text-xs text-[#F7E6D8] tabular-nums mt-0.5">{formatKsh(sd.priceKsh)}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Customer Reviews */}
      <section className="bg-[#F7E6D8]/45 border-y border-[#36241C]/8 py-16 sm:py-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#587354] font-semibold mb-2">
                Loved Across Nairobi
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C]">
                What Our Sippers Say
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 text-sm text-[#36241C] font-semibold">
              <Star className="w-4 h-4 fill-[#D9657A] text-[#D9657A]" />
              <span>4.9 / 5.0 Average Rating across 1,400+ orders</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <div key={rev.name} className="bg-white rounded-2xl p-6 border border-[#36241C]/8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1 mb-3">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-[#D9657A] text-[#D9657A]" />
                    ))}
                  </div>
                  <p className="text-sm text-[#36241C] leading-relaxed mb-5">“{rev.quote}”</p>
                </div>
                <div className="pt-4 border-t border-[#36241C]/8">
                  <p className="text-sm font-semibold text-[#36241C]">{rev.name}</p>
                  <p className="text-xs text-[#70584D]">{rev.location} · Ordered {rev.drink}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Instagram-Inspired Café Gallery & Newsletter */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold mb-2">
              @bobabloom.ke
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#36241C]">
              Fresh From Our Westlands Bar
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/menu')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#36241C] hover:text-[#D9657A]"
          >
            <Instagram className="w-4 h-4" />
            <span>Order Your Cup</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-16">
          {igGallery.map((g, i) => (
            <button
              key={i}
              type="button"
              onClick={() => navigate('/menu')}
              className="group relative aspect-square rounded-2xl overflow-hidden bg-[#F7E6D8] border border-[#36241C]/8"
            >
              <DrinkImage src={g.src} alt={g.caption} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-end p-3 opacity-0 group-hover:opacity-100">
                <span className="text-xs text-white font-medium">{g.caption}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Newsletter */}
        <div className="rounded-3xl bg-white border border-[#36241C]/10 p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#587354] font-semibold">
              <Coffee className="w-4 h-4" />
              <span>Bloom Club Perks</span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#36241C]">
              Get 10% Off Your First Sip
            </h3>
            <p className="text-sm text-[#70584D]">
              Join Nairobi’s Boba Bloom Club for secret seasonal drops, campus promo codes (try CAMPUS20), and Friday buy-more treats.
            </p>
          </div>
          <form onSubmit={handleSubscribe} className="lg:col-span-6 flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 h-12 px-4 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm focus:outline-none focus:border-[#36241C]"
            />
            <button
              type="submit"
              disabled={subscribing}
              className="h-12 px-6 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] transition-colors inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
            >
              <Heart className="w-4 h-4" />
              <span>{subscribing ? 'Joining...' : 'Join & Save 10%'}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
