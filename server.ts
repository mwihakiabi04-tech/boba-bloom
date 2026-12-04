import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { db, initializeDatabase, formatDrinkRow } from './server/db.ts';
import {
  attachUser,
  formatUserRow,
  hasAdminClaimedOrConfigured,
  hashPassword,
  requireAdmin,
  requireAuth,
  signAuthToken,
  verifyEnvAdminPasscode,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  initiateMpesaStkPush,
  isCardLiveConfigured,
  isMpesaLiveConfigured,
  normalizeKenyanPhone,
  processMpesaCallback,
  type DarajaCallbackBody,
} from './server/payments.ts';
import type { DeliveryOption, DrinkCustomisation, PaymentMethod, StoreSettings } from './src/types.ts';
import { buildCustomisationSummary, calculateCustomisedPrice } from './src/utils/boba.ts';

dotenv.config();
initializeDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(attachUser);

function getStoreSettings(): StoreSettings {
  const rows = db.prepare('SELECT key, value FROM store_settings').all() as Array<{ key: string; value: string }>;
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    codEnabled: map['cod_enabled'] !== 'false',
    nairobiDeliveryFeeKsh: Number(map['nairobi_delivery_fee_ksh'] ?? 200),
    upcountryDeliveryFeeKsh: Number(map['upcountry_delivery_fee_ksh'] ?? 400),
    pickupFeeKsh: Number(map['pickup_fee_ksh'] ?? 0),
    freeDeliveryThresholdKsh: Number(map['free_delivery_threshold_ksh'] ?? 2000),
    mpesaMode: isMpesaLiveConfigured() ? 'live' : 'sandbox',
    cardMode: isCardLiveConfigured() ? 'live' : 'sandbox',
  };
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', brand: 'Boba Bloom' });
});

app.get('/api/store/settings', (_req, res) => {
  res.json(getStoreSettings());
});

app.get('/api/categories', (_req, res) => {
  const categories = db
    .prepare('SELECT id, name, slug, description, display_order as displayOrder FROM categories ORDER BY display_order ASC, id ASC')
    .all();
  res.json({ categories });
});

// Drinks Menu & Filtering
app.get('/api/drinks', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const bestseller = req.query.bestseller === 'true';
  const seasonal = req.query.seasonal === 'true';
  const caffeineFree = req.query.caffeineFree === 'true';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';

  let orderBy = 'd.is_bestseller DESC, d.review_count DESC, d.id ASC';
  if (sort === 'price_asc') orderBy = 'd.price_ksh ASC';
  else if (sort === 'price_desc') orderBy = 'd.price_ksh DESC';
  else if (sort === 'newest') orderBy = 'd.id DESC';

  const rows = db
    .prepare(
      `SELECT d.*, c.name as category_name, c.slug as category_slug
       FROM drinks d
       JOIN categories c ON d.category_id = c.id
       ORDER BY ${orderBy}`
    )
    .all() as Array<Record<string, unknown>>;

  let drinks = rows.map(formatDrinkRow);
  if (category && category !== 'all') drinks = drinks.filter((d) => d.categorySlug === category);
  if (bestseller) drinks = drinks.filter((d) => d.isBestseller);
  if (seasonal) drinks = drinks.filter((d) => d.isSeasonal);
  if (caffeineFree) drinks = drinks.filter((d) => d.isCaffeineFree);
  if (search) {
    drinks = drinks.filter(
      (d) =>
        d.name.toLowerCase().includes(search) ||
        d.shortDescription.toLowerCase().includes(search) ||
        d.notes.some((n) => n.toLowerCase().includes(search)) ||
        (d.categoryName && d.categoryName.toLowerCase().includes(search))
    );
  }

  res.json({ drinks });
});

app.get('/api/drinks/:slug', (req, res) => {
  const row = db
    .prepare(
      `SELECT d.*, c.name as category_name, c.slug as category_slug
       FROM drinks d
       JOIN categories c ON d.category_id = c.id
       WHERE d.slug = ?`
    )
    .get(req.params.slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Drink not found.' });
    return;
  }

  const drink = formatDrinkRow(row);
  const reviewRows = db
    .prepare(
      `SELECT id, drink_id as drinkId, user_id as userId, author_name as authorName,
              location, rating, title, comment, verified_purchase as verifiedPurchase, created_at as createdAt
       FROM reviews WHERE drink_id = ? ORDER BY id DESC`
    )
    .all(drink.id) as Array<Record<string, unknown>>;

  const reviews = reviewRows.map((r) => ({ ...r, verifiedPurchase: Boolean(r.verifiedPurchase) }));

  const relatedRows = db
    .prepare(
      `SELECT d.*, c.name as category_name, c.slug as category_slug
       FROM drinks d JOIN categories c ON d.category_id = c.id
       WHERE d.id != ? AND d.category_id = ? LIMIT 3`
    )
    .all(drink.id, drink.categoryId) as Array<Record<string, unknown>>;

  res.json({ drink, reviews, related: relatedRows.map(formatDrinkRow) });
});

