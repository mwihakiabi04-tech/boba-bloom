# BOBA BLOOM — *Sip Something Beautiful.*

Complete Kenyan bubble tea and specialty coffee e-commerce web application built for Nairobi & Kenya using Kenyan Shillings (`KSh`), full drink customisation, and M-Pesa Daraja payment integration.

## Features
- **42 Handcrafted Drinks with 42 Unique Visuals** across 6 categories: Milk Teas (8), Fruit Teas (8), Matcha Collection (6), Specialty Coffee (8), Signature Boba (6), and Refreshers & Smoothies (6).
- **Live Drink Customiser**: Size (`Regular` / `Large`), Sugar (`0%`–`100%`), Ice Level, Milk Alternatives (`Regular`, `Oat`, `Almond`, `Coconut`), and 6 Toppings (`Tapioca Pearls`, `Popping Boba`, `Grass Jelly`, `Aloe Vera`, `Cheese Foam`, `Coconut Jelly`) with real-time KSh calculation enforced server-side.
- **Kenyan Checkout & M-Pesa STK Push**: `+254` phone validation, Nairobi rider / Kenya courier / Westlands Café pickup options, promo codes (`BLOOM10`, `MATCHA15`, `CAMPUS20`), Safaricom Daraja STK Push (+ local Sandbox simulator when Daraja credentials are unset), card gateway, and configurable Cash on Delivery.
- **Customer Accounts & Order Tracking**: Registration, sign-in, order history with customisation breakdown, favourite drinks, and customer reviews.
- **Protected Café Admin Console** (`/admin`): First-run admin claim (`/api/admin/claim`), sales analytics, low-stock drink alerts, full drink CRUD with PNG/JPEG/WebP image upload, order status management (`pending -> preparing -> ready -> dispatched -> delivered`), promo code management, and delivery/COD settings.

## Local Development
1. Install dependencies: `npm install`
2. Configure `.env` from `.env.example` (optional Daraja M-Pesa credentials; defaults to sandbox mode when unset).
3. Start the Express + Vite server on port `3000`: `npm run dev`
4. Build for production: `npm run build`
