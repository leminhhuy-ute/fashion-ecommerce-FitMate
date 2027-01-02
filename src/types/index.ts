export interface ProductVariant {
  size: string;
  color: string;
  colorHex: string;
  stock: number;
}

export interface ColorOption {
  slug: string;
  colorKey: string;
  label: string;
  hex: string;
  image: string;
  images: string[];
  linkedProductId?: string;
  variants: ProductVariant[];
}

export interface SizeChartRow {
  size: string;
  minHeight?: number;
  maxHeight?: number;
  minWeight?: number;
  maxWeight?: number;
  chest?: number;
  waist?: number;
  hip?: number;
  length?: number;
  shoulder?: number;
  footCm?: number;
  note?: string;
}

export interface OutfitComboItem {
  id: string;
  sku?: string | null;
  name: string;
  category: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory';
  color?: string;
  colorLabel: string;
  colorHex: string;
  image: string;
  isCloset: boolean;
  price: number;
}

export interface GeneratedOutfit {
  id: string;
  items: OutfitComboItem[];
  harmony: number;
  score: number;
  occasions?: string[];
  primaryOccasionLabel: string;
  primaryStyleLabel?: string;
  explanation?: string;
}

export interface OutfitValueData {
  productId: string;
  sku: string;
  productName: string;
  price: number;
  inStock: boolean;
  newOutfitsCount: number;
  costPerNewOutfit: number | null;
  costPerNewOutfitLabel: string;
  fitSummary?: string;
  styleMatchScore: number;
  ranking?: { P: number; V: number; M: number; I: number; S: number };
  outfits: GeneratedOutfit[];
  disclaimer: string;
}

export interface Product {
  createdAt?: string;
  releasedAt?: string;
  id: string;
  sku: string;
  brand?: string;
  gender?: 'nam' | 'nu' | 'unisex';
  name: string;
  subtitle: string;
  category: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory';
  subCategory: string;
  color: string;
  colorLabel: string;
  colorHex: string;
  pattern: string;
  material: string;
  fit: string;
  fitLabel: string;
  styles: string[];
  occasions: string[];
  price: number;
  costPrice: number;
  originalPrice: number;
  image: string;
  images?: string[];
  /** A 3D model uploaded in the admin form. Products without it may still have one that ships with the site. */
  model3d?: { url: string; bytes: number; version: string };
  reviewVideo?: {
    platform: 'tiktok' | 'youtube_shorts' | 'youtube';
    videoId: string;
    url: string;
    embedUrl: string;
    author: string;
    title: string;
    thumbnail?: string;
    localVideo?: string;
    poster?: string;
  };
  tryOn2D: {
    enabled: boolean;
    silhouette: string;
    colorHex: string;
    accentHex?: string;
    collar?: string;
    striped?: boolean;
  };
  variants: ProductVariant[];
  colorOptions?: ColorOption[];
  highlights?: string[];
  sizeChart: SizeChartRow[];
  featured: boolean;
  badge: string | null;
  rating: number;
  reviewCount: number;
  soldCount: number;
  tryOnCount: number;
  description: string;
  totalStock?: number;
  inStock?: boolean;
  discontinued?: boolean;
  discontinuedAt?: string;
  personalFit?: {
    score: number;
    badge: string;
    reason: string;
  };
  fitAdvisory?: {
    label: string;
    bias: 'runs_small' | 'runs_large' | 'true_to_size';
    updatedBy?: string;
    updatedAt?: string;
  } | null;
  outfitValue?: OutfitValueData;
}

export interface SavedOutfit {
  id: string;
  userId?: string;
  title: string;
  occasion: string;
  itemIds: string[];
  notes?: string;
  createdAt: string;
  totalPrice?: number;
  items?: Array<{
    id: string;
    name: string;
    category: string;
    price: number;
    image: string;
    colorLabel: string;
    sizes: string[];
  }>;
}