app.post('/api/drinks/:id/reviews', (req: AuthenticatedRequest, res) => {
  const drinkId = Number(req.params.id);
  const { authorName, location, rating, title, comment } = req.body as {
    authorName?: string;
    location?: string;
    rating?: number;
    title?: string;
    comment?: string;
  };
  const exists = db.prepare('SELECT id FROM drinks WHERE id = ?').get(drinkId);
  if (!exists) {
    res.status(404).json({ error: 'Drink not found.' });
    return;
  }
  const finalName = (req.user?.fullName || authorName || '').trim();
  const numRating = Number(rating);
  if (!finalName || !title?.trim() || !comment?.trim() || Number.isNaN(numRating) || numRating < 1 || numRating > 5) {
    res.status(400).json({ error: 'Provide your name, rating (1-5), title, and comment.' });
    return;
  }

  const insert = db
    .prepare(
      'INSERT INTO reviews (drink_id, user_id, author_name, location, rating, title, comment, verified_purchase) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(drinkId, req.user?.id || null, finalName, (location || 'Nairobi').trim(), Math.round(numRating), title.trim(), comment.trim(), req.user ? 1 : 0);

  db.prepare(
    `UPDATE drinks
     SET review_count = (SELECT COUNT(*) FROM reviews WHERE drink_id = ?),
         rating_avg = COALESCE((SELECT ROUND(AVG(rating), 1) FROM reviews WHERE drink_id = ?), 4.9)
     WHERE id = ?`
  ).run(drinkId, drinkId, drinkId);

  const created = db
    .prepare(
      `SELECT id, drink_id as drinkId, user_id as userId, author_name as authorName,
              location, rating, title, comment, verified_purchase as verifiedPurchase, created_at as createdAt
       FROM reviews WHERE id = ?`
    )
    .get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json({ review: { ...created, verifiedPurchase: Boolean(created.verifiedPurchase) } });
});

// Discounts
app.post('/api/discounts/validate', (req, res) => {
  const { code, subtotalKsh } = req.body as { code?: string; subtotalKsh?: number };
  if (!code?.trim()) {
    res.status(400).json({ error: 'Enter a promo code.' });
    return;
  }
  const normalized = code.trim().toUpperCase();
  const row = db
    .prepare('SELECT * FROM discount_codes WHERE UPPER(code) = ? AND active = 1')
    .get(normalized) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Promo code is invalid or inactive.' });
    return;
  }
  if (row.expires_at && new Date(String(row.expires_at)) < new Date()) {
    res.status(400).json({ error: 'Promo code has expired.' });
    return;
  }
  const minPurchase = Number(row.min_purchase_ksh || 0);
  const sub = Number(subtotalKsh || 0);
  if (sub < minPurchase) {
    res.status(400).json({ error: `Minimum order of KSh ${minPurchase.toLocaleString()} required for ${normalized}.` });
    return;
  }
  const percent = Number(row.discount_percent);
  res.json({
    valid: true,
    code: String(row.code),
    discountPercent: percent,
    discountKsh: Math.round((sub * percent) / 100),
  });
});

