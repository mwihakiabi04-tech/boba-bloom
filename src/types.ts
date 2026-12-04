export type UserRole = 'customer' | 'admin';

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
}

export type DrinkSize = 'Regular' | 'Large';
export type SugarLevel = '0%' | '25%' | '50%' | '75%' | '100%';
export type IceLevel = 'No Ice' | 'Less Ice' | 'Regular Ice' | 'Extra Ice';
export type MilkOption = 'Regular Milk' | 'Oat Milk' | 'Almond Milk' | 'Coconut Milk';
export type ToppingName =
  | 'Tapioca Pearls'
  | 'Popping Boba'
  | 'Grass Jelly'
  | 'Aloe Vera'
  | 'Cheese Foam'
  | 'Coconut Jelly';

export interface DrinkCustomisation {
  size: DrinkSize;
  sugarLevel: SugarLevel;
  iceLevel: IceLevel;
  milkOption: MilkOption;
  toppings: ToppingName[];
}

export interface Drink {
  id: number;
  name: string;
  slug: string;
  categoryId: number;
  categoryName?: string;
  categorySlug?: string;
  priceKsh: number;
  largeUpchargeKsh: number;
  shortDescription: string;
  fullDescription: string;
  notes: string[];
  defaultToppings: ToppingName[];
  stockQuantity: number;
  isBestseller: boolean;
  isSeasonal: boolean;
  isCaffeineFree: boolean;
  imageUrl: string;
  ratingAvg: number;
  reviewCount: number;
  createdAt: string;
}

export interface Review {
  id: number;
  drinkId: number;
  userId: number | null;
  authorName: string;
  location: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface CartItem {
  cartItemId: string;
  drinkId: number;
  slug: string;
  name: string;
  imageUrl: string;
  basePriceKsh: number;
  largeUpchargeKsh: number;
  stockQuantity: number;
  quantity: number;
  customisation: DrinkCustomisation;
  unitPriceKsh: number;
}

export interface DiscountCode {
  id: number;
  code: string;
  discountPercent: number;
  minPurchaseKsh: number;
  expiresAt: string | null;
  active: boolean;
  usageCount: number;
  createdAt: string;
}

export type DeliveryOption = 'nairobi' | 'upcountry' | 'pickup';
export type PaymentMethod = 'mpesa' | 'card' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'pending_cod';
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'dispatched' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: number;
  orderId: number;
  drinkId: number;
  drinkName: string;
  drinkImage: string;
  customisationJson: string;
  customisationSummary: string;
  unitPriceKsh: number;
  quantity: number;
  lineTotalKsh: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  county: string;
  townEstate: string;
  deliveryAddress: string;
  deliveryInstructions: string;
  deliveryOption: DeliveryOption;
  deliveryFeeKsh: number;
  subtotalKsh: number;
  discountCode: string | null;
  discountKsh: number;
  totalKsh: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  mpesaReceipt: string | null;
  checkoutRequestId: string | null;
  createdAt: string;
  items?: OrderItem[];
}

export interface StoreSettings {
  codEnabled: boolean;
  nairobiDeliveryFeeKsh: number;
  upcountryDeliveryFeeKsh: number;
  pickupFeeKsh: number;
  freeDeliveryThresholdKsh: number;
  mpesaMode: 'live' | 'sandbox';
  cardMode: 'live' | 'sandbox';
}