export interface RmaRequest {
  id: string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  userId?: string | null;
  productId: string;
  productName: string;
  oldSize: string;
  targetSize: string;
  quantity: number;
  color?: string;
  colorSlug?: string;
  reason: string;
  refundAccount?: string;
  status: 'pending' | 'approved' | 'rejected';
  staffNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface ClosetItem {
  id: string;
  sku?: string;
  name: string;
  category: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory';
  subCategory: string;
  color: string;
  colorLabel: string;
  colorHex: string;
  pattern: string;
  styles: string[];
  occasions: string[];
  image: string;
  source: 'uploaded' | 'purchased';
  confirmedByUser: boolean;
  addedAt: string;
}

export interface FitMateCredits {
  balance: number;
  monthlyQuota: number;
  quotaResetDate: string;
  reservePerCreditVnd: number;
  loyaltyPoints: number;
  ledger: Array<{
    id: string;
    task: string;
    tier: number;
    creditsDelta: number;
    costVnd: number;
    cached: boolean;
    createdAt: string;
  }>;
}

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  streetLine: string;
  fullAddress: string;
  wardCode?: string;
  isDefault: boolean;
}

export interface Voucher {
  id: string;
  code: string;
  badge?: string;
  title: string;
  description: string;
  type: 'fixed' | 'percent' | 'freeship';
  value: number;
  minSubtotal: number;
  minItems: number;
  memberOnly: boolean;
  active: boolean;
  createdAt?: string;
  maxUses?: number;
  usedCount?: number;
  expiresAt?: string;
}

export interface UserProfile {
  name: string;
  styles: string[];
  favoriteColors: string[];
  occasions: string[];
  defaultBudget: number | null;
  bodyType?: string | null;
  skinTone?: string | null;
  wishlistIds?: string[];
  savedAddresses?: SavedAddress[];
  personalColor: {
    season: string;
    label: string;
    recommendedColors: string[];
    confirmed: boolean;
  } | null;
  measurements: {
    heightCm: number;
    weightKg: number;
    chestCm?: number;
    waistCm?: number;
    fitPreference: 'slim' | 'regular' | 'relaxed';
  } | null;
  marketingOptIn: boolean;
  savedOutfits: Array<{
    id: string;
    title: string;
    savedAt: string;
    items: OutfitComboItem[];
    totalShopCost: number;
  }>;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  colorHex: string;
  colorSlug?: string;
  price: number;
  quantity: number;
  image: string;
  source?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: 'order' | 'points' | 'promo' | 'review' | 'restock';
  title: string;
  body: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface FlashSaleConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  /** Empty when the sale starts at once */
  startsAt?: string | null;
  endsAt: string;
  productIds: string[];
  discountPct?: number;
}

export interface ProductReview {
  id: string;
  author: string;
  rating: number;
  fit: 'tight' | 'perfect' | 'loose';
  purchasedSize: string;
  heightCm?: number;
  weightKg?: number;
  comment: string;
  photos?: string[];
  adminReply?: {
    text: string;
    repliedBy: string;
    repliedAt: string;
  } | null;
  hidden?: boolean;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface Order {
  id: string;
  userId?: string | null;
  createdAt: string;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
  };
  delivery?: {
    provinceCode: string;
    wardCode: string;
    location: { lat: number; lng: number } | null;
  } | null;
  deliveryMethod?: 'shipping' | 'pickup';
  shippingSpeed?: 'standard' | 'express_2h';
  pickupStore?: string | null;
  items: Array<{
    productId: string;
    sku: string;
    name: string;
    size: string;
    color: string;
    price: number;
    costPrice?: number;
    colorSlug?: string;
    returned?: boolean;
    quantity: number;
    image: string;
  }>;
  subtotal: number;
  discount: number;
  promoCode?: string;
  pointsUsed?: number;
  pointsDiscount?: number;
  giftWrap?: boolean;
  giftFee?: number;
  giftMessage?: string;
  vatInvoice?: {
    companyName: string;
    taxId: string;
    email: string;
  } | null;
  shippingFee: number;
  freeShippingReason?: 'inner_city' | 'threshold' | 'voucher' | null;
  total: number;
  paymentMethod: string;
  paymentStatus: 'paid' | 'pending' | 'refunded' | 'failed';
  transactionRef?: string | null;
  status: 'confirmed' | 'packing' | 'shipping' | 'delivered' | 'returned' | 'cancelled';
  customerNote?: string;
  exchangeRequest?: {
    status?: 'pending' | 'approved' | 'rejected';
    reason: string;
    targetSize?: string;
    /** The order line it is about */
    itemIndex?: number;
    refundAccount?: string;
    staffNote?: string;
    createdAt: string;
  } | null;
  /** Money the shop still has to send back, and what it has sent back */
  refundDue?: number;
  refundedAmount?: number;
  fulfillment?: {
    packedBy: string;
    packedAt: string;
    carrier: string;
    trackingCode: string;
    verifiedAllSizes: boolean;
    verifiedCount: number;
    note?: string;
  } | null;
  /** The call that confirms a cash order before it is packed */
  codCall?: { result: 'confirmed' | 'no_answer'; attempts: number; by: string; at: string };
  codRisk?: {
    level: 'low' | 'medium' | 'high';
    score: number;
    label: string;
    reason: string;
    isCod: boolean;
    cancelledCount: number;
    returnedCount: number;
    completedCount: number;
  };
  source: string;
  addedToCloset: boolean;
  fitFeedback: {
    rating: number;
    fit: 'tight' | 'perfect' | 'loose';
    comment: string;
  } | null;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  role: 'member' | 'staff' | 'admin';
  tier: string;
  referralCode?: string;
  /** Set while this member is an approved affiliate partner. */
  affiliateCode?: string;
  vouchers: string[];
  createdAt: string;
  /** Signed in with a temporary password from the admin: the back office stays closed until it is changed. */
  mustChangePassword?: boolean;
}