// Auth
app.post('/api/auth/register', (req, res) => {
  const { fullName, email, phone, password } = req.body as {
    fullName?: string;
    email?: string;
    phone?: string;
    password?: string;
  };
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    res.status(400).json({ error: 'Enter your full name, valid email, and password (min 6 characters).' });
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const insert = db
    .prepare("INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')")
    .run(fullName.trim(), normalizedEmail, (phone || '').trim(), hashPassword(password));
  const row = db
    .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(insert.lastInsertRowid) as Record<string, unknown>;
  const user = formatUserRow(row);
  res.status(201).json({ user, token: signAuthToken(user.id, user.role) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase()) as
    | Record<string, unknown>
    | undefined;
  if (!row || !verifyPassword(password, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const user = formatUserRow(row);
  res.json({ user, token: signAuthToken(user.id, user.role) });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

// Customer Protected Routes
app.patch('/api/account/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { fullName, phone } = req.body as { fullName?: string; phone?: string };
  if (!fullName?.trim()) {
    res.status(400).json({ error: 'Name is required.' });
    return;
  }
  db.prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?').run(
    fullName.trim(),
    (phone || '').trim(),
    req.user!.id
  );
  const row = db
    .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(req.user!.id) as Record<string, unknown>;
  res.json({ user: formatUserRow(row) });
});

app.get('/api/account/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json({ orders: orders.map(formatOrderRow) });
});

app.get('/api/account/favourites', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT d.*, c.name as category_name, c.slug as category_slug
       FROM favourites f
       JOIN drinks d ON f.drink_id = d.id
       JOIN categories c ON d.category_id = c.id
       WHERE f.user_id = ? ORDER BY f.id DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json({ drinks: rows.map(formatDrinkRow) });
});

app.post('/api/account/favourites/:drinkId', requireAuth, (req: AuthenticatedRequest, res) => {
  const drinkId = Number(req.params.drinkId);
  if (!db.prepare('SELECT id FROM drinks WHERE id = ?').get(drinkId)) {
    res.status(404).json({ error: 'Drink not found.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO favourites (user_id, drink_id) VALUES (?, ?)').run(req.user!.id, drinkId);
  res.status(201).json({ success: true });
});

app.delete('/api/account/favourites/:drinkId', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM favourites WHERE user_id = ? AND drink_id = ?').run(
    req.user!.id,
    Number(req.params.drinkId)
  );
  res.json({ success: true });
});

function formatOrderRow(row: Record<string, unknown>) {
  const items = db
    .prepare(
      `SELECT id, order_id as orderId, drink_id as drinkId, drink_name as drinkName,
              drink_image as drinkImage, customisation_json as customisationJson,
              customisation_summary as customisationSummary, unit_price_ksh as unitPriceKsh,
              quantity, line_total_ksh as lineTotalKsh
       FROM order_items WHERE order_id = ?`
    )
    .all(Number(row.id));

  return {
    id: Number(row.id),
    orderNumber: String(row.order_number),
    userId: row.user_id !== null ? Number(row.user_id) : null,
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone),
    county: String(row.county),
    townEstate: String(row.town_estate),
    deliveryAddress: String(row.delivery_address),
    deliveryInstructions: String(row.delivery_instructions || ''),
    deliveryOption: String(row.delivery_option) as DeliveryOption,
    deliveryFeeKsh: Number(row.delivery_fee_ksh),
    subtotalKsh: Number(row.subtotal_ksh),
    discountCode: row.discount_code ? String(row.discount_code) : null,
    discountKsh: Number(row.discount_ksh),
    totalKsh: Number(row.total_ksh),
    paymentMethod: String(row.payment_method) as PaymentMethod,
    paymentStatus: String(row.payment_status),
    orderStatus: String(row.order_status),
    mpesaReceipt: row.mpesa_receipt ? String(row.mpesa_receipt) : null,
    checkoutRequestId: row.checkout_request_id ? String(row.checkout_request_id) : null,
    createdAt: String(row.created_at),
    items,
  };
}

