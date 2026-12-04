import React, { useState } from 'react';
import { Clock, Coffee, Mail, MapPin, MessageCircle, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CAFE_IMAGES } from '../utils/boba';
import { DrinkImage } from '../components/ProductCard';

export function AboutPage() {
  const { navigate } = useStore();

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold">Our Café Story</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#36241C] leading-tight">
            Crafted for Nairobi’s Slow Sips &amp; Bright Afternoons.
          </h1>
          <p className="text-base text-[#70584D] leading-relaxed">
            Boba Bloom opened in Westlands Square with one joyful ritual in mind: pairing Taiwanese loose-leaf tea mastery and freshly cooked brown sugar tapioca pearls with Kenya’s celebrated single-origin highlands coffee and sun-ripened tropical fruits.
          </p>
          <p className="text-base text-[#70584D] leading-relaxed">
            Whether you prefer 0% sugar ceremonial Uji matcha on oat milk or a full-sweetness Crème Brûlée Boba topped with sea-salt cheese foam, every cup is shaken and sealed fresh to order.
          </p>
          <button
            type="button"
            onClick={() => navigate('/menu')}
            className="px-6 py-3 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354]"
          >
            Explore All 42 Drinks
          </button>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="aspect-[3/4] rounded-3xl overflow-hidden bg-[#F7E6D8]">
            <DrinkImage src={CAFE_IMAGES.hero} alt="Boba Bloom Café bar" className="w-full h-full object-cover" />
          </div>
          <div className="aspect-[3/4] rounded-3xl overflow-hidden bg-[#F7E6D8] mt-8">
            <DrinkImage src={CAFE_IMAGES.brownSugar} alt="Warm Brown Sugar Boba" className="w-full h-full object-cover" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: Sparkles,
            title: 'Hourly Pearl Batches',
            desc: 'Our brown sugar tapioca is simmered every 60 minutes so pearls stay soft, chewy, and caramelized inside chilled milk.',
          },
          {
            icon: Coffee,
            title: 'Nyeri AA & Uji Matcha',
            desc: 'We pull double shots of washed Kenyan AA espresso alongside first-harvest ceremonial Uji matcha.',
          },
          {
            icon: MapPin,
            title: 'Westlands Café Lounge',
            desc: 'Fast Wi-Fi, sunlit booth seating, counter pickup in 10 minutes, and boda riders covering Nairobi.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="bg-white rounded-3xl p-7 border border-[#36241C]/8">
              <Icon className="w-6 h-6 text-[#D9657A] mb-3" />
              <h2 className="font-serif text-xl font-bold text-[#36241C] mb-2">{card.title}</h2>
              <p className="text-sm text-[#70584D] leading-relaxed">{card.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ContactPage() {
  const { showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+254');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Unable to send message.');
      showToast(data.message || 'Message received!', 'success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-6">
        <p className="text-xs uppercase tracking-[0.16em] text-[#D9657A] font-semibold">Say Hello</p>
        <h1 className="font-serif text-4xl font-bold text-[#36241C]">Visit or Message Boba Bloom</h1>
        <p className="text-sm sm:text-base text-[#70584D] leading-relaxed">
          Planning an office boba drop, campus pop-up, or custom event bar in Nairobi? Reach out to our Westlands baristas below.
        </p>

        <div className="bg-white rounded-3xl p-6 border border-[#36241C]/10 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#D9657A] mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-[#36241C]">Boba Bloom Flagship Café</p>
              <p className="text-[#70584D]">Ground Floor, Westlands Square, Nairobi</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="w-4 h-4 text-[#587354] mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-[#36241C]">Opening Hours</p>
              <p className="text-[#70584D]">Mon–Fri: 8:00 AM – 9:00 PM · Sat–Sun: 9:00 AM – 10:00 PM</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-4 h-4 text-[#36241C] mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-[#36241C]">Email (Sample)</p>
              <p className="text-[#70584D]">hello@bobabloom.co.ke</p>
            </div>
          </div>
          <a
            href="https://wa.me/254700000000"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#587354] text-white text-xs font-semibold hover:bg-[#496245] transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat on WhatsApp (+254 700 000 000 · Sample)</span>
          </a>
        </div>
      </div>

      <div className="lg:col-span-7">
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-[#36241C]/10 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-[#36241C]">Send a Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (+254...)"
              className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (e.g. Office Bulk Order)"
              className="h-11 px-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
            />
          </div>
          <textarea
            rows={5}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us how we can brighten your day..."
            className="w-full p-3.5 rounded-xl border border-[#36241C]/15 bg-[#FAF5EE] text-sm"
          />
          <button
            type="submit"
            disabled={sending}
            className="px-6 py-3 rounded-xl bg-[#36241C] text-[#FAF5EE] text-sm font-semibold hover:bg-[#587354] disabled:opacity-50"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}
