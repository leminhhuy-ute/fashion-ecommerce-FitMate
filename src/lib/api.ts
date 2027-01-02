import { getStorefrontAttribution } from './attribution';
import type {
  AdminAffiliateView, AdminKolView, KolCampaignInput, KolPostInput, KolProfileInput, KolStat, AffiliateBank, AffiliatePartner, AffiliateSettings, AffiliateView, AssistantAnswer, AssistantTask, CartItem, Order, Product,
  ReturnAdvice, StaffAccount, Voucher, VoucherDraft,
} from '../types';

// FitMate 5.0 — Frontend API Client & On-Device Image Analyzer

export interface CheckoutQuote {
  subtotal: number;
  discount: number;
  shippingFee: number;
  freeShippingReason: 'inner_city' | 'threshold' | 'voucher' | null;
  giftFee: number;
  pointsUsed: number;
  pointsDiscount: number;
  maxRedeemablePoints: number;
  total: number;
  /** Best saving first; `saving` is what the code takes off compared with using none */
  eligibleVouchers: (Voucher & { saving: number })[];
  voucherError: string | null;
}

export interface CheckoutQuoteInput {
  items: Pick<CartItem, 'productId' | 'size' | 'quantity' | 'colorSlug' | 'color'>[];
  promoCode?: string;
  deliveryMethod?: 'shipping' | 'pickup';
  usePoints?: number;
  giftWrap?: boolean;
  delivery?: { wardCode: string };
}

export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '0đ';
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export function formatDateVi(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

const AUTH_TOKEN_KEY = 'fitmate_auth_token_v52';

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {}
}

const RETRY_WAITS_MS = [400, 1200];

/** Calls that can safely be sent twice are sent again after a dropped connection or a passing server error. */
async function send(url: string, init: RequestInit, repeatable: boolean): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const last = !repeatable || attempt >= RETRY_WAITS_MS.length;
    try {
      const res = await fetch(url, init);
      if (last || res.status < 500) return res;
    } catch (error) {
      if (last) {
        throw Object.assign(new Error('Mất kết nối tới cửa hàng. Bạn kiểm tra mạng rồi thử lại nhé.'), { code: 'NETWORK', cause: error });
      }
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_WAITS_MS[attempt]));
  }
}

async function request<T>(url: string, { repeatable, ...options }: RequestInit & { repeatable?: boolean } = {}): Promise<T> {
  const token = getStoredAuthToken();
  const res = await send(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  }, repeatable ?? (options.method || 'GET') === 'GET');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.error || `Lỗi máy chủ (${res.status})`);
    if (data.code) err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

/** How well each product combines with the shopper's closet, by product id. */
export type OutfitScores = Record<string, { S: number; newOutfitsCount: number }>;

export interface TransferDetails {
  mode: 'live' | 'demo';
  amount: number;
  memo: string;
  bankName: string | null;
  accountNo: string | null;
  accountName: string | null;
  qrText: string;
}