// Orders & Kenyan Checkout
app.post('/api/orders', (req: AuthenticatedRequest, res) => {
  const {
    customerName,
    customerEmail,
    customerPhone,
    county,
    townEstate,
    deliveryAddress,
    deliveryInstructions,
    deliveryOption,
    discountCode,
    paymentMethod,
    items,
  } = req.body as {
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    county?: string;
    townEstate?: string;
    deliveryAddress?: string;
    deliveryInstructions?: string;
    deliveryOption?: DeliveryOption;
    discountCode?: string;
    paymentMethod?: PaymentMethod;
    items?: Array<{ drinkId: number; quantity: number; customisation: DrinkCustomisation }>;
  };

  if (
    !customerName?.trim() ||
    !customerEmail?.trim() ||
    !customerPhone?.trim() ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    res.status(400).json({ error: 'Customer contact details and at least one drink are required.' });
    return;
  }

  const delOpt: DeliveryOption =
    deliveryOption === 'upcountry' || deliveryOption === 'pickup' ? deliveryOption : 'nairobi';
  if (delOpt !== 'pickup' && (!townEstate?.trim() || !deliveryAddress?.trim())) {
    res.status(400).json({ error: 'Please provide your delivery estate and address.' });
    return;
  }

  const normalizedPhone = normalizeKenyanPhone(customerPhone);
  if (!normalizedPhone) {
    res.status(400).json({ error: 'Enter a valid Kenyan phone number (e.g. +254712345678 or 0712345678).' });
    return;
  }

  const settings = getStoreSettings();
  const method: PaymentMethod = paymentMethod === 'card' || paymentMethod === 'cod' ? paymentMethod : 'mpesa';
  if (method === 'cod' && !settings.codEnabled) {
    res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
    return;
  }

  db.exec('BEGIN');
  try {
    let subtotalKsh = 0;
    const verifiedItems: Array<{
      drinkId: number;
      drinkName: string;
      drinkImage: string;
      customisationJson: string;
      customisationSummary: string;
      unitPriceKsh: number;
      quantity: number;
      lineTotalKsh: number;
    }> = [];

    for (const item of items) {
      const qty = Math.floor(Number(item.quantity));
      if (!item.drinkId || qty <= 0 || !item.customisation) {
        throw new Error('Invalid drink order item.');
      }
      const drink = db
        .prepare('SELECT id, name, price_ksh, large_upcharge_ksh, stock_quantity, image_url FROM drinks WHERE id = ?')
        .get(Number(item.drinkId)) as
        | {
            id: number;
            name: string;
            price_ksh: number;
            large_upcharge_ksh: number;
            stock_quantity: number;
            image_url: string;
          }
        | undefined;
      if (!drink) throw new Error('Selected drink not found.');
      if (drink.stock_quantity < qty) {
        throw new Error(`Insufficient stock for ${drink.name}. Only ${drink.stock_quantity} left.`);
      }

      // Server-side authoritative price calculation for size, milk, and toppings
      const unitPrice = calculateCustomisedPrice(drink.price_ksh, drink.large_upcharge_ksh, item.customisation);
      const lineTotal = unitPrice * qty;
      subtotalKsh += lineTotal;

      verifiedItems.push({
        drinkId: drink.id,
        drinkName: drink.name,
        drinkImage: drink.image_url,
        customisationJson: JSON.stringify(item.customisation),
        customisationSummary: buildCustomisationSummary(item.customisation),
        unitPriceKsh: unitPrice,
        quantity: qty,
        lineTotalKsh: lineTotal,
      });

      db.prepare('UPDATE drinks SET stock_quantity = stock_quantity - ? WHERE id = ?').run(qty, drink.id);
    }

    let appliedCode: string | null = null;
    let discountKsh = 0;
    if (discountCode?.trim()) {
      const disc = db
        .prepare('SELECT * FROM discount_codes WHERE UPPER(code) = ? AND active = 1')
        .get(discountCode.trim().toUpperCase()) as Record<string, unknown> | undefined;
      if (disc) {
        const expired = disc.expires_at && new Date(String(disc.expires_at)) < new Date();
        const minReq = Number(disc.min_purchase_ksh || 0);
        if (!expired && subtotalKsh >= minReq) {
          appliedCode = String(disc.code);
          discountKsh = Math.round((subtotalKsh * Number(disc.discount_percent)) / 100);
          db.prepare('UPDATE discount_codes SET usage_count = usage_count + 1 WHERE id = ?').run(Number(disc.id));
        }
      }
    }

    const afterDisc = Math.max(0, subtotalKsh - discountKsh);
    const deliveryFeeKsh =
      delOpt === 'pickup'
        ? settings.pickupFeeKsh
        : delOpt === 'nairobi'
        ? afterDisc >= settings.freeDeliveryThresholdKsh
          ? 0
          : settings.nairobiDeliveryFeeKsh
        : settings.upcountryDeliveryFeeKsh;

    const totalKsh = afterDisc + deliveryFeeKsh;
    const orderNumber = `BB-${new Date().getFullYear().toString().slice(-2)}${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const initPayStatus = method === 'cod' ? 'pending_cod' : 'pending';
    const initOrderStatus = method === 'cod' ? 'preparing' : 'pending';

    const insertOrder = db
      .prepare(
        `INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone,
          county, town_estate, delivery_address, delivery_instructions,
          delivery_option, delivery_fee_ksh, subtotal_ksh, discount_code, discount_ksh,
          total_ksh, payment_method, payment_status, order_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderNumber,
        req.user?.id || null,
        customerName.trim(),
        customerEmail.trim().toLowerCase(),
        normalizedPhone,
        (county || 'Nairobi').trim(),
        delOpt === 'pickup' ? 'Westlands Café Pickup' : (townEstate || '').trim(),
        delOpt === 'pickup' ? 'Boba Bloom Café, Westlands, Nairobi' : (deliveryAddress || '').trim(),
        (deliveryInstructions || '').trim(),
        delOpt,
        deliveryFeeKsh,
        subtotalKsh,
        appliedCode,
        discountKsh,
        totalKsh,
        method,
        initPayStatus,
        initOrderStatus
      );

    const orderId = Number(insertOrder.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items (
        order_id, drink_id, drink_name, drink_image, customisation_json,
        customisation_summary, unit_price_ksh, quantity, line_total_ksh
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const vi of verifiedItems) {
      insertItem.run(
        orderId,
        vi.drinkId,
        vi.drinkName,
        vi.drinkImage,
        vi.customisationJson,
        vi.customisationSummary,
        vi.unitPriceKsh,
        vi.quantity,
        vi.lineTotalKsh
      );
    }

    db.exec('COMMIT');
    const createdRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
    res.status(201).json({ order: formatOrderRow(createdRow) });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to place order.' });
  }
});

app.get('/api/orders/:orderNumber', (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(req.params.orderNumber.trim()) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const emailQuery = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
  const isAdmin = req.user?.role === 'admin';
  const isOwner = req.user && row.user_id !== null && Number(row.user_id) === req.user.id;
  const emailMatches = emailQuery && String(row.customer_email).toLowerCase() === emailQuery;
  if (!isAdmin && !isOwner && !emailMatches) {
    res.status(403).json({ error: 'Enter the matching order email or sign in to view this order.' });
    return;
  }
  res.json({ order: formatOrderRow(row) });
});

