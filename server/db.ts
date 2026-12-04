import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = path.resolve(process.cwd(), 'boba_bloom.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
      reset_token_hash TEXT,
      reset_token_expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS drinks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      price_ksh INTEGER NOT NULL,
      large_upcharge_ksh INTEGER NOT NULL DEFAULT 100,
      short_description TEXT NOT NULL,
      full_description TEXT NOT NULL,
      notes_json TEXT NOT NULL DEFAULT '[]',
      default_toppings_json TEXT NOT NULL DEFAULT '[]',
      stock_quantity INTEGER NOT NULL DEFAULT 50,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      is_seasonal INTEGER NOT NULL DEFAULT 0,
      is_caffeine_free INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL,
      rating_avg REAL NOT NULL DEFAULT 4.9,
      review_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      drink_id INTEGER NOT NULL REFERENCES drinks(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT 'Nairobi',
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      verified_purchase INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS favourites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      drink_id INTEGER NOT NULL REFERENCES drinks(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, drink_id)
    );

    CREATE TABLE IF NOT EXISTS discount_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      discount_percent INTEGER NOT NULL CHECK(discount_percent > 0 AND discount_percent <= 90),
      min_purchase_ksh INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      usage_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      county TEXT NOT NULL,
      town_estate TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_instructions TEXT NOT NULL DEFAULT '',
      delivery_option TEXT NOT NULL CHECK(delivery_option IN ('nairobi', 'upcountry', 'pickup')),
      delivery_fee_ksh INTEGER NOT NULL DEFAULT 0,
      subtotal_ksh INTEGER NOT NULL,
      discount_code TEXT,
      discount_ksh INTEGER NOT NULL DEFAULT 0,
      total_ksh INTEGER NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('mpesa', 'card', 'cod')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending', 'paid', 'failed', 'pending_cod')),
      order_status TEXT NOT NULL DEFAULT 'pending' CHECK(order_status IN ('pending', 'preparing', 'ready', 'dispatched', 'delivered', 'cancelled')),
      mpesa_receipt TEXT,
      checkout_request_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      drink_id INTEGER NOT NULL REFERENCES drinks(id) ON DELETE RESTRICT,
      drink_name TEXT NOT NULL,
      drink_image TEXT NOT NULL,
      customisation_json TEXT NOT NULL,
      customisation_summary TEXT NOT NULL,
      unit_price_ksh INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      line_total_ksh INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      reference TEXT NOT NULL,
      merchant_request_id TEXT,
      checkout_request_id TEXT,
      phone TEXT,
      amount_ksh INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      raw_callback_json TEXT,
      is_sandbox INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const settingsDefaults: Array<[string, string]> = [
    ['cod_enabled', 'true'],
    ['nairobi_delivery_fee_ksh', '200'],
    ['upcountry_delivery_fee_ksh', '400'],
    ['pickup_fee_ksh', '0'],
    ['free_delivery_threshold_ksh', '2000'],
  ];
  const insertSetting = db.prepare('INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of settingsDefaults) insertSetting.run(k, v);

  const catCount = db.prepare('SELECT COUNT(*) as cnt FROM categories').get() as { cnt: number };
  if (catCount.cnt === 0) {
    const categories = [
      { name: 'Milk Teas', slug: 'milk-teas', description: 'Silky brewed black and green milk teas with warm pearls.', displayOrder: 1 },
      { name: 'Fruit Teas', slug: 'fruit-teas', description: 'Crisp jasmine & green teas shaken with fresh tropical fruit.', displayOrder: 2 },
      { name: 'Matcha Collection', slug: 'matcha-collection', description: 'Ceremonial Uji matcha whisked fresh to order.', displayOrder: 3 },
      { name: 'Specialty Coffee', slug: 'specialty-coffee', description: 'Single-origin Kenyan AA espresso & cold brew creations.', displayOrder: 4 },
      { name: 'Signature Boba', slug: 'signature-boba', description: 'Decadent dessert-inspired boba layered with cheese foam.', displayOrder: 5 },
      { name: 'Refreshers & Smoothies', slug: 'refreshers-smoothies', description: 'Creamy blended smoothies and sparkling fruit coolers.', displayOrder: 6 },
    ];
    const insertCat = db.prepare(
      'INSERT INTO categories (name, slug, description, display_order) VALUES (?, ?, ?, ?)'
    );
    for (const c of categories) insertCat.run(c.name, c.slug, c.description, c.displayOrder);
  }

  const drinkCount = db.prepare('SELECT COUNT(*) as cnt FROM drinks').get() as { cnt: number };
  if (drinkCount.cnt === 0) {
    const catRows = db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>;
    const catMap = Object.fromEntries(catRows.map((c) => [c.slug, c.id]));

    const allDrinks = [
      // A. MILK TEAS (8)
      {
        name: 'Classic Brown Sugar Milk Tea',
        slug: 'classic-brown-sugar-milk-tea',
        cat: 'milk-teas',
        price: 550,
        short: 'Caramelized brown sugar black tea swirled with chilled milk and warm tapioca pearls.',
        full: 'Our flagship Nairobi favourite. Roasted Assam black tea poured over slow-simmered muscovado brown sugar syrup and silky milk, served with glossy tapioca pearls.',
        notes: ['Caramelized Muscovado', 'Assam Black Tea', 'Velvety Milk'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 1, seasonal: 0, caffeineFree: 0,
        img: '/src/assets/images/drink_brown_sugar_boba_1796368391989.jpg',
      },
      {
        name: 'Taro Milk Tea',
        slug: 'taro-milk-tea',
        cat: 'milk-teas',
        price: 520,
        short: 'Creamy pastel taro root blend with subtle vanilla-nutty sweetness and chewy pearls.',
        full: 'Made with real steamed taro puree swirled into creamy milk tea for a dreamy lavender hue and comforting roasted-sweetcorn aroma.',
        notes: ['Real Taro Root', 'Creamy Vanilla', 'Subtle Nutty Finish'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 1, seasonal: 0, caffeineFree: 0,
        img: '/src/assets/images/drink_taro_milk_tea_1796369297799.jpg',
      },
      {
        name: 'Thai Milk Tea',
        slug: 'thai-milk-tea',
        cat: 'milk-teas',
        price: 500,
        short: 'Bold spiced orange Thai black tea finished with rich condensed milk ribbons.',
        full: 'Slow-brewed loose-leaf Thai tea infused with star anise and cardamom, layered beneath velvety sweetened milk over crystal ice.',
        notes: ['Spiced Assam', 'Condensed Milk', 'Star Anise'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/src/assets/images/drink_thai_milk_tea_1796369299073.jpg',
      },
      {
        name: 'Original Pearl Milk Tea',
        slug: 'original-pearl-milk-tea',
        cat: 'milk-teas',
        price: 480,
        short: 'Timeless Taiwanese-style roasted black milk tea balanced to smooth perfection.',
        full: 'Crisp high-grown black tea shaken vigorously with creamy milk and warm honey-glazed tapioca pearls.',
        notes: ['Roasted Black Tea', 'Light Honey', 'Classic Boba'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/original-pearl-milk-tea.jpg',
      },
      {
        name: 'Honeydew Milk Tea',
        slug: 'honeydew-milk-tea',
        cat: 'milk-teas',
        price: 500,
        short: 'Cool jade honeydew melon infused into light jasmine milk tea with coconut jelly.',
        full: 'Delicate, mellow, and refreshing—ripe honeydew melon meets lightly floral jasmine green milk tea.',
        notes: ['Sweet Honeydew', 'Jasmine Green Tea', 'Light Cream'],
        defToppings: ['Coconut Jelly'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/honeydew-milk-tea.jpg',
      },
      {
        name: 'Matcha Milk Tea',
        slug: 'matcha-milk-tea',
        cat: 'milk-teas',
        price: 560,
        short: 'Stone-ground Uji matcha shaken with creamy milk and chewy tapioca pearls.',
        full: 'Earthy Japanese green tea blended smoothly with chilled milk for a clean, vibrant finish.',
        notes: ['Uji Matcha', 'Velvety Milk', 'Soft Umami'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/matcha-milk-tea.jpg',
      },
      {
        name: 'Hokkaido Milk Tea',
        slug: 'hokkaido-milk-tea',
        cat: 'milk-teas',
        price: 540,
        short: 'Rich caramel-toffee black milk tea inspired by creamy Hokkaido dairy.',
        full: 'Deep caramelized sugar notes layered over bold black tea and extra-creamy milk.',
        notes: ['Toasted Caramel', 'Rich Cream', 'Black Tea'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/hokkaido-milk-tea.jpg',
      },
      {
        name: 'Strawberry Milk Tea',
        slug: 'strawberry-milk-tea',
        cat: 'milk-teas',
        price: 520,
        short: 'Blush strawberry puree shaken with chilled jasmine milk tea and popping pearls.',
        full: 'Macerated ripe strawberries swirled into silky milk tea for a bright, berry-forward treat.',
        notes: ['Fresh Strawberry', 'Jasmine Milk', 'Fruity Pop'],
        defToppings: ['Popping Boba'],
        bestseller: 0, seasonal: 1, caffeineFree: 0,
        img: '/drinks/strawberry-milk-tea.jpg',
      },

      // B. FRUIT TEAS (8)
      {
        name: 'Passion Fruit Green Tea',
        slug: 'passion-fruit-green-tea',
        cat: 'fruit-teas',
        price: 460,
        short: 'Zesty Kenyan passion fruit shaken with chilled jasmine green tea and popping boba.',
        full: 'Bright, aromatic, and crisp. Fresh purple passion fruit pulp meets cold-brewed jasmine green tea and golden bursting boba.',
        notes: ['Kenyan Passion Fruit', 'Jasmine Green Tea', 'Popping Boba'],
        defToppings: ['Popping Boba'],
        bestseller: 1, seasonal: 0, caffeineFree: 0,
        img: '/src/assets/images/drink_passion_fruit_tea_1796368392807.jpg',
      },
      {
        name: 'Mango Jasmine Tea',
        slug: 'mango-jasmine-tea',
        cat: 'fruit-teas',
        price: 460,
        short: 'Sun-ripened Alphonso & Kenyan mango nectar shaken over fragrant jasmine tea.',
        full: 'Lush golden mango puree balanced by crisp floral green tea and ice.',
        notes: ['Ripe Mango', 'Jasmine Blossom', 'Crisp Ice'],
        defToppings: ['Popping Boba'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/mango-jasmine-tea.jpg',
      },
      {
        name: 'Strawberry Peach Tea',
        slug: 'strawberry-peach-tea',
        cat: 'fruit-teas',
        price: 480,
        short: 'Juicy orchard peach and crushed strawberries steeped in chilled green tea.',
        full: 'A sunlit stone-fruit and berry infusion crafted for warm Nairobi afternoons.',
        notes: ['White Peach', 'Ruby Strawberry', 'Green Tea'],
        defToppings: ['Popping Boba'],
        bestseller: 0, seasonal: 1, caffeineFree: 0,
        img: '/drinks/strawberry-peach-tea.jpg',
      },
      {
        name: 'Lychee Rose Tea',
        slug: 'lychee-rose-tea',
        cat: 'fruit-teas',
        price: 490,
        short: 'Delicate Damascus rosewater and sweet lychee over sparkling jasmine tea.',
        full: 'Fragrant, floral, and lightly sweet—paired best with coconut jelly or aloe vera.',
        notes: ['Sweet Lychee', 'Rose Petals', 'Jasmine Tea'],
        defToppings: ['Coconut Jelly'],
        bestseller: 0, seasonal: 1, caffeineFree: 0,
        img: '/drinks/lychee-rose-tea.jpg',
      },
      {
        name: 'Watermelon Green Tea',
        slug: 'watermelon-green-tea',
        cat: 'fruit-teas',
        price: 450,
        short: 'Freshly pressed watermelon juice shaken with chilled green tea and crisp aloe.',
        full: 'Ultra-hydrating ruby watermelon juice brightened with lime zest and emerald tea.',
        notes: ['Cold-Pressed Watermelon', 'Lime Zest', 'Aloe Vera'],
        defToppings: ['Aloe Vera'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/watermelon-green-tea.jpg',
      },
      {
        name: 'Pineapple Passion Tea',
        slug: 'pineapple-passion-tea',
        cat: 'fruit-teas',
        price: 470,
        short: 'Sweet Thika pineapple meets tart passion fruit in cold-steeped green tea.',
        full: 'Tropical Kenyan pineapple juice and tangy passion fruit seeds over crystal ice.',
        notes: ['Thika Pineapple', 'Passion Seeds', 'Green Tea'],
        defToppings: ['Popping Boba'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/pineapple-passion-tea.jpg',
      },
      {
        name: 'Blueberry Lemon Tea',
        slug: 'blueberry-lemon-tea',
        cat: 'fruit-teas',
        price: 480,
        short: 'Vibrant crushed blueberries layered with fresh lemon juice and oolong tea.',
        full: 'Tangy citrus meets jammy wild blueberries in a striking purple-gold gradient.',
        notes: ['Wild Blueberry', 'Fresh Lemon', 'Light Oolong'],
        defToppings: ['Popping Boba'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/blueberry-lemon-tea.jpg',
      },
      {
        name: 'Kiwi Green Tea',
        slug: 'kiwi-green-tea',
        cat: 'fruit-teas',
        price: 470,
        short: 'Tart-sweet muddled green kiwi swirled through refreshing jasmine tea.',
        full: 'Bright emerald kiwi puree shaken vigorously with ice and floral green tea.',
        notes: ['Fresh Kiwi', 'Jasmine Green Tea', 'Crisp Tartness'],
        defToppings: ['Aloe Vera'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/kiwi-green-tea.jpg',
      },

      // C. MATCHA COLLECTION (6)
      {
        name: 'Iced Strawberry Matcha',
        slug: 'iced-strawberry-matcha',
        cat: 'matcha-collection',
        price: 620,
        short: 'Tri-layer ruby strawberry compote, creamy milk, and hand-whisked Uji matcha.',
        full: 'Our viral three-tier masterpiece combining house-cooked strawberry puree, cold milk, and ceremonial Japanese matcha whisked to microfoam.',
        notes: ['House Strawberry Compote', 'Ceremonial Matcha', 'Silky Milk'],
        defToppings: [],
        bestseller: 1, seasonal: 1, caffeineFree: 0,
        img: '/src/assets/images/drink_strawberry_matcha_1796368392712.jpg',
      },
      {
        name: 'Classic Iced Matcha Latte',
        slug: 'classic-iced-matcha-latte',
        cat: 'matcha-collection',
        price: 560,
        short: 'Pure ceremonial first-harvest Uji matcha whisked over chilled milk and ice.',
        full: 'Clean, earthy, and naturally energising—whisked to order in small ceramic bowls.',
        notes: ['First-Harvest Uji Matcha', 'Chilled Milk', 'Clean Finish'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/classic-iced-matcha-latte.jpg',
      },
      {
        name: 'Mango Matcha Latte',
        slug: 'mango-matcha-latte',
        cat: 'matcha-collection',
        price: 600,
        short: 'Golden Kenyan mango puree topped with creamy milk and vibrant green matcha.',
        full: 'Sweet tropical mango meets earthy Uji matcha for a bright layered sip.',
        notes: ['Golden Mango', 'Uji Matcha', 'Creamy Base'],
        defToppings: [],
        bestseller: 0, seasonal: 1, caffeineFree: 0,
        img: '/drinks/mango-matcha-latte.jpg',
      },
      {
        name: 'Coconut Matcha Latte',
        slug: 'coconut-matcha-latte',
        cat: 'matcha-collection',
        price: 610,
        short: 'Velvety coconut milk and coconut cream cloud paired with ceremonial matcha.',
        full: 'Naturally dairy-light and silky with a coastal coconut finish.',
        notes: ['Pressed Coconut', 'Ceremonial Matcha', 'Cloud Foam'],
        defToppings: ['Coconut Jelly'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/coconut-matcha-latte.jpg',
      },
      {
        name: 'Brown Sugar Matcha',
        slug: 'brown-sugar-matcha',
        cat: 'matcha-collection',
        price: 620,
        short: 'Caramelized brown sugar pearls and tiger stripes beneath whisked green matcha.',
        full: 'Deep muscovado sweetness balances crisp ceremonial matcha and chewy black boba.',
        notes: ['Brown Sugar Boba', 'Uji Matcha', 'Creamy Milk'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/brown-sugar-matcha.jpg',
      },
      {
        name: 'Vanilla Matcha Latte',
        slug: 'vanilla-matcha-latte',
        cat: 'matcha-collection',
        price: 580,
        short: 'Madagascar vanilla bean milk topped with smooth emerald matcha.',
        full: 'Warm aromatic vanilla softens earthy matcha notes for an approachable daily cup.',
        notes: ['Vanilla Bean', 'Ceremonial Matcha', 'Smooth Milk'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/vanilla-matcha-latte.jpg',
      },

      // D. SPECIALTY COFFEE (8)
      {
        name: 'Iced Caramel Latte',
        slug: 'iced-caramel-latte',
        cat: 'specialty-coffee',
        price: 490,
        short: 'Double-shot Kenyan AA espresso poured over chilled milk and salted caramel.',
        full: 'Balanced single-origin Nyeri espresso cascading into cold milk with house-made golden caramel drizzle.',
        notes: ['Kenyan AA Espresso', 'Salted Caramel', 'Chilled Milk'],
        defToppings: [],
        bestseller: 1, seasonal: 0, caffeineFree: 0,
        img: '/src/assets/images/drink_caramel_latte_1796368393491.jpg',
      },
      {
        name: 'Spanish Latte',
        slug: 'spanish-latte',
        cat: 'specialty-coffee',
        price: 500,
        short: 'Bold espresso sweetened lightly with creamy condensed milk over ice.',
        full: 'Velvety, sweet, and deeply roasted—a crowd-pleasing Nairobi café staple.',
        notes: ['Double Espresso', 'Condensed Milk', 'Silky Body'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/spanish-latte.jpg',
      },
      {
        name: 'Vanilla Cold Brew',
        slug: 'vanilla-cold-brew',
        cat: 'specialty-coffee',
        price: 480,
        short: '18-hour slow-steeped Kenyan cold brew topped with vanilla sweet cream.',
        full: 'Low-acidity chocolatey cold brew coffee finished with a cascade of Madagascar vanilla cream.',
        notes: ['18h Cold Brew', 'Vanilla Sweet Cream', 'Cocoa Notes'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/vanilla-cold-brew.jpg',
      },
      {
        name: 'Mocha Frappé',
        slug: 'mocha-frappe',
        cat: 'specialty-coffee',
        price: 560,
        short: 'Ice-blended Kenyan espresso and dark cocoa topped with whipped cream.',
        full: 'Rich dark chocolate meets chilled espresso blended smooth for dessert-like coffee bliss.',
        notes: ['Dark Cocoa', 'Blended Espresso', 'Whipped Cloud'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/mocha-frappe.jpg',
      },
      {
        name: 'Iced Americano',
        slug: 'iced-americano',
        cat: 'specialty-coffee',
        price: 380,
        short: 'Crisp double-shot Kenyan AA espresso pulled fresh over chilled water and ice.',
        full: 'Highlights bright blackcurrant and citrus notes natural to high-altitude Kenyan coffee.',
        notes: ['Single-Origin AA', 'Bright Citrus', 'Clean Finish'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/iced-americano.jpg',
      },
      {
        name: 'Hazelnut Latte',
        slug: 'hazelnut-latte',
        cat: 'specialty-coffee',
        price: 510,
        short: 'Roasted Piedmont hazelnut syrup swirled with espresso and velvety milk.',
        full: 'Toasty, nutty aroma paired seamlessly with medium-roast Kenyan espresso.',
        notes: ['Roasted Hazelnut', 'Kenyan Espresso', 'Creamy Milk'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/hazelnut-latte.jpg',
      },
      {
        name: 'Brown Sugar Espresso Latte',
        slug: 'brown-sugar-espresso-latte',
        cat: 'specialty-coffee',
        price: 530,
        short: 'Shaken iced espresso with cinnamon-kissed brown sugar syrup and milk foam.',
        full: 'Vigorous ice-shaken espresso with caramelized brown sugar and silky oat or dairy milk.',
        notes: ['Shaken Espresso', 'Brown Sugar Syrup', 'Warm Spice'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/brown-sugar-espresso-latte.jpg',
      },
      {
        name: 'Classic Cappuccino',
        slug: 'classic-cappuccino',
        cat: 'specialty-coffee',
        price: 390,
        short: 'Hot barista-crafted espresso balanced with thick steamed microfoam.',
        full: 'Served warm in our café cup or takeaway sleeve with cocoa dusting and rich crema.',
        notes: ['Steamed Microfoam', 'Kenyan Espresso', 'Cocoa Dust'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/classic-cappuccino.jpg',
      },

      // E. SIGNATURE BOBA (6)
      {
        name: 'Brown Sugar Tiger Milk',
        slug: 'brown-sugar-tiger-milk',
        cat: 'signature-boba',
        price: 640,
        short: 'Caffeine-free fresh milk streaked with torched brown sugar, cream cap, and double pearls.',
        full: 'Rich tiger-stripe caramelized syrup hugging chilled cream-topped milk and warm extra-chewy brown sugar pearls.',
        notes: ['Double Boba Pearls', 'Salted Cream Cap', 'Caffeine-Free'],
        defToppings: ['Tapioca Pearls', 'Cheese Foam'],
        bestseller: 1, seasonal: 0, caffeineFree: 1,
        img: '/drinks/brown-sugar-tiger-milk.jpg',
      },
      {
        name: 'Oreo Cookie Milk Tea',
        slug: 'oreo-cookie-milk-tea',
        cat: 'signature-boba',
        price: 620,
        short: 'Creamy roasted milk tea topped with salted cheese foam and crushed Oreo crumble.',
        full: 'Cookies-and-cream indulgence layered with chewy boba pearls and thick whipped cheese foam.',
        notes: ['Crushed Oreo', 'Cheese Foam', 'Chewy Pearls'],
        defToppings: ['Tapioca Pearls', 'Cheese Foam'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/src/assets/images/drink_oreo_boba_1796369298383.jpg',
      },
      {
        name: 'Crème Brûlée Milk Tea',
        slug: 'creme-brulee-milk-tea',
        cat: 'signature-boba',
        price: 660,
        short: 'Silky custard milk tea crowned with caramelized torched sugar foam and pearls.',
        full: 'Dessert in a cup—caramel custard foam torched lightly to golden crackle over warm tapioca.',
        notes: ['Torched Sugar Crust', 'Vanilla Custard', 'Assam Milk Tea'],
        defToppings: ['Tapioca Pearls', 'Cheese Foam'],
        bestseller: 0, seasonal: 1, caffeineFree: 0,
        img: '/src/assets/images/drink_creme_brulee_boba_1796369299477.jpg',
      },
      {
        name: 'Strawberry Cheesecake Boba',
        slug: 'strawberry-cheesecake-boba',
        cat: 'signature-boba',
        price: 650,
        short: 'Fresh strawberry milk swirled with whipped cream cheese foam and biscuit crumble.',
        full: 'Rich berry compote meets savoury-sweet cream cheese mousse and golden graham crumble.',
        notes: ['Strawberry Swirl', 'Cream Cheese Foam', 'Biscuit Crumble'],
        defToppings: ['Tapioca Pearls', 'Cheese Foam'],
        bestseller: 0, seasonal: 1, caffeineFree: 1,
        img: '/drinks/strawberry-cheesecake-boba.jpg',
      },
      {
        name: 'Coconut Cloud Boba',
        slug: 'coconut-cloud-boba',
        cat: 'signature-boba',
        price: 620,
        short: 'Dreamy pastel butterfly-pea coconut milk crowned with toasted coconut foam.',
        full: 'Naturally coloured sky-blue butterfly pea tea blended with chilled coconut milk and coconut jelly.',
        notes: ['Butterfly Pea', 'Toasted Coconut Cloud', 'Caffeine-Free'],
        defToppings: ['Coconut Jelly'],
        bestseller: 0, seasonal: 1, caffeineFree: 1,
        img: '/src/assets/images/drink_coconut_cloud_boba_1796369299574.jpg',
      },
      {
        name: 'Chocolate Fudge Milk Tea',
        slug: 'chocolate-fudge-milk-tea',
        cat: 'signature-boba',
        price: 600,
        short: 'Belgian cocoa milk tea with dark fudge walls and warm tapioca pearls.',
        full: 'Velvety chocolate fudge lines the cup before meeting iced cocoa milk tea and boba.',
        notes: ['Dark Cocoa Fudge', 'Silky Milk Tea', 'Warm Boba'],
        defToppings: ['Tapioca Pearls'],
        bestseller: 0, seasonal: 0, caffeineFree: 0,
        img: '/drinks/chocolate-fudge-milk-tea.jpg',
      },

      // F. REFRESHERS AND SMOOTHIES (6)
      {
        name: 'Mango Smoothie',
        slug: 'mango-smoothie',
        cat: 'refreshers-smoothies',
        price: 550,
        short: 'Thick blended Kenyan mango smoothie topped with soft cream cloud and mango pearls.',
        full: 'Pure sun-ripened mango blended ice-cold into a silky smoothie finished with mango popping boba.',
        notes: ['Ripe Kenyan Mango', 'Cream Cloud', 'Caffeine-Free'],
        defToppings: ['Popping Boba'],
        bestseller: 1, seasonal: 0, caffeineFree: 1,
        img: '/src/assets/images/drink_mango_smoothie_1796368393695.jpg',
      },
      {
        name: 'Strawberry Banana Smoothie',
        slug: 'strawberry-banana-smoothie',
        cat: 'refreshers-smoothies',
        price: 540,
        short: 'Creamy blended sweet bananas and Limuru strawberries.',
        full: 'Wholesome, naturally sweet fruit smoothie blended velvety smooth to order.',
        notes: ['Limuru Strawberries', 'Sweet Banana', 'Caffeine-Free'],
        defToppings: [],
        bestseller: 0, seasonal: 0, caffeineFree: 1,
        img: '/drinks/strawberry-banana-smoothie.jpg',
      },
      {
        name: 'Blueberry Smoothie',
        slug: 'blueberry-smoothie',
        cat: 'refreshers-smoothies',
        price: 580,
        short: 'Antioxidant-rich wild blueberries blended with chilled yogurt-milk cream.',
        full: 'Vibrant purple berry blend finished with a delicate cream swirl.',
        notes: ['Wild Blueberries', 'Velvet Cream', 'Caffeine-Free'],
        defToppings: ['Popping Boba'],
        bestseller: 0, seasonal: 0, caffeineFree: 1,
        img: '/src/assets/images/drink_blueberry_smoothie_1796369300118.jpg',
      },
      {
        name: 'Peach Iced Refresher',
        slug: 'peach-iced-refresher',
        cat: 'refreshers-smoothies',
        price: 460,
        short: 'Light sparkling white peach cooler with mint and popping pearls.',
        full: 'Crisp, caffeine-free chilled peach nectar brightened with sparkling water and lime.',
        notes: ['White Peach', 'Sparkling Cool', 'Caffeine-Free'],
        defToppings: ['Popping Boba'],
        bestseller: 0, seasonal: 1, caffeineFree: 1,
        img: '/drinks/peach-iced-refresher.jpg',
      },
      {
        name: 'Pineapple Coconut Smoothie',
        slug: 'pineapple-coconut-smoothie',
        cat: 'refreshers-smoothies',
        price: 560,
        short: 'Tropical Thika pineapple blended creamy with chilled coconut milk.',
        full: 'Coastal holiday vibes in a cup—bright pineapple balanced with rich coconut cream.',
        notes: ['Thika Pineapple', 'Coconut Cream', 'Caffeine-Free'],
        defToppings: ['Coconut Jelly'],
        bestseller: 0, seasonal: 0, caffeineFree: 1,
        img: '/drinks/pineapple-coconut-smoothie.jpg',
      },
      {
        name: 'Passion Fruit Refresher',
        slug: 'passion-fruit-refresher',
        cat: 'refreshers-smoothies',
        price: 450,
        short: 'Sparkling passion fruit and lime citrus cooler—zero caffeine, pure zing.',
        full: 'Real Kenyan passion fruit pulp shaken over ice with sparkling water and garden mint.',
        notes: ['Passion Fruit Pulp', 'Garden Mint', 'Caffeine-Free'],
        defToppings: ['Aloe Vera'],
        bestseller: 0, seasonal: 0, caffeineFree: 1,
        img: '/drinks/passion-fruit-refresher.jpg',
      },
    ];

    const insertDrink = db.prepare(`
      INSERT INTO drinks (
        name, slug, category_id, price_ksh, large_upcharge_ksh,
        short_description, full_description, notes_json, default_toppings_json,
        stock_quantity, is_bestseller, is_seasonal, is_caffeine_free, image_url
      ) VALUES (?, ?, ?, ?, 100, ?, ?, ?, ?, 60, ?, ?, ?, ?)
    `);

    for (const d of allDrinks) {
      insertDrink.run(
        d.name,
        d.slug,
        catMap[d.cat],
        d.price,
        d.short,
        d.full,
        JSON.stringify(d.notes),
        JSON.stringify(d.defToppings),
        d.bestseller,
        d.seasonal,
        d.caffeineFree,
        d.img
      );
    }

    // Seed authentic Nairobi café reviews
    const drinkRows = db.prepare('SELECT id, slug FROM drinks').all() as Array<{ id: number; slug: string }>;
    const drinkMap = Object.fromEntries(drinkRows.map((d) => [d.slug, d.id]));
    const seedReviews = [
      {
        drinkId: drinkMap['classic-brown-sugar-milk-tea'],
        authorName: 'Zainab Ali',
        location: 'Westlands, Nairobi',
        rating: 5,
        title: 'Best chewy pearls in Nairobi',
        comment: 'The brown sugar pearls actually arrive warm and chewy, and 50% sugar hits the exact sweet spot.',
      },
      {
        drinkId: drinkMap['iced-strawberry-matcha'],
        authorName: 'Tasha Wambui',
        location: 'Kilimani, Nairobi',
        rating: 5,
        title: 'Oat milk upgrade is unreal',
        comment: 'Ordered Large with Oat Milk and 50% sugar—smooth ceremonial matcha with real strawberry bits at the bottom.',
      },
      {
        drinkId: drinkMap['passion-fruit-green-tea'],
        authorName: 'Kevin Kiprop',
        location: 'Kileleshwa, Nairobi',
        rating: 5,
        title: 'So refreshing after lectures',
        comment: 'Crisp jasmine tea with real passion seeds and popping boba. Delivered fast via rider.',
      },
      {
        drinkId: drinkMap['iced-caramel-latte'],
        authorName: 'Brian Njoroge',
        location: 'CBD, Nairobi',
        rating: 5,
        title: 'Proper Kenyan AA espresso punch',
        comment: 'Not watery like most iced coffees—smooth espresso and house caramel.',
      },
    ];
    const insertRev = db.prepare(
      'INSERT INTO reviews (drink_id, user_id, author_name, location, rating, title, comment, verified_purchase) VALUES (?, NULL, ?, ?, ?, ?, ?, 1)'
    );
    for (const r of seedReviews) {
      if (r.drinkId) insertRev.run(r.drinkId, r.authorName, r.location, r.rating, r.title, r.comment);
    }

    db.exec(`
      UPDATE drinks
      SET
        review_count = (SELECT COUNT(*) FROM reviews WHERE reviews.drink_id = drinks.id),
        rating_avg = COALESCE((SELECT ROUND(AVG(rating), 1) FROM reviews WHERE reviews.drink_id = drinks.id), 4.9);
    `);
  }

  const discCount = db.prepare('SELECT COUNT(*) as cnt FROM discount_codes').get() as { cnt: number };
  if (discCount.cnt === 0) {
    const insertDisc = db.prepare(
      'INSERT INTO discount_codes (code, discount_percent, min_purchase_ksh, expires_at, active) VALUES (?, ?, ?, ?, 1)'
    );
    insertDisc.run('BLOOM10', 10, 600, '2027-12-31');
    insertDisc.run('MATCHA15', 15, 1200, '2027-12-31');
    insertDisc.run('CAMPUS20', 20, 2000, '2027-12-31');
  }

  // Upgrade any legacy .svg drink image paths in existing databases to photorealistic .jpg photos
  const studioPhotoOverrides: Record<string, string> = {
    'taro-milk-tea': '/src/assets/images/drink_taro_milk_tea_1796369297799.jpg',
    'thai-milk-tea': '/src/assets/images/drink_thai_milk_tea_1796369299073.jpg',
    'oreo-cookie-milk-tea': '/src/assets/images/drink_oreo_boba_1796369298383.jpg',
    'creme-brulee-milk-tea': '/src/assets/images/drink_creme_brulee_boba_1796369299477.jpg',
    'coconut-cloud-boba': '/src/assets/images/drink_coconut_cloud_boba_1796369299574.jpg',
    'blueberry-smoothie': '/src/assets/images/drink_blueberry_smoothie_1796369300118.jpg',
  };
  const updateDrinkImg = db.prepare('UPDATE drinks SET image_url = ? WHERE slug = ? AND image_url LIKE ?');
  for (const [slug, photoUrl] of Object.entries(studioPhotoOverrides)) {
    updateDrinkImg.run(photoUrl, slug, '%.svg');
  }
  db.exec(`
    UPDATE drinks
    SET image_url = REPLACE(image_url, '.svg', '.jpg')
    WHERE image_url LIKE '/drinks/%.svg';
    UPDATE order_items
    SET drink_image = REPLACE(drink_image, '.svg', '.jpg')
    WHERE drink_image LIKE '/drinks/%.svg';
  `);
}

export function formatDrinkRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    categoryId: Number(row.category_id),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    categorySlug: row.category_slug ? String(row.category_slug) : undefined,
    priceKsh: Number(row.price_ksh),
    largeUpchargeKsh: Number(row.large_upcharge_ksh ?? 100),
    shortDescription: String(row.short_description),
    fullDescription: String(row.full_description),
    notes: JSON.parse(String(row.notes_json || '[]')) as string[],
    defaultToppings: JSON.parse(String(row.default_toppings_json || '[]')) as string[],
    stockQuantity: Number(row.stock_quantity),
    isBestseller: Boolean(row.is_bestseller),
    isSeasonal: Boolean(row.is_seasonal),
    isCaffeineFree: Boolean(row.is_caffeine_free),
    imageUrl: String(row.image_url),
    ratingAvg: Number(row.rating_avg),
    reviewCount: Number(row.review_count),
    createdAt: String(row.created_at),
  };
}
