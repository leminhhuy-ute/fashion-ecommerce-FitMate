import { initialSize } from '../lib/variants';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { api, setStoredAuthToken } from '../lib/api';
import { getInitialLang, saveLang, type AppLang } from '../lib/i18n';
import type { Product, ColorOption, ClosetItem, UserProfile, FitMateCredits, CartItem, Order, FittingSelection, AuthUser } from '../types';

interface ToastMessage {
  id: string;
  text: string;
  type?: 'success' | 'info' | 'warning';
}

export interface BundleSelection {
  products: Product[];
  source: string;
  anchor?: { productId: string; colorSlug?: string; size?: string };
  /** Sizes the shopper already chose, by product id. */
  sizes?: Record<string, string>;
}

interface AppContextValue {
  products: Product[];
  closet: ClosetItem[];
  profile: UserProfile | null;
  credits: FitMateCredits | null;
  orders: Order[];
  cart: CartItem[];
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  recentlyViewedIds: string[];
  recordRecentlyViewed: (productId: string) => void;
  meta: any;
  loading: boolean;
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  user: AuthUser | null;
  authModalOpen: boolean;
  authModalTab: 'login' | 'register';
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  loginWithCredentials: (identifier: string, password: string) => Promise<void>;
  registerAccount: (payload: { name: string; phone: string; email: string; password: string; acceptPrivacy: boolean }) => Promise<void>;
  loginWithSocialDemo: (provider: 'google' | 'facebook') => Promise<void>;
  logoutAccount: () => Promise<void>;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  profileModalOpen: boolean;
  setProfileModalOpen: (open: boolean) => void;
  wishlistOpen: boolean;
  setWishlistOpen: (open: boolean) => void;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  compareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  appliedVoucher: string;
  setAppliedVoucher: (code: string) => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
  view3DProduct: Product | null;
  openView3D: (product: Product) => void;
  closeView3D: () => void;
  fittingSelection: FittingSelection;
  setFittingSelection: React.Dispatch<React.SetStateAction<FittingSelection>>;
  loadOutfitIntoFitting: (items: Array<Product | ClosetItem>) => void;
  addToCart: (product: Product, size?: string, quantity?: number, source?: string, colorOption?: ColorOption) => void;
  addManyToCart: (items: Product[], source?: string, anchor?: BundleSelection['anchor'], sizes?: BundleSelection['sizes']) => void;
  addConfirmedBundle: (items: CartItem[], voucher?: string) => void;
  bundleSelection: BundleSelection | null;
  closeBundle: () => void;
  updateCartQty: (productId: string, size: string, delta: number, colorToken?: string) => void;
  changeCartItemSize: (productId: string, oldSize: string, newSize: string, colorToken?: string) => void;
  removeFromCart: (productId: string, size: string, colorToken?: string) => void;
  clearCart: () => void;
  refreshAll: () => Promise<void>;
  refreshProductsAndCloset: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  notify: (text: string, type?: 'success' | 'info' | 'warning') => void;
  toasts: ToastMessage[];
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_STORAGE_KEY = 'fitmate_cart_v5';
const WISHLIST_STORAGE_KEY = 'fitmate_wishlist_v5';
const RECENT_VIEWED_KEY = 'fitmate_recent_viewed_v5';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [closet, setCloset] = useState<ClosetItem[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [credits, setCredits] = useState<FitMateCredits | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<AppLang>(() => getInitialLang());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [cartOpen, setCartOpen] = useState(false);
  const [bundleSelection, setBundleSelection] = useState<BundleSelection | null>(null);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [appliedVoucher, setAppliedVoucher] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [view3DProduct, setView3DProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // The cart as last rendered, to check stock limits before queueing a change
  const cartRef = useRef(cart);
  cartRef.current = cart;

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_VIEWED_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [fittingSelection, setFittingSelection] = useState<FittingSelection>({
    top: null,
    outerwear: null,
    bottom: null,
    footwear: null,
    accessory: null,
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {}
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(recentlyViewedIds));
    } catch {}
  }, [recentlyViewedIds]);