// M-Pesa & Card Payments
app.post('/api/payments/mpesa/stkpush', async (req, res) => {
  const { orderNumber, phone } = req.body as { orderNumber?: string; phone?: string };
  if (!orderNumber?.trim()) {
    res.status(400).json({ error: 'Order number is required.' });
    return;
  }
  const order = db
    .prepare('SELECT id, order_number, customer_phone, total_ksh, payment_status FROM orders WHERE order_number = ?')
    .get(orderNumber.trim()) as
    | { id: number; order_number: string; customer_phone: string; total_ksh: number; payment_status: string }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.payment_status === 'paid') {
    res.status(400).json({ error: 'Order is already paid.' });
    return;
  }
  try {
    const result = await initiateMpesaStkPush({
      orderId: order.id,
      orderNumber: order.order_number,
      phone: phone || order.customer_phone,
      amountKsh: order.total_ksh,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'M-Pesa initiation failed.' });
  }
});

app.post('/api/payments/mpesa/callback', (req, res) => {
  try {
    const result = processMpesaCallback(req.body as DarajaCallbackBody);
    res.json({ ResultCode: 0, ResultDesc: result.message });
  } catch (err) {
    res.status(400).json({ ResultCode: 1, ResultDesc: err instanceof Error ? err.message : 'Rejected' });
  }
});

app.post('/api/payments/mpesa/sandbox-confirm', (req, res) => {
  if (isMpesaLiveConfigured()) {
    res.status(403).json({ error: 'Sandbox disabled while live Daraja credentials are active.' });
    return;
  }
  const { checkoutRequestId, approve } = req.body as { checkoutRequestId?: string; approve?: boolean };
  if (!checkoutRequestId) {
    res.status(400).json({ error: 'Missing checkoutRequestId.' });
    return;
  }
  const payment = db
    .prepare('SELECT amount_ksh, phone, merchant_request_id, is_sandbox FROM payments WHERE checkout_request_id = ?')
    .get(checkoutRequestId) as
    | { amount_ksh: number; phone: string; merchant_request_id: string; is_sandbox: number }
    | undefined;
  if (!payment || payment.is_sandbox !== 1) {
    res.status(404).json({ error: 'Sandbox session not found.' });
    return;
  }
  const receipt = `BB${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const cbBody: DarajaCallbackBody = approve
    ? {
        Body: {
          stkCallback: {
            MerchantRequestID: payment.merchant_request_id,
            CheckoutRequestID: checkoutRequestId,
            ResultCode: 0,
            ResultDesc: 'Success',
            CallbackMetadata: {
              Item: [
                { Name: 'Amount', Value: payment.amount_ksh },
                { Name: 'MpesaReceiptNumber', Value: receipt },
                { Name: 'PhoneNumber', Value: payment.phone },
              ],
            },
          },
        },
      }
    : {
        Body: {
          stkCallback: {
            MerchantRequestID: payment.merchant_request_id,
            CheckoutRequestID: checkoutRequestId,
            ResultCode: 1032,
            ResultDesc: 'Cancelled by user.',
          },
        },
      };
  try {
    res.json(processMpesaCallback(cbBody));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Verification failed.' });
  }
});

app.post('/api/payments/card/initiate', (req, res) => {
  const { orderNumber } = req.body as { orderNumber?: string };
  const order = db.prepare('SELECT id, order_number, total_ksh FROM orders WHERE order_number = ?').get(orderNumber?.trim() || '') as
    | { id: number; order_number: string; total_ksh: number }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const ref = `BBCARD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const isSandbox = !isCardLiveConfigured();
  db.prepare("INSERT INTO payments (order_id, provider, reference, amount_ksh, status, is_sandbox) VALUES (?, ?, ?, ?, 'pending', ?)").run(
    order.id,
    process.env.CARD_GATEWAY_PROVIDER || 'flutterwave',
    ref,
    order.total_ksh,
    isSandbox ? 1 : 0
  );
  res.json({ isSandbox, provider: process.env.CARD_GATEWAY_PROVIDER || 'flutterwave', reference: ref, amountKsh: order.total_ksh });
});