export const api = {
  getMe: () => request<{ user: any; credits?: any }>('/api/auth/me'),
  login: (identifier: string, password: string) =>
    request<any>('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  register: (payload: { name: string; phone: string; email: string; password: string; acceptPrivacy: boolean }) =>
    request<any>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  forgotPassword: (identifier: string) =>
    request<any>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ identifier }) }),
  resetPassword: (token: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),
  logout: () => request<any>('/api/auth/logout', { method: 'POST' }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getNotifications: () => request<{ notifications: any[]; unreadCount: number; pointsHistory: any[] }>('/api/notifications'),
  markAllNotificationsRead: () => request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),
  redeemReward: (rewardId: string) =>
    request<{ ok: boolean; voucher: any; credits: any; message: string }>('/api/rewards/redeem', {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    }),
  subscribeNewsletter: (contact: string, source = 'welcome_popup') =>
    request<{ ok: boolean; voucherCode: string; message: string }>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ contact, source }),
    }),
  getFlashSale: () => request<{ flashSale: any }>('/api/flash-sale'),
  smartSearchProducts: (q: string) =>
    request<{ query: string; chips: string[]; total: number; products: any[] }>(
      `/api/products/smart-search?q=${encodeURIComponent(q)}`
    ),
  getSavedOutfits: () => request<{ outfits: any[] }>('/api/saved-outfits'),
  saveOutfit: (payload: { title: string; occasion?: string; itemIds: string[]; notes?: string }) =>
    request<{ outfit: any; total: number }>('/api/saved-outfits', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSavedOutfit: (id: string) => request<{ ok: boolean }>(`/api/saved-outfits/${id}`, { method: 'DELETE' }),
  updateAdminFlashSale: (payload: any) =>
    request<{ flashSale: any }>('/api/admin/flash-sale', { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminCustomers: () => request<{ customers: any[]; newsletterLeads: any[] }>('/api/admin/customers'),
  grantCustomerPoints: (userId: string, points: number, reason: string) =>
    request<{ ok: boolean; credits: any }>(`/api/admin/customers/${userId}/grant-points`, {
      method: 'POST',
      body: JSON.stringify({ points, reason }),
    }),
  fulfillRestockAlert: (alertId: string) =>
    request<{ ok: boolean; message: string }>(`/api/admin/restock-alerts/${alertId}/fulfill`, { method: 'POST' }),
  getAdminReviews: () => request<{ reviews: any[] }>('/api/admin/reviews'),
  replyAdminReview: (productId: string, reviewId: string, text: string) =>
    request<{ ok: boolean }>(`/api/admin/reviews/${productId}/${reviewId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  toggleHideReview: (productId: string, reviewId: string) =>
    request<{ ok: boolean; hidden: boolean }>(`/api/admin/reviews/${productId}/${reviewId}/hide`, {
      method: 'PATCH',
    }),

  getMeta: () => request<any>('/api/meta'),
  getCartRecommendations: (productIds: string[]) =>
    request<{ products: Product[] }>('/api/products/recommendations', {
      method: 'POST', body: JSON.stringify({ productIds }),
    }),
  getProducts: () => request<{ products: any[] }>('/api/products?outfitValue=false'),
  getOutfitScores: () => request<{ scores: OutfitScores }>('/api/products/outfit-scores'),
  getProduct: (id: string) => request<any>(`/api/products/${id}`),
  addProductReview: (
    id: string,
    payload: {
      author: string;
      rating: number;
      fit: 'tight' | 'perfect' | 'loose';
      purchasedSize: string;
      heightCm?: number;
      weightKg?: number;
      comment: string;
      photos?: string[];
    }
  ) => request<any>(`/api/products/${id}/reviews`, { method: 'POST', body: JSON.stringify(payload) }),
  registerRestockAlert: (id: string, payload: { size: string; color: string; colorSlug?: string }) =>
    request<{ ok: boolean; message: string }>(`/api/products/${id}/restock-alert`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createProduct: (payload: any) => request<any>('/api/products', { method: 'POST', body: JSON.stringify(payload) }),
  /** Sends the .glb file as it is: base64 would make it a third larger. */
  uploadProductModel: (id: string, file: File) =>
    request<{ product: Product }>(`/api/admin/products/${encodeURIComponent(id)}/model`, {
      method: 'PUT', body: file, headers: { 'Content-Type': 'model/gltf-binary' },
    }),
  removeProductModel: (id: string) =>
    request<{ product: Product }>(`/api/admin/products/${encodeURIComponent(id)}/model`, { method: 'DELETE' }),
  updateProduct: (id: string, payload: any) =>
    request<any>(`/api/products/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getCloset: () => request<{ closet: any[] }>('/api/closet'),
  addClosetItem: (payload: any) => request<any>('/api/closet', { method: 'POST', body: JSON.stringify(payload) }),
  updateClosetItem: (id: string, payload: any) =>
    request<any>(`/api/closet/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteClosetItem: (id: string) => request<any>(`/api/closet/${id}`, { method: 'DELETE' }),
  clearCloset: () => request<any>('/api/closet', { method: 'DELETE' }),
  restoreSampleCloset: () => request<any>('/api/closet/restore-sample', { method: 'POST' }),

  getProfile: () => request<{ profile: any; credits: any }>('/api/profile'),
  updateProfile: (payload: any) => request<any>('/api/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  addSavedAddress: (payload: {
    label: string;
    recipientName: string;
    phone: string;
    wardCode: string;
    streetLine: string;
    isDefault?: boolean;
  }) => request<{ profile: any }>('/api/profile/addresses', { method: 'POST', body: JSON.stringify(payload) }),
  setDefaultAddress: (id: string) =>
    request<{ profile: any }>(`/api/profile/addresses/${id}/default`, { method: 'PATCH' }),
  deleteSavedAddress: (id: string) =>
    request<{ profile: any }>(`/api/profile/addresses/${id}`, { method: 'DELETE' }),
  deleteMeasurements: () => request<any>('/api/profile/measurements', { method: 'DELETE' }),
  getVouchers: () => request<{ vouchers: any[] }>('/api/vouchers'),
  createAdminVoucher: (payload: any) =>
    request<{ voucher: any; vouchers: any[] }>('/api/admin/vouchers', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminVoucher: (id: string, payload: any) =>
    request<{ voucher: any; vouchers: any[] }>(`/api/admin/vouchers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAdminVoucher: (id: string) =>
    request<{ vouchers: any[] }>(`/api/admin/vouchers/${id}`, { method: 'DELETE' }),
  getCredits: () => request<any>('/api/credits'),

  runStylist: (payload: {
    prompt?: string;
    budget?: number;
    occasion?: string;
    style?: string;
    gender?: 'all' | 'nam' | 'nu';
    colors?: string[];
    excludedColors?: string[];
    closetItemIds?: string[];
    useAiCompose?: boolean;
    forceAiCompose?: boolean;
    /** The visible controls win over anything parsed from the free-text prompt. */
    controlsOverride?: boolean;
  }) => request<any>('/api/ai/stylist', { method: 'POST', body: JSON.stringify(payload) }),
  sendHybridChat: (
    message: string,
    imageDataUrl?: string | null,
    history?: Array<{ role: 'user' | 'assistant'; text: string; suggestedProductIds?: string[] }>
  ) =>
    request<any>('/api/ai/hybrid-chat', {
      method: 'POST',
      body: JSON.stringify({
        message,
        ...(imageDataUrl ? { imageDataUrl } : {}),
        ...(history && history.length > 0 ? { history } : {}),
      }),
    }),
  compareOutfitValue: (productAId: string, productBId: string) =>
    request<any>('/api/ai/outfit-value/compare', {
      method: 'POST',
      body: JSON.stringify({ productAId, productBId }),
    }),
  buildCapsule: (payload: any) => request<any>('/api/ai/capsule', { method: 'POST', body: JSON.stringify(payload) }),
  runLookFinder: (payload: any) =>
    request<any>('/api/ai/look-finder', { method: 'POST', body: JSON.stringify(payload) }),
  adviseSize: (productId: string, measurements?: any) =>
    request<any>('/api/ai/size-advisor', { method: 'POST', body: JSON.stringify({ productId, measurements }) }),
  runTripPacker: (payload: {
    destination: string;
    days: number;
    gender?: 'all' | 'nam' | 'nu';
    activities?: string[];
    useCloset?: boolean;
  }) => request<any>('/api/ai/trip-packer', { method: 'POST', body: JSON.stringify(payload) }),
  getPolls: (limit = 20) => request<{ polls: any[]; lanIps: string[] }>(`/api/polls?limit=${limit}`),
  getPoll: (id: string, recoverySearch = '') =>
    request<{ poll: any; lanIps: string[] }>(
      `/api/polls/${encodeURIComponent(id)}${recoverySearch ? (recoverySearch.startsWith('?') ? recoverySearch : `?${recoverySearch}`) : ''}`
    ),
  createPoll: (payload: {
    mode?: 'single' | 'compare';
    question: string;
    occasion?: string;
    creatorName?: string;
    optionALabel?: string;
    optionAItemIds: string[];
    optionBLabel?: string;
    optionBItemIds?: string[];
    previewImage?: string | null;
  }) => request<{ poll: any; lanIps: string[] }>('/api/polls', { method: 'POST', body: JSON.stringify(payload) }),
  votePoll: (
    id: string,
    payload: { choice: 'A' | 'B'; voterKey?: string; voterName?: string; comment?: string }
  ) => request<{ poll: any }>(`/api/polls/${encodeURIComponent(id)}/vote`, { method: 'POST', body: JSON.stringify(payload) }),
  getGeminiConfig: () =>
    request<{
      hasKey: boolean;
      maskedKey: string | null;
      source: string;
      model: string;
      models: Array<{ id: string; label: string; badge: string }>;
    }>('/api/ai/gemini-config'),
  saveGeminiConfig: (payload: { apiKey?: string; model?: string }) =>
    request<{
      ok: boolean;
      hasKey: boolean;
      maskedKey: string | null;
      source: string;
      model: string;
      models: Array<{ id: string; label: string; badge: string }>;
      probe: { ok: boolean; status: string; code?: string; message: string; displayName?: string };
    }>('/api/ai/gemini-config', { method: 'POST', body: JSON.stringify(payload) }),
  runPhotoTryOn: (payload: {
    personImage: string;
    productIds: string[];
    garmentImageOverrides?: Record<string, string>;
    garmentNameOverrides?: Record<string, string>;
    customItems?: Array<{ id?: string; name?: string; category?: string; image: string }>;
    quality?: 'instant' | 'gemini' | 'balanced' | 'high';
    geminiModel?: string;
  }) =>
    request<any>('/api/ai/photo-tryon', { method: 'POST', body: JSON.stringify(payload) }),
  trackStorefront: (event: 'view_product' | 'add_to_cart' | 'begin_checkout' | 'ai_chat' | 'ai_stylist' | 'ai_tryon', productId?: string) =>
    request('/api/telemetry', {
      method: 'POST', body: JSON.stringify({ event, productId, ...getStorefrontAttribution() }),
    }).catch(() => {}),
  trackTelemetry: (event: string, productId?: string) =>
    request<any>('/api/telemetry', { method: 'POST', body: JSON.stringify({ event, productId }) }).catch(() => {}),

  getOrders: () => request<{ orders: any[] }>('/api/orders'),
  lookupOrders: (orderId: string, phone: string) =>
    request<{ orders: any[] }>(
      `/api/orders/lookup?orderId=${encodeURIComponent(orderId)}&phone=${encodeURIComponent(phone)}`
    ),
  getCheckoutQuote: (payload: CheckoutQuoteInput) =>
    request<CheckoutQuote>('/api/orders/quote', { method: 'POST', body: JSON.stringify(payload), repeatable: true }),
  searchDeliveryPlace: (street: string, wardCode: string) =>
    request<{ place: { lat: number; lng: number; exact: boolean } | null; unavailable?: boolean }>(
      `/api/geo/search?${new URLSearchParams({ street, wardCode })}`),
  getStreetAt: (lat: number, lng: number) =>
    request<{ street: string }>(`/api/geo/reverse?${new URLSearchParams({ lat: String(lat), lng: String(lng) })}`),
  createOrder: (payload: any, idempotencyKey: string) =>
    request<any>('/api/orders', {
      // The key makes the server return the same order when this is sent twice
      method: 'POST', headers: { 'Idempotency-Key': idempotencyKey }, body: JSON.stringify(payload), repeatable: true,
    }),
  initSandboxPayment: (payload: { provider: 'VNPAY' | 'MOMO'; amount: number; orderMemo: string }) =>
    request<{
      sessionId: string;
      provider: 'VNPAY' | 'MOMO';
      amount: number;
      orderMemo: string;
      expiresAt: number;
      receiver: { bankName: string; accountNo: string; accountName: string; qrText: string } | null;
      testCredentials: { bank: string; cardNo: string; holder: string; otp: string };
    }>('/api/payments/sandbox/init', { method: 'POST', body: JSON.stringify(payload) }),
  verifySandboxPayment: (payload: { sessionId: string; otp: string; cardNo?: string }) =>
    request<{ ok: boolean; sessionId: string; provider: string; transactionRef: string; paidAt: string }>(
      '/api/payments/sandbox/verify',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  getOrderConfirmationEmail: (orderId: string, phone?: string) =>
    request<{
      email: {
        id: string;
        orderId: string;
        recipientEmail: string;
        subject: string;
        htmlBody: string;
        transport: string;
        status: string;
        createdAt: string;
      };
    }>(`/api/orders/${orderId}/confirmation-email${phone ? `?phone=${encodeURIComponent(phone)}` : ''}`),
  /** The shop's one receiving code on the demo screens; null when a code is made for each order instead. */
  getDemoTransferReceiver: () =>
    request<{ receiver: Pick<TransferDetails, 'bankName' | 'accountNo' | 'accountName' | 'qrText'> | null }>('/api/payments/demo-transfer'),
  getTransferDetails: (orderId: string, phone: string) =>
    request<{ transfer: TransferDetails }>(`/api/orders/${encodeURIComponent(orderId)}/transfer?phone=${encodeURIComponent(phone)}`),
  simulateTransfer: (orderId: string, phone: string) =>
    request<{ order: any }>(`/api/orders/${encodeURIComponent(orderId)}/transfer/simulate`, { method: 'POST', body: JSON.stringify({ phone }) }),
  updateOrder: (id: string, payload: any) =>
    request<any>(`/api/orders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  customerOrderAction: (
    id: string,
    payload: {
      action: 'cancel' | 'exchange' | 'update_address';
      reason?: string;
      targetSize?: string;
      itemIndex?: number;
      refundAccount?: string;
      delivery?: { wardCode: string; streetLine: string };
      phone?: string;
    }
  ) => request<{ order: any }>(`/api/orders/${id}/customer-action`, { method: 'POST', body: JSON.stringify(payload) }),
  addOrderToCloset: (id: string) => request<any>(`/api/orders/${id}/add-to-closet`, { method: 'POST' }),

  getAdminAnalytics: () => request<any>('/api/admin/analytics'),
  generateProductCopy: (id: string) =>
    request<{ description: string; seoTitle: string; seoDescription: string; source: 'gemini' | 'template' }>(
      `/api/admin/products/${encodeURIComponent(id)}/ai-copy`,
      { method: 'POST' }
    ),
  getAssistant: () => request<{ aiReady: boolean; briefing: AssistantTask[]; questions: string[] }>('/api/admin/assistant'),
  askAssistant: (question: string, history: Array<{ role: 'user' | 'assistant'; text: string }>) =>
    request<AssistantAnswer>('/api/admin/assistant/ask', { method: 'POST', body: JSON.stringify({ question, history }) }),
  draftReviewReply: (productId: string, reviewId: string) =>
    request<{ text: string; source: 'ai' | 'template' }>('/api/admin/assistant/review-reply', {
      method: 'POST', body: JSON.stringify({ productId, reviewId }),
    }),
  getReturnAdvice: () => request<{ advice: Record<string, ReturnAdvice> }>('/api/admin/assistant/returns'),
  draftVoucher: (goal: string) =>
    request<VoucherDraft>('/api/admin/assistant/voucher', { method: 'POST', body: JSON.stringify({ goal }) }),
  draftAffiliateCaption: (productId: string, channel: string) =>
    request<{ text: string; source: 'ai' | 'template' }>('/api/affiliate/caption', {
      method: 'POST', body: JSON.stringify({ productId, channel }),
    }),
  getAdminRma: () => request<{ rmaRequests: any[] }>('/api/admin/rma'),
  resolveAdminRma: (id: string, payload: { decision: 'approve' | 'reject'; note?: string }) =>
    request<{ ok: boolean; rma: any; rmaRequests: any[]; inventoryLedger: any[] }>(`/api/admin/rma/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminInventoryLedger: (limit = 50) =>
    request<{ ledger: any[]; storageInfo: any }>(`/api/admin/inventory/ledger?limit=${limit}`),
  bulkUpdateInventory: (payload: {
    updates: Array<{ productId: string; colorSlug?: string; size: string; stock?: number; delta?: number }>;
    reason?: string;
  }) =>
    request<{ ok: boolean; applied: any[]; ledger: any[] }>('/api/admin/inventory/bulk', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  setAdminFitAdvisory: (
    productId: string,
    payload: { label?: string; bias?: 'runs_small' | 'runs_large' | 'true_to_size'; clear?: boolean }
  ) =>
    request<{ ok: boolean; product: any }>(`/api/admin/products/${encodeURIComponent(productId)}/fit-advisory`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  triggerAdminClearance: (productId: string, discountPct = 20) =>
    request<{ ok: boolean; product: any; discountPct: number }>(
      `/api/admin/products/${encodeURIComponent(productId)}/clearance`,
      {
        method: 'POST',
        body: JSON.stringify({ discountPct }),
      }
    ),
  recordAffiliateClick: (payload: { code: string; sessionId: string; productId?: string; subId?: string }) =>
    request<{ clickId: string | null; days?: number }>('/api/affiliate/click', { method: 'POST', body: JSON.stringify(payload) }),
  getAffiliate: () => request<AffiliateView>('/api/affiliate'),
  joinAffiliate: (payload: { channel: string; bank: AffiliateBank; acceptTerms: boolean }) =>
    request<AffiliateView>('/api/affiliate/join', { method: 'POST', body: JSON.stringify(payload) }),
  updateAffiliateBank: (bank: AffiliateBank) =>
    request<AffiliateView>('/api/affiliate/bank', { method: 'PUT', body: JSON.stringify(bank) }),
  requestAffiliatePayout: () => request<AffiliateView>('/api/affiliate/payouts', { method: 'POST' }),
  getAdminKol: () => request<AdminKolView>('/api/admin/kol'),
  saveKolProfile: (payload: KolProfileInput, id?: string) =>
    request<AdminKolView>(id ? `/api/admin/kol/profiles/${id}` : '/api/admin/kol/profiles', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) }),
  deleteKolProfile: (id: string) => request<AdminKolView>(`/api/admin/kol/profiles/${id}`, { method: 'DELETE' }),
  saveKolCampaign: (payload: KolCampaignInput, id?: string) =>
    request<AdminKolView>(id ? `/api/admin/kol/campaigns/${id}` : '/api/admin/kol/campaigns', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) }),
  deleteKolCampaign: (id: string) => request<AdminKolView>(`/api/admin/kol/campaigns/${id}`, { method: 'DELETE' }),
  saveKolMember: (campaignId: string, kolId: string, payload: { fee: number; giftCost: number }) =>
    request<AdminKolView>(`/api/admin/kol/campaigns/${campaignId}/members/${kolId}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteKolMember: (campaignId: string, kolId: string) =>
    request<AdminKolView>(`/api/admin/kol/campaigns/${campaignId}/members/${kolId}`, { method: 'DELETE' }),
  addKolPost: (payload: KolPostInput & { campaignId: string; kolId: string }) =>
    request<AdminKolView>('/api/admin/kol/posts', { method: 'POST', body: JSON.stringify(payload) }),
  updateKolPost: (id: string, payload: KolPostInput) =>
    request<AdminKolView>(`/api/admin/kol/posts/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteKolPost: (id: string) => request<AdminKolView>(`/api/admin/kol/posts/${id}`, { method: 'DELETE' }),
  saveKolStats: (id: string, payload: Omit<KolStat, 'source'>) =>
    request<AdminKolView>(`/api/admin/kol/posts/${id}/stats`, { method: 'POST', body: JSON.stringify(payload) }),
  saveManyKolStats: (date: string, entries: Array<Omit<KolStat, 'source' | 'date'> & { id: string }>) =>
    request<AdminKolView>('/api/admin/kol/stats', { method: 'POST', body: JSON.stringify({ date, entries }) }),
  deleteKolStats: (id: string, date: string) => request<AdminKolView>(`/api/admin/kol/posts/${id}/stats/${date}`, { method: 'DELETE' }),
  syncKolYoutube: () => request<AdminKolView>('/api/admin/kol/youtube', { method: 'POST' }),
  getAdminAffiliate: () => request<AdminAffiliateView>('/api/admin/affiliate'),
  updateAdminAffiliateSettings: (payload: Omit<AffiliateSettings, 'xtra'>) =>
    request<AdminAffiliateView>('/api/admin/affiliate/settings', { method: 'PATCH', body: JSON.stringify(payload) }),
  updateAdminAffiliatePartner: (
    id: string,
    payload: { status: AffiliatePartner['status']; note?: string }
  ) =>
    request<AdminAffiliateView>(`/api/admin/affiliate/partners/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  setAdminAffiliateXtra: (productId: string, pct: number) =>
    request<AdminAffiliateView>(`/api/admin/affiliate/xtra/${encodeURIComponent(productId)}`, {
      method: 'PUT',
      body: JSON.stringify({ pct }),
    }),
  resolveAdminAffiliatePayout: (id: string, payload: { decision: 'paid' | 'rejected'; note: string }) =>
    request<AdminAffiliateView>(`/api/admin/affiliate/payouts/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminProducts: () => request<{ products: Product[] }>('/api/admin/products'),
  setProductSelling: (id: string, selling: boolean) =>
    request<{ product: Product }>(`/api/admin/products/${encodeURIComponent(id)}/selling`, {
      method: 'PATCH',
      body: JSON.stringify({ selling }),
    }),
  getAdminStaff: () => request<{ staff: StaffAccount[] }>('/api/admin/staff'),
  createStaff: (payload: { name: string; email: string; phone: string; role: StaffAccount['role'] }) =>
    request<{ staff: StaffAccount; temporaryPassword: string }>('/api/admin/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStaff: (id: string, payload: { role?: StaffAccount['role']; locked?: boolean }) =>
    request<{ staff: StaffAccount }>(`/api/admin/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  resetStaffPassword: (id: string) =>
    request<{ staff: StaffAccount; temporaryPassword: string }>(
      `/api/admin/staff/${encodeURIComponent(id)}/reset-password`,
      { method: 'POST' }
    ),
  setTrackingCode: (orderId: string, trackingCode: string) =>
    request<{ ok: boolean; order: Order }>(`/api/admin/orders/${encodeURIComponent(orderId)}/tracking`, {
      method: 'PATCH',
      body: JSON.stringify({ trackingCode }),
    }),
  packAndShipOrder: (
    orderId: string,
    payload: { verifiedKeys: string[]; carrier: string; trackingCode?: string; note?: string }
  ) =>
    request<{ ok: boolean; order: any }>(`/api/admin/orders/${encodeURIComponent(orderId)}/pack-ship`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  recordCodCall: (orderId: string, result: 'confirmed' | 'no_answer') =>
    request<{ order: any }>(`/api/admin/orders/${encodeURIComponent(orderId)}/call`, { method: 'POST', body: JSON.stringify({ result }) }),
  downloadAdminCsv: async (kind: 'orders' | 'inventory') => {
    const token = getStoredAuthToken();
    const res = await fetch(`/api/admin/export/${kind}.csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Không thể xuất file CSV.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitmate-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
  simulateQuota: (payload: { creditBalance?: number; spentVnd?: number }) =>
    request<any>('/api/admin/simulate-quota', { method: 'POST', body: JSON.stringify(payload) }),
  generateMarketingCopy: (productId: string, channel: string) =>
    request<any>('/api/admin/marketing/generate', { method: 'POST', body: JSON.stringify({ productId, channel }) }),
  updateMarketingDraft: (id: string, status: string) =>
    request<any>(`/api/admin/marketing/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  resetDemoData: () => request<any>('/api/admin/reset', { method: 'POST' }),
};

const PALETTE_REFS = [
  { key: 'black', label: 'Đen', rgb: [28, 28, 32], hex: '#1C1C1F' },
  { key: 'white', label: 'Trắng ngà', rgb: [240, 236, 228], hex: '#F3EFE6' },
  { key: 'cream', label: 'Kem', rgb: [232, 222, 204], hex: '#EBE2D0' },
  { key: 'beige', label: 'Be', rgb: [214, 196, 174], hex: '#D8C7B2' },
  { key: 'khaki', label: 'Kaki cát', rgb: [192, 175, 149], hex: '#C2B198' },
  { key: 'charcoal', label: 'Xám than', rgb: [56, 58, 64], hex: '#383A40' },
  { key: 'grey', label: 'Xám tro', rgb: [128, 130, 138], hex: '#7E8087' },
  { key: 'indigo', label: 'Xanh denim', rgb: [59, 84, 120], hex: '#3B5478' },
  { key: 'skyblue', label: 'Xanh pastel', rgb: [143, 178, 217], hex: '#8FB2D9' },
  { key: 'olive', label: 'Xanh olive', rgb: [85, 94, 71], hex: '#555E47' },
  { key: 'camel', label: 'Nâu camel', rgb: [164, 120, 79], hex: '#A4784F' },
  { key: 'espresso', label: 'Nâu đất', rgb: [75, 55, 43], hex: '#4B372B' },
];

function nearestPaletteColor(r: number, g: number, b: number) {
  let best = PALETTE_REFS[0];
  let minD = Infinity;
  for (const ref of PALETTE_REFS) {
    const d = Math.sqrt((r - ref.rgb[0]) ** 2 + (g - ref.rgb[1]) ** 2 + (b - ref.rgb[2]) ** 2);
    if (d < minD) {
      minD = d;
      best = ref;
    }
  }
  return best;
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export async function analyzeClothingImage(file: File): Promise<{
  dataUrl: string;
  primaryColor: { key: string; label: string; hex: string };
  detectedColors: string[];
  detectedHexes: string[];
  pattern: string;
  suggestedCategory: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory';
  suggestedSubCategory: string;
  confidence: number;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  const size = 96;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, size, size);

  const start = Math.floor(size * 0.2);
  const end = Math.floor(size * 0.8);
  const data = ctx.getImageData(0, 0, size, size).data;

  const colorCounts = new Map<string, { count: number; rSum: number; gSum: number; bSum: number; ref: (typeof PALETTE_REFS)[0] }>();
  let totalEdgeDelta = 0;
  let sampleCount = 0;

  for (let y = start; y < end; y += 2) {
    for (let x = start; x < end; x += 2) {
      const idx = (y * size + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a < 120) continue;

      const ref = nearestPaletteColor(r, g, b);
      const cur = colorCounts.get(ref.key) || { count: 0, rSum: 0, gSum: 0, bSum: 0, ref };
      cur.count += 1;
      cur.rSum += r;
      cur.gSum += g;
      cur.bSum += b;
      colorCounts.set(ref.key, cur);

      const nextIdx = (y * size + Math.min(size - 1, x + 2)) * 4;
      totalEdgeDelta += Math.abs(r - data[nextIdx]) + Math.abs(g - data[nextIdx + 1]) + Math.abs(b - data[nextIdx + 2]);
      sampleCount += 1;
    }
  }

  const ranked = Array.from(colorCounts.values()).sort((a, b) => b.count - a.count);
  const topColors = ranked.slice(0, 3);
  const primary = topColors[0]?.ref || PALETTE_REFS[0];
  const avgDelta = sampleCount > 0 ? totalEdgeDelta / sampleCount : 10;
  const pattern = avgDelta > 42 ? 'Họa tiết / Sọc' : avgDelta > 24 ? 'Dệt gân / Wash nhẹ' : 'Trơn';

  const fname = file.name.toLowerCase();
  let suggestedCategory: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory' = 'top';
  let suggestedSubCategory = 'Áo sơ mi / Áo thun';

  if (/(jean|pant|trouser|chino|quan|short|skirt|vay)/.test(fname)) {
    suggestedCategory = 'bottom';
    suggestedSubCategory = fname.includes('jean') ? 'Quần jeans' : 'Quần dài';
  } else if (/(shoe|sneaker|loafer|boot|giay)/.test(fname)) {
    suggestedCategory = 'footwear';
    suggestedSubCategory = fname.includes('loafer') ? 'Giày Loafer' : 'Sneaker';
  } else if (/(blazer|jacket|coat|bomber|cardigan|khoac)/.test(fname)) {
    suggestedCategory = 'outerwear';
    suggestedSubCategory = fname.includes('blazer') ? 'Áo blazer' : 'Áo khoác';
  } else if (/(bag|tote|belt|cap|hat|tui|mu|that-lung)/.test(fname)) {
    suggestedCategory = 'accessory';
    suggestedSubCategory = 'Túi / Phụ kiện';
  } else if (/(tee|tshirt|thun)/.test(fname)) {
    suggestedCategory = 'top';
    suggestedSubCategory = 'Áo thun';
  } else if (/(shirt|somi|so-mi|oxford)/.test(fname)) {
    suggestedCategory = 'top';
    suggestedSubCategory = 'Áo sơ mi';
  } else if (img.height / Math.max(1, img.width) > 1.45) {
    suggestedCategory = 'bottom';
    suggestedSubCategory = 'Quần dài';
  }

  return {
    dataUrl,
    primaryColor: { key: primary.key, label: primary.label, hex: primary.hex },
    detectedColors: topColors.map((c) => c.ref.key),
    detectedHexes: topColors.map((c) => rgbToHex(c.rSum / c.count, c.gSum / c.count, c.bSum / c.count)),
    pattern,
    suggestedCategory,
    suggestedSubCategory,
    confidence: Math.min(94, Math.max(76, Math.round(78 + ((topColors[0]?.count || 10) / Math.max(1, sampleCount)) * 18))),
  };
}