export interface AffiliateSettings {
  enabled: boolean;
  /** Commission in percent for each product group. */
  rates: Record<Product['category'], number>;
  /** Extra percent on single products, by product id. */
  xtra: Record<string, number>;
  /** Zero: no cap. */
  maxPerOrder: number;
  holdDays: number;
  minPayout: number;
}
export interface AffiliateBank { bankName: string; accountNo: string; accountName: string }
export type AffiliateStatus = 'pending' | 'available' | 'requested' | 'paid' | 'clawback' | 'void';

export interface AffiliatePartner {
  id: string;
  code: string;
  status: 'pending' | 'active' | 'paused' | 'rejected';
  channel: string;
  bank: AffiliateBank;
  note: string;
  createdAt: string;
}

export interface AffiliateSummary {
  clicks: number;
  orders: number;
  revenue: number;
  pending: number;
  available: number;
  requested: number;
  paid: number;
  clawback: number;
}

export interface AffiliatePayout {
  id: string;
  amount: number;
  tax: number;
  /** What is transferred: the amount after tax. */
  net: number;
  orderCount: number;
  bank: AffiliateBank;
  status: 'requested' | 'paid' | 'rejected';
  note?: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

interface AffiliateCommission {
  id: string;
  createdAt: string;
  base: number;
  /** The buyer bought the product the link opened. */
  direct: boolean;
  commission: number;
  status: AffiliateStatus;
}

export interface AffiliateView {
  settings: AffiliateSettings;
  partner: AffiliatePartner | null;
  summary?: AffiliateSummary;
  clicks?: Array<{ day: string; subId: string; count: number }>;
  commissions?: Array<AffiliateCommission & {
    items: Array<{ name: string; quantity: number }>;
    subId: string;
    newBuyer: boolean;
    availableAt: string;
  }>;
  payouts?: AffiliatePayout[];
}

export interface AdminAffiliateView {
  settings: AffiliateSettings;
  partners: Array<AffiliatePartner & { name: string; email: string; phone: string; summary: AffiliateSummary }>;
  payouts: Array<AffiliatePayout & { partnerName: string }>;
  orders: Array<AffiliateCommission & { partnerName: string }>;
}

export type KolPlatform = 'youtube' | 'tiktok' | 'facebook' | 'instagram' | 'other';
export type KolVerdict = 'rehire' | 'views_only' | 'weak' | 'no_data' | 'reference';

/** Ratios are null when there is nothing to divide by. */
export interface KolResult {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  interactions: number;
  clicks: number;
  orders: number;
  revenue: number;
  commission: number;
  goodsCost: number;
  fee: number;
  giftCost: number;
  /** Fee, gifts and commission. */
  cost: number;
  engagementPct: number | null;
  costPer1000Views: number | null;
  costPerInteraction: number | null;
  costPerOrder: number | null;
  revenuePerCost: number | null;
  /** Revenue less the cost of the goods and the cost above. */
  profit: number;
}

export interface KolProfileInput {
  name: string;
  platform: KolPlatform;
  channelUrl: string;
  followers: number;
  contact: string;
  note: string;
  /** The affiliate partner whose link this KOL uses. Empty: orders cannot be counted. */
  partnerId: string;
  /** A channel the shop only follows: never hired, so no cost, link or verdict. */
  reference: boolean;
}

export interface KolProfile extends KolProfileInput {
  id: string;
  partnerCode: string;
  linkActive: boolean;
  campaigns: number;
  posted: number;
  result: KolResult;
  verdict: KolVerdict;
  reason: string;
}

export interface KolCampaignInput {
  name: string;
  startDate: string;
  endDate: string;
  budget: number;
  productIds: string[];
  note: string;
}

export interface KolCampaign extends KolCampaignInput {
  id: string;
  status: 'upcoming' | 'running' | 'ended';
  overdue: number;
  /** Posts that are online. */
  posted: number;
  /** Every KOL in it is a reference channel. */
  reference: boolean;
  members: Array<{ kolId: string; fee: number; giftCost: number; result: KolResult }>;
  result: KolResult;
}

/** Null: the page does not show this number. */
export interface KolStat { date: string; views: number; likes: number | null; comments: number | null; shares: number | null; source: 'manual' | 'youtube' }

export interface KolPostInput {
  title: string;
  platform: KolPlatform;
  productId: string;
  deadline: string;
  /** Empty until the post is online. */
  url: string;
  postedAt: string;
  subId: string;
}

export interface KolPost extends KolPostInput {
  id: string;
  campaignId: string;
  kolId: string;
  overdue: boolean;
  /** Made up for the demo, so there is no page to open. */
  sample?: boolean;
  stats: KolStat[];
  result: Pick<KolResult, 'views' | 'clicks' | 'orders' | 'revenue' | 'commission' | 'engagementPct'> & Pick<KolStat, 'likes' | 'comments' | 'shares'>;
}

export interface AdminKolView {
  today: string;
  youtubeReady: boolean;
  kols: KolProfile[];
  campaigns: KolCampaign[];
  posts: KolPost[];
  partners: Array<{ id: string; code: string; name: string }>;
  sync?: { updated: number; missing: string[] };
}

export interface StaffAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'staff' | 'admin';
  locked: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  actionsThisWeek: number;
  recentActions: Array<{ id: string; action: string; target: string; createdAt: string }>;
}