app.post('/api/payments/card/verify', (req, res) => {
  const { reference, approve } = req.body as { reference?: string; approve?: boolean };
  const payment = db.prepare('SELECT id, order_id, is_sandbox FROM payments WHERE reference = ?').get(reference?.trim() || '') as
    | { id: number; order_id: number; is_sandbox: number }
    | undefined;
  if (!payment) {
    res.status(404).json({ error: 'Payment session not found.' });
    return;
  }
  db.exec('BEGIN');
  try {
    if (approve !== false) {
      db.prepare("UPDATE payments SET status = 'paid', updated_at = datetime('now') WHERE id = ?").run(payment.id);
      db.prepare("UPDATE orders SET payment_status = 'paid', order_status = 'preparing', mpesa_receipt = ? WHERE id = ?").run(
        reference!.trim(),
        payment.order_id
      );
      db.exec('COMMIT');
      res.json({ status: 'paid', reference: reference!.trim(), message: 'Card payment authorized! Preparing your drinks.' });
    } else {
      db.prepare("UPDATE payments SET status = 'failed', updated_at = datetime('now') WHERE id = ?").run(payment.id);
      db.prepare("UPDATE orders SET payment_status = 'failed' WHERE id = ?").run(payment.order_id);
      db.exec('COMMIT');
      res.json({ status: 'failed', message: 'Card authorization cancelled.' });
    }
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Card verification failed.' });
  }
});

// Newsletter & Contact
app.post('/api/newsletter', (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email?.trim() || !email.includes('@')) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(email.trim().toLowerCase());
  res.status(201).json({ message: 'Welcome to Boba Bloom! Use code BLOOM10 for 10% off your sip.' });
});

app.post('/api/contact', (req, res) => {
  const { name, email, phone, subject, message } = req.body as {
    name?: string;
    email?: string;
    phone?: string;
    subject?: string;
    message?: string;
  };
  if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Please fill in all required contact fields.' });
    return;
  }
  db.prepare('INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)').run(
    name.trim(),
    email.trim(),
    (phone || '').trim(),
    subject.trim(),
    message.trim()
  );
  res.status(201).json({ message: 'Thanks for reaching out! Our Nairobi café baristas will respond shortly.' });
});

// Admin Auth & Protected Endpoints
app.get('/api/admin/status', (req: AuthenticatedRequest, res) => {
  res.json({
    adminConfigured: hasAdminClaimedOrConfigured(),
    envPasscodeActive: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    isAdminAuthenticated: req.user?.role === 'admin',
  });
});

app.post('/api/admin/claim', (req, res) => {
  if (hasAdminClaimedOrConfigured()) {
    res.status(403).json({ error: 'Admin account already configured.' });
    return;
  }
  const { fullName, email, password } = req.body as { fullName?: string; email?: string; password?: string };
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 8) {
    res.status(400).json({ error: 'Full name, admin email, and password (min 8 chars) required.' });
    return;
  }
  const normalized = email.trim().toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(normalized)) {
    res.status(409).json({ error: 'Email already used by a customer account.' });
    return;
  }
  const insert = db
    .prepare("INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, '', ?, 'admin')")
    .run(fullName.trim(), normalized, hashPassword(password));
  const row = db
    .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(insert.lastInsertRowid) as Record<string, unknown>;
  const user = formatUserRow(row);
  res.status(201).json({ user, token: signAuthToken(user.id, 'admin') });
});

app.post('/api/admin/login', (req, res) => {
  const { email, password, passcode } = req.body as { email?: string; password?: string; passcode?: string };
  if (passcode && verifyEnvAdminPasscode(passcode)) {
    let adminRow = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as Record<string, unknown> | undefined;
    if (!adminRow) {
      const ins = db
        .prepare("INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, '', ?, 'admin')")
        .run('Café Manager', 'admin@bobabloom.co.ke', hashPassword(crypto.randomBytes(24).toString('hex')));
      adminRow = db.prepare('SELECT * FROM users WHERE id = ?').get(ins.lastInsertRowid) as Record<string, unknown>;
    }
    const user = formatUserRow(adminRow);
    res.json({ user, token: signAuthToken(user.id, 'admin') });
    return;
  }
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Admin email and password required.' });
    return;
  }
  const row = db
    .prepare("SELECT * FROM users WHERE email = ? AND role = 'admin'")
    .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
  if (!row || !verifyPassword(password, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid admin credentials.' });
    return;
  }
  const user = formatUserRow(row);
  res.json({ user, token: signAuthToken(user.id, 'admin') });
});