  const recordRecentlyViewed = useCallback((productId: string) => {
    if (!productId) return;
    setRecentlyViewedIds((prev) => [productId, ...prev.filter((x) => x !== productId)].slice(0, 10));
  }, []);

  const notify = useCallback((text: string, type: 'success' | 'info' | 'warning' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const setLang = useCallback(
    (next: AppLang) => {
      setLangState(next);
      saveLang(next);
      notify(next === 'en' ? 'Switched display language to English.' : 'Đã chuyển ngôn ngữ hiển thị sang Tiếng Việt.', 'info');
    },
    [notify]
  );

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        notify(exists ? 'Đã bỏ khỏi danh sách yêu thích' : 'Đã lưu vào danh sách yêu thích', 'info');
        if (user) {
          api.updateProfile({ wishlistIds: next }).catch(() => {});
        }
        return next;
      });
    },
    [user, notify]
  );

  // A failed closet, profile or order request must not leave the whole store without products
  const refreshAll = useCallback(async (retriesLeft = 2) => {
    let willRetry = false;
    try {
      const [metaRes, prodRes, closetRes, profRes, ordersRes, meRes] = await Promise.all([
        api.getMeta(),
        api.getProducts(true),
        api.getCloset().catch(() => null),
        api.getProfile().catch(() => null),
        api.getOrders().catch(() => null),
        api.getMe().catch(() => ({ user: null })),
      ]);
      setMeta(metaRes);
      setProducts(prodRes.products);
      if (closetRes) setCloset(closetRes.closet);
      if (profRes) setProfile(profRes.profile);
      setCredits(profRes?.credits || metaRes.credits);
      if (ordersRes) setOrders(ordersRes.orders);
      setUser(meRes.user || null);
      if (meRes.user && Array.isArray(profRes?.profile?.wishlistIds)) {
        setWishlistIds(profRes.profile.wishlistIds);
      }

      setFittingSelection((prev) => {
        if (prev.top || prev.bottom) return prev;
        const list: Product[] = prodRes.products;
        return {
          top:
            list.find((p) => p.id === 'prod-13' && p.category === 'top' && p.inStock) ||
            list.find((p) => p.category === 'top' && p.inStock) ||
            null,
          outerwear: null,
          bottom:
            list.find((p) => p.id === 'prod-69' && p.category === 'bottom' && p.inStock) ||
            list.find((p) => p.category === 'bottom' && p.inStock) ||
            null,
          footwear:
            list.find((p) => p.id === 'prod-106' && p.category === 'footwear' && p.inStock) ||
            list.find((p) => p.category === 'footwear' && p.inStock) ||
            null,
          accessory:
            list.find((p) => p.id === 'prod-04' && p.category === 'accessory' && p.inStock) ||
            list.find((p) => p.category === 'accessory' && p.inStock) ||
            null,
        };
      });
    } catch (err) {
      console.error('Failed to initialize FitMate 5.0 data:', err);
      if (retriesLeft > 0) {
        willRetry = true;
        setTimeout(() => refreshAll(retriesLeft - 1), 2500);
      }
    } finally {
      if (!willRetry) setLoading(false);
    }
  }, []);

  const refreshProductsAndCloset = useCallback(async () => {
    try {
      const [prodRes, closetRes, profRes, ordersRes, meRes] = await Promise.all([
        api.getProducts(true),
        api.getCloset().catch(() => null),
        api.getProfile().catch(() => null),
        api.getOrders().catch(() => null),
        api.getMe().catch(() => ({ user: null })),
      ]);
      setProducts(prodRes.products);
      if (closetRes) setCloset(closetRes.closet);
      if (profRes) {
        setProfile(profRes.profile);
        setCredits(profRes.credits);
      }
      if (ordersRes) setOrders(ordersRes.orders);
      setUser(meRes.user || null);
      if (meRes.user && Array.isArray(profRes?.profile?.wishlistIds)) {
        setWishlistIds(profRes.profile.wishlistIds);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const loadOutfitIntoFitting = useCallback((items: Array<Product | ClosetItem>) => {
    setFittingSelection((prev) => {
      const next: FittingSelection = {
        top: prev.top,
        outerwear: null,
        bottom: prev.bottom,
        footwear: prev.footwear,
        accessory: null,
      };
      for (const item of items) {
        if (!item) continue;
        if (item.category === 'top') next.top = item;
        if (item.category === 'outerwear') next.outerwear = item;
        if (item.category === 'bottom') next.bottom = item;
        if (item.category === 'footwear') next.footwear = item;
        if (item.category === 'accessory') next.accessory = item;
      }
      return next;
    });
  }, []);

  const addToCart = useCallback(
    (product: Product, requestedSize?: string, quantity = 1, source = 'storefront', colorOption?: ColorOption) => {
      const localOpt =
        colorOption ||
        (product.colorOptions || []).find((o) => !o.linkedProductId || o.linkedProductId === product.id) ||
        undefined;
      const variantPool = localOpt?.variants?.length ? localOpt.variants : product.variants;

      const size = requestedSize || initialSize(variantPool);
      if (!size && variantPool.some((variant) => variant.stock > 0)) {
        setBundleSelection({ products: [product], source, anchor: { productId: product.id, colorSlug: localOpt?.slug } });
        return;
      }
      const availableVariant = variantPool.find((variant) => variant.size === size && variant.stock > 0);

      if (!availableVariant) {
        notify(`${product.name} hiện đã hết hàng ở màu này.`, 'warning');
        return;
      }

      const resolvedColor = localOpt?.label || availableVariant.color || product.colorLabel;
      const resolvedHex = localOpt?.hex || availableVariant.colorHex || product.colorHex;
      const resolvedSlug = (localOpt?.slug === 'mac-dinh' && !product.colorOptions?.length) ? undefined : localOpt?.slug;
      const resolvedImage = localOpt?.image || product.image;
      const matchToken = resolvedSlug || resolvedColor;

      const alreadyInCart = cartRef.current.find((c) => c.productId === product.id &&
        c.size === availableVariant.size && (c.colorSlug || c.color) === matchToken)?.quantity || 0;
      const cappedByStock = alreadyInCart + quantity > availableVariant.stock;
      setCart((prev) => {
        const idx = prev.findIndex(
          (c) =>
            c.productId === product.id &&
            c.size === availableVariant.size &&
            (c.colorSlug || c.color) === matchToken
        );
        if (idx >= 0) {
          const desired = prev[idx].quantity + quantity;
          const nextQty = Math.min(availableVariant.stock, desired);
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: nextQty };
          return copy;
        }
        const safeQty = Math.min(availableVariant.stock, Math.max(1, quantity));
        return [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            size: availableVariant.size,
            color: resolvedColor,
            colorHex: resolvedHex,
            colorSlug: resolvedSlug,
            price: product.price,
            quantity: safeQty,
            image: resolvedImage,
            source,
          },
        ];
      });

      api.trackStorefront('add_to_cart', product.id);
      if (source === 'ai-stylist') {
        api.trackTelemetry('stylist_add_to_cart', product.id);
      }

      if (cappedByStock) {
        notify(
          `${resolvedColor} · Size ${availableVariant.size} hiện chỉ còn tối đa ${availableVariant.stock} sản phẩm trong kho.`,
          'warning'
        );
      } else {
        notify(`Đã thêm ${product.name} (${resolvedColor} · Size ${availableVariant.size}) vào giỏ`);
      }
      setCartOpen(true);
    },
    [notify]
  );

  const addManyToCart = useCallback(
    (items: Product[], source = 'ai-stylist', anchor?: BundleSelection['anchor'], sizes?: BundleSelection['sizes']) => {
      if (items.length) setBundleSelection({ products: items, source, anchor, sizes });
    }, []
  );

  const addConfirmedBundle = useCallback((items: CartItem[], voucher?: string) => {
    setCart((previous) => {
      const next = [...previous];
      for (const item of items) {
        const index = next.findIndex((line) => line.productId === item.productId &&
          line.size === item.size && (line.colorSlug || line.color) === (item.colorSlug || item.color));
        if (index === -1) next.push(item);
        else next[index] = { ...next[index], quantity: next[index].quantity + item.quantity };
      }
      return next;
    });
    if (voucher) setAppliedVoucher(voucher);
    api.trackStorefront('add_to_cart', items[0]?.productId);
    if (items.some((item) => item.source === 'ai-stylist')) api.trackTelemetry('stylist_add_to_cart');
    setBundleSelection(null);
    setCartOpen(true);
    notify('Đã thêm các món đã chọn vào giỏ.');
  }, [notify]);

  const updateCartQty = useCallback(
    (productId: string, size: string, delta: number, colorToken?: string) => {
      const prod = products.find((p) => p.id === productId);
      const matchedOpt = prod?.colorOptions?.find(
        (o) =>
          (!o.linkedProductId || o.linkedProductId === productId) &&
          (o.slug === colorToken || o.label === colorToken)
      );
      const pool = matchedOpt?.variants?.length ? matchedOpt.variants : prod?.variants || [];
      const variant = pool.find((v) => v.size === size);
      const maxStock = variant ? variant.stock : 99;
      const hitLimit = delta > 0 && cartRef.current.some((item) => item.productId === productId && item.size === size &&
        (!colorToken || (item.colorSlug || item.color) === colorToken) && item.quantity + delta > maxStock);
      setCart((prev) =>
        prev
          .map((item) => {
            const sameColor = colorToken ? (item.colorSlug || item.color) === colorToken : true;
            if (item.productId !== productId || item.size !== size || !sameColor) return item;
            const rawNext = item.quantity + delta;
            if (delta > 0 && rawNext > maxStock) {
              return { ...item, quantity: maxStock };
            }
            return { ...item, quantity: Math.max(0, rawNext) };
          })
          .filter((i) => i.quantity > 0)
      );
      if (hitLimit) {
        notify(`Size ${size} chỉ còn tối đa ${maxStock} sản phẩm trong kho.`, 'warning');
      }
    },
    [products, notify]
  );

  const changeCartItemSize = useCallback(
    (productId: string, oldSize: string, newSize: string, colorToken?: string) => {
      if (oldSize === newSize) return;
      const prod = products.find((p) => p.id === productId);
      const matchedOpt = prod?.colorOptions?.find(
        (o) =>
          (!o.linkedProductId || o.linkedProductId === productId) &&
          (o.slug === colorToken || o.label === colorToken)
      );
      const pool = matchedOpt?.variants?.length ? matchedOpt.variants : prod?.variants || [];
      const targetVar = pool.find((v) => v.size === newSize);
      if (!targetVar || targetVar.stock <= 0) {
        notify(`Size ${newSize} hiện tạm hết hàng.`, 'warning');
        return;
      }

      setCart((prev) => {
        const srcIdx = prev.findIndex((item) => {
          const sameColor = colorToken ? (item.colorSlug || item.color) === colorToken : true;
          return item.productId === productId && item.size === oldSize && sameColor;
        });
        if (srcIdx < 0) return prev;
        const movingItem = prev[srcIdx];
        const copy = prev.filter((_, i) => i !== srcIdx);
        const existIdx = copy.findIndex((item) => {
          const sameColor = colorToken ? (item.colorSlug || item.color) === colorToken : true;
          return item.productId === productId && item.size === newSize && sameColor;
        });
        if (existIdx >= 0) {
          copy[existIdx] = {
            ...copy[existIdx],
            quantity: Math.min(targetVar.stock, copy[existIdx].quantity + movingItem.quantity),
          };
          return copy;
        }
        return [
          ...prev.slice(0, srcIdx),
          { ...movingItem, size: newSize, quantity: Math.min(targetVar.stock, movingItem.quantity) },
          ...prev.slice(srcIdx + 1),
        ];
      });
      notify(`Đã đổi sang Size ${newSize}`, 'info');
    },
    [products, notify]
  );

  const openQuickView = useCallback((product: Product) => setQuickViewProduct(product), []);
  const closeQuickView = useCallback(() => setQuickViewProduct(null), []);
  const openView3D = useCallback((product: Product) => setView3DProduct(product), []);
  const closeView3D = useCallback(() => setView3DProduct(null), []);

  const removeFromCart = useCallback((productId: string, size: string, colorToken?: string) => {
    setCart((prev) =>
      prev.filter((item) => {
        const sameColor = colorToken ? (item.colorSlug || item.color) === colorToken : true;
        return !(item.productId === productId && item.size === size && sameColor);
      })
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const res = await api.updateProfile(patch);
      setProfile(res.profile);
      await refreshProductsAndCloset();
      notify('Đã lưu cài đặt phong cách!');
    },
    [notify, refreshProductsAndCloset]
  );

  const openAuthModal = useCallback((tab: 'login' | 'register' = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string) => {
      const res = await api.login(identifier, password);
      setStoredAuthToken(res.token);
      setUser(res.user);
      if (res.credits) setCredits(res.credits);
      setAuthModalOpen(false);
      await refreshProductsAndCloset();
      notify(`Xin chào ${res.user.name}! (${res.user.tier})`);
    },
    [notify, refreshProductsAndCloset]
  );

  const registerAccount = useCallback(
    async (payload: { name: string; phone: string; email: string; password: string; acceptPrivacy: boolean }) => {
      const res = await api.register(payload);
      setStoredAuthToken(res.token);
      setUser(res.user);
      if (res.credits) setCredits(res.credits);
      setAuthModalOpen(false);
      await refreshProductsAndCloset();
      notify(res.welcomeMessage || `Đăng ký FitClub thành công! Chào mừng ${res.user.name}.`);
    },
    [notify, refreshProductsAndCloset]
  );

  const loginWithSocialDemo = useCallback(
    async (provider: 'google' | 'facebook') => {
      const res = await api.oauthDemoLogin(provider);
      setStoredAuthToken(res.token);
      setUser(res.user);
      if (res.credits) setCredits(res.credits);
      setAuthModalOpen(false);
      await refreshProductsAndCloset();
      notify(res.message || `Đã đăng nhập thành công (${res.user.name}).`);
    },
    [notify, refreshProductsAndCloset]
  );

  const logoutAccount = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    setStoredAuthToken(null);
    setUser(null);
    setOrders([]);
    setWishlistIds([]);
    try {
      localStorage.removeItem(WISHLIST_STORAGE_KEY);
    } catch {}
    setCredits((prev) => (prev ? { ...prev, balance: 0, loyaltyPoints: 0 } : null));
    await refreshProductsAndCloset();
    notify('Đã đăng xuất tài khoản FitClub.', 'info');
  }, [notify, refreshProductsAndCloset]);

  return (
    <AppContext.Provider
      value={{
        products,
        closet,
        profile,
        credits,
        orders,
        cart,
        wishlistIds,
        toggleWishlist,
        recentlyViewedIds,
        recordRecentlyViewed,
        meta,
        loading,
        lang,
        setLang,
        user,
        authModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
        loginWithCredentials,
        registerAccount,
        loginWithSocialDemo,
        logoutAccount,
        cartOpen,
        setCartOpen,
        wishlistOpen,
        setWishlistOpen,
        compareIds,
        toggleCompare: (productId: string) => {
          setCompareIds((prev) => {
            if (prev.includes(productId)) {
              return prev.filter((id) => id !== productId);
            }
            if (prev.length >= 3) {
              notify('Bạn có thể so sánh tối đa 3 sản phẩm cùng lúc.', 'info');
              return [...prev.slice(1), productId];
            }
            notify('Đã thêm vào khay So sánh sản phẩm.');
            return [...prev, productId];
          });
        },
        clearCompare: () => setCompareIds([]),
        compareOpen,
        setCompareOpen,
        appliedVoucher,
        setAppliedVoucher,
        profileModalOpen,
        setProfileModalOpen,
        assistantOpen,
        setAssistantOpen,
        quickViewProduct,
        openQuickView,
        closeQuickView,
        view3DProduct,
        openView3D,
        closeView3D,
        fittingSelection,
        setFittingSelection,
        loadOutfitIntoFitting,
        addToCart,
        addManyToCart,
        addConfirmedBundle,
        bundleSelection,
        closeBundle: () => setBundleSelection(null),
        updateCartQty,
        changeCartItemSize,
        removeFromCart,
        clearCart,
        refreshAll,
        refreshProductsAndCloset,
        updateProfile,
        notify,
        toasts,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