export interface InventoryLedgerEntry {
  id: string;
  productId: string;
  productName: string;
  size: string;
  delta: number;
  stockAfter: number;
  reason: string;
  actor: string;
  createdAt: string;
}

export interface RestockAlert {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  size: string;
  colorSlug?: string;
  color: string;
  createdAt: string;
}

export type User = AuthUser;

export interface FittingSelection {
  top: Product | ClosetItem | null;
  outerwear: Product | ClosetItem | null;
  bottom: Product | ClosetItem | null;
  footwear: Product | ClosetItem | null;
  accessory: Product | ClosetItem | null;
}

/** One piece of work the assistant suggests doing, with the reason. */
export interface AssistantTask {
  urgent: boolean;
  title: string;
  detail: string;
  to: string;
}

export interface AssistantAnswer {
  /** ai: Gemini wrote the text. data: a lookup in the shop's own data. */
  source: 'ai' | 'data';
  text: string;
  items: Array<{ label: string; value: string; note: string; to: string }>;
  links: Array<{ label: string; to: string }>;
}

export interface ReturnAdvice {
  recommend: 'approve' | 'check' | 'reject';
  reasons: string[];
  /** Ready to send when the wanted size is gone. */
  message: string;
  rejectNote: string;
}

export interface VoucherDraft {
  source: 'ai' | 'template';
  notes: string[];
  warning: string;
  voucher: {
    code: string;
    type: Voucher['type'];
    value: number;
    minSubtotal: number;
    memberOnly: boolean;
    maxUses: number | null;
    expiresOn: string;
  };
}