app.get('/api/admin/analytics', requireAdmin, (_req, res) => {
  const rev = db
    .prepare("SELECT COALESCE(SUM(total_ksh), 0) as totalSales, COUNT(*) as totalOrders FROM orders WHERE order_status != 'cancelled'")
    .get() as { totalSales: number; totalOrders: number };
  const paid = db
    .prepare("SELECT COALESCE(SUM(total_ksh), 0) as paidRevenue FROM orders WHERE payment_status = 'paid'")
    .get() as { paidRevenue: number };
  const cust = db.prepare("SELECT COUNT(*) as totalCustomers FROM users WHERE role = 'customer'").get() as {
    totalCustomers: number;
  };
  const lowStock = db
    .prepare(
      `SELECT d.*, c.name as category_name, c.slug as category_slug
       FROM drinks d JOIN categories c ON d.category_id = c.id
       WHERE d.stock_quantity <= 15 ORDER BY d.stock_quantity ASC`
    )
    .all() as Array<Record<string, unknown>>;
  const bestSelling = db
    .prepare(
      `SELECT oi.drink_id as drinkId, oi.drink_name as drinkName,
              SUM(oi.quantity) as unitsSold, SUM(oi.line_total_ksh) as revenueKsh
       FROM order_items oi JOIN orders o ON oi.order_id = o.id
       WHERE o.order_status != 'cancelled'
       GROUP BY oi.drink_id ORDER BY unitsSold DESC LIMIT 5`
    )
    .all();
  res.json({
    totalSalesKsh: Number(rev.totalSales),
    paidRevenueKsh: Number(paid.paidRevenue),
    totalOrders: Number(rev.totalOrders),
    totalCustomers: Number(cust.totalCustomers),
    lowStockDrinks: lowStock.map(formatDrinkRow),
    bestSelling,
  });
});

app.post('/api/admin/upload-image', requireAdmin, (req, res) => {
  const { filename, dataUrl } = req.body as { filename?: string; dataUrl?: string };
  const match = dataUrl ? /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl) : null;
  if (!match) {
    res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are permitted.' });
    return;
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const baseName = slugify(path.basename(filename || 'drink', path.extname(filename || 'drink'))) || 'drink';
  const safeName = `${baseName}-${Date.now()}.${ext}`;
  const target = path.resolve(UPLOADS_DIR, safeName);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 3 * 1024 * 1024) {
    res.status(400).json({ error: 'Image must be under 3 MB.' });
    return;
  }
  fs.writeFileSync(target, buf);
  res.status(201).json({ imageUrl: `/uploads/${safeName}` });
});

app.post('/api/admin/drinks', requireAdmin, (req, res) => {
  const d = req.body as {
    name?: string;
    categoryId?: number;
    priceKsh?: number;
    largeUpchargeKsh?: number;
    shortDescription?: string;
    fullDescription?: string;
    stockQuantity?: number;
    isBestseller?: boolean;
    isSeasonal?: boolean;
    isCaffeineFree?: boolean;
    imageUrl?: string;
  };
  if (!d.name?.trim() || !d.categoryId || !d.priceKsh || !d.shortDescription?.trim()) {
    res.status(400).json({ error: 'Drink name, category, price, and description are required.' });
    return;
  }
  const base = slugify(d.name.trim());
  const exists = db.prepare('SELECT id FROM drinks WHERE slug = ?').get(base);
  const slug = exists ? `${base}-${Date.now().toString().slice(-4)}` : base;
  const img = d.imageUrl?.trim() || '/src/assets/images/drink_brown_sugar_boba_1796368391989.jpg';

  const insert = db
    .prepare(
      `INSERT INTO drinks (
        name, slug, category_id, price_ksh, large_upcharge_ksh,
        short_description, full_description, stock_quantity,
        is_bestseller, is_seasonal, is_caffeine_free, image_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.name.trim(),
      slug,
      Number(d.categoryId),
      Number(d.priceKsh),
      Number(d.largeUpchargeKsh ?? 100),
      d.shortDescription.trim(),
      (d.fullDescription || d.shortDescription).trim(),
      Number(d.stockQuantity ?? 40),
      d.isBestseller ? 1 : 0,
      d.isSeasonal ? 1 : 0,
      d.isCaffeineFree ? 1 : 0,
      img
    );
  const created = db
    .prepare('SELECT d.*, c.name as category_name, c.slug as category_slug FROM drinks d JOIN categories c ON d.category_id = c.id WHERE d.id = ?')
    .get(insert.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json({ drink: formatDrinkRow(created) });
});

app.put('/api/admin/drinks/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM drinks WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Drink not found.' });
    return;
  }
  const d = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE drinks SET
      name = ?, category_id = ?, price_ksh = ?, large_upcharge_ksh = ?,
      short_description = ?, full_description = ?, stock_quantity = ?,
      is_bestseller = ?, is_seasonal = ?, is_caffeine_free = ?, image_url = ?
     WHERE id = ?`
  ).run(
    typeof d.name === 'string' && d.name.trim() ? d.name.trim() : String(existing.name),
    d.categoryId ? Number(d.categoryId) : Number(existing.category_id),
    d.priceKsh !== undefined ? Number(d.priceKsh) : Number(existing.price_ksh),
    d.largeUpchargeKsh !== undefined ? Number(d.largeUpchargeKsh) : Number(existing.large_upcharge_ksh),
    typeof d.shortDescription === 'string' ? d.shortDescription : String(existing.short_description),
    typeof d.fullDescription === 'string' ? d.fullDescription : String(existing.full_description),
    d.stockQuantity !== undefined ? Number(d.stockQuantity) : Number(existing.stock_quantity),
    d.isBestseller !== undefined ? (d.isBestseller ? 1 : 0) : Number(existing.is_bestseller),
    d.isSeasonal !== undefined ? (d.isSeasonal ? 1 : 0) : Number(existing.is_seasonal),
    d.isCaffeineFree !== undefined ? (d.isCaffeineFree ? 1 : 0) : Number(existing.is_caffeine_free),
    typeof d.imageUrl === 'string' && d.imageUrl.trim() ? d.imageUrl.trim() : String(existing.image_url),
    id
  );
  const updated = db
    .prepare('SELECT d.*, c.name as category_name, c.slug as category_slug FROM drinks d JOIN categories c ON d.category_id = c.id WHERE d.id = ?')
    .get(id) as Record<string, unknown>;
  res.json({ drink: formatDrinkRow(updated) });
});

app.delete('/api/admin/drinks/:id', requireAdmin, (req, res) => {
  try {
    db.prepare('DELETE FROM drinks WHERE id = ?').run(Number(req.params.id));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: 'Cannot delete a drink linked to past orders; set stock to 0 instead.' });
  }
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  res.json({ orders: rows.map(formatOrderRow) });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { orderStatus, paymentStatus } = req.body as { orderStatus?: string; paymentStatus?: string };
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const validOrd = ['pending', 'preparing', 'ready', 'dispatched', 'delivered', 'cancelled'];
  const validPay = ['pending', 'paid', 'failed', 'pending_cod'];
  const nextOrd = orderStatus && validOrd.includes(orderStatus) ? orderStatus : String(existing.order_status);
  const nextPay = paymentStatus && validPay.includes(paymentStatus) ? paymentStatus : String(existing.payment_status);
  db.prepare('UPDATE orders SET order_status = ?, payment_status = ? WHERE id = ?').run(nextOrd, nextPay, id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({ order: formatOrderRow(updated) });
});

app.get('/api/admin/discounts', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM discount_codes ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  res.json({
    discounts: rows.map((r) => ({
      id: Number(r.id),
      code: String(r.code),
      discountPercent: Number(r.discount_percent),
      minPurchaseKsh: Number(r.min_purchase_ksh),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      active: Boolean(r.active),
      usageCount: Number(r.usage_count),
      createdAt: String(r.created_at),
    })),
  });
});

app.post('/api/admin/discounts', requireAdmin, (req, res) => {
  const { code, discountPercent, minPurchaseKsh, expiresAt } = req.body as {
    code?: string;
    discountPercent?: number;
    minPurchaseKsh?: number;
    expiresAt?: string;
  };
  if (!code?.trim() || !discountPercent || discountPercent < 1 || discountPercent > 90) {
    res.status(400).json({ error: 'Valid code and percentage (1–90%) required.' });
    return;
  }
  try {
    const ins = db
      .prepare('INSERT INTO discount_codes (code, discount_percent, min_purchase_ksh, expires_at, active) VALUES (?, ?, ?, ?, 1)')
      .run(code.trim().toUpperCase(), Number(discountPercent), Number(minPurchaseKsh || 0), expiresAt || null);
    const created = db.prepare('SELECT * FROM discount_codes WHERE id = ?').get(ins.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json({
      discount: {
        id: Number(created.id),
        code: String(created.code),
        discountPercent: Number(created.discount_percent),
        minPurchaseKsh: Number(created.min_purchase_ksh),
        expiresAt: created.expires_at ? String(created.expires_at) : null,
        active: Boolean(created.active),
        usageCount: Number(created.usage_count),
        createdAt: String(created.created_at),
      },
    });
  } catch {
    res.status(409).json({ error: 'Discount code already exists.' });
  }
});

app.patch('/api/admin/discounts/:id', requireAdmin, (req, res) => {
  const { active } = req.body as { active?: boolean };
  db.prepare('UPDATE discount_codes SET active = ? WHERE id = ?').run(active ? 1 : 0, Number(req.params.id));
  res.json({ success: true });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const { codEnabled, nairobiDeliveryFeeKsh, upcountryDeliveryFeeKsh, freeDeliveryThresholdKsh } =
    req.body as Partial<StoreSettings>;
  const upsert = db.prepare('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)');
  if (typeof codEnabled === 'boolean') upsert.run('cod_enabled', String(codEnabled));
  if (nairobiDeliveryFeeKsh !== undefined) upsert.run('nairobi_delivery_fee_ksh', String(Math.max(0, Number(nairobiDeliveryFeeKsh))));
  if (upcountryDeliveryFeeKsh !== undefined) upsert.run('upcountry_delivery_fee_ksh', String(Math.max(0, Number(upcountryDeliveryFeeKsh))));
  if (freeDeliveryThresholdKsh !== undefined) upsert.run('free_delivery_threshold_ksh', String(Math.max(0, Number(freeDeliveryThresholdKsh))));
  res.json(getStoreSettings());
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Boba Bloom server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
