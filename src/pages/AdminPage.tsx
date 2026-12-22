import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Package,
  ShoppingCart,
  Cpu,
  Plus,
  Check,
  X,
  RefreshCw,
  Download,
  ShieldAlert,
  Lock,
  Home,
  Ticket,
  Bell,
  Users,
  MessageSquare,
  Printer,
  Gift,
  Search,
  History,
  Zap,
  Database,
  RotateCcw,
  FileText,
  TrendingUp,
  PackageCheck,
} from 'lucide-react';
import { api, formatVnd, formatDateVi } from '../lib/api';
import { printFitMateInvoice } from '../lib/invoicePrint';
import { useApp } from '../context/AppContext';
import { AdminInventoryTab } from '../components/admin/AdminInventoryTab';
import { AdminVouchersTab } from '../components/admin/AdminVouchersTab';
import { AdminRmaTab } from '../components/admin/AdminRmaTab';
import { AdminReviewsTab } from '../components/admin/AdminReviewsTab';
import { AdminPackingSlipModal } from '../components/admin/AdminPackingSlipModal';
import { AdminOnlineIntelTab } from '../components/admin/AdminOnlineIntelTab';
import { isAwaitingTransfer, needsRefund, paymentMethodLabel, paymentStatusLabel } from '../lib/payments';
import { AdminPickPackModal } from '../components/admin/AdminPickPackModal';
import type { Product, Order } from '../types';
import { googleMapsLink } from '../lib/deliveryAreas';

type AdminTab = 'economics' | 'online_intel' | 'vouchers' | 'customers' | 'inventory' | 'orders' | 'rma' | 'reviews' | 'hybrid_ai';

/**
 * FitMate Seller Center & Store Operations Dashboard
 * Supports RBAC: Admin (full access) & Staff (Orders, Inventory Stock, Reviews Moderation)
 */
export default function AdminPage() {
  const { products, orders, user, loading: authLoading, openAuthModal, logoutAccount, refreshProductsAndCloset, notify } = useApp();
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';
  const canAccessOps = isAdmin || isStaff;

  const [tab, setTab] = useState<AdminTab>(isStaff ? 'orders' : 'economics');
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Add SKU Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSkuName, setNewSkuName] = useState('');
  const [newSkuCode, setNewSkuCode] = useState('FM-TOP-099');
  const [newSkuCategory, setNewSkuCategory] = useState('top');
  const [newSkuColor, setNewSkuColor] = useState('skyblue');
  const [newSkuPrice, setNewSkuPrice] = useState(299000);

  // Edit Product Modal (Price, Badge, Per-size stock)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState(0);
  const [editOriginalPrice, setEditOriginalPrice] = useState(0);
  const [editBadge, setEditBadge] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [aiCopyBusy, setAiCopyBusy] = useState(false);
  const [editVariants, setEditVariants] = useState<Array<{ size: string; stock: number }>>([]);
  const [editBusy, setEditBusy] = useState(false);

  // Orders Filter, Search & Packing Slip
  const [orderFilter, setOrderFilter] = useState<'all' | 'confirmed' | 'packing' | 'shipping' | 'delivered' | 'express_2h' | 'returned' | 'cancelled'>('all');
  const [orderPage, setOrderPage] = useState(1);
  const ORDERS_PER_PAGE = 20;
  const [orderSearch, setOrderSearch] = useState('');
  const [packingSlipOrder, setPackingSlipOrder] = useState<Order | null>(null);
  const [pickPackOrder, setPickPackOrder] = useState<Order | null>(null);

  // CRM Customers & Leads
  const [customers, setCustomers] = useState<any[]>([]);
  const [newsletterLeads, setNewsletterLeads] = useState<any[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);

  // Reviews Moderation
  const [adminReviews, setAdminReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  const [mktProductId, setMktProductId] = useState('prod-01');
  const [mktChannel] = useState('TikTok / Reels Organic');

  // Enforce Staff allowed tabs
  useEffect(() => {
    if (isStaff && !['orders', 'rma', 'inventory', 'reviews'].includes(tab)) {
      setTab('orders');
    }
  }, [isStaff, tab]);

  const fetchAnalytics = useCallback(async () => {
    if (!canAccessOps) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getAdminAnalytics();
      setAnalytics(res);
    } catch {
      setAnalytics(null);
    } finally {
      setLoading(false);
    }
  }, [canAccessOps]);

  const fetchCustomers = useCallback(async () => {
    if (!isAdmin) return;
    setCustomersLoading(true);
    try {
      const res = await api.getAdminCustomers();
      setCustomers(res.customers || []);
      setNewsletterLeads(res.newsletterLeads || []);
    } catch {
      // ignore
    } finally {
      setCustomersLoading(false);
    }
  }, [isAdmin]);

  const fetchReviews = useCallback(async () => {
    if (!canAccessOps) return;
    setReviewsLoading(true);
    try {
      const res = await api.getAdminReviews();
      setAdminReviews(res.reviews || []);
    } catch {
      // ignore
    } finally {
      setReviewsLoading(false);
    }
  }, [canAccessOps]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics, orders.length, products.length]);

  useEffect(() => {
    if (tab === 'customers' && isAdmin) fetchCustomers();
    if (tab === 'reviews' && canAccessOps) fetchReviews();
  }, [tab, isAdmin, canAccessOps, fetchCustomers, fetchReviews]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((ord) => {
      if (orderFilter === 'confirmed' && ord.status !== 'confirmed') return false;
      if ((orderFilter === 'packing' || orderFilter === 'shipping' || orderFilter === 'delivered') && ord.status !== orderFilter) return false;
      if (orderFilter === 'express_2h' && ord.shippingSpeed !== 'express_2h') return false;
      if (orderFilter === 'returned' && ord.status !== 'returned' && !ord.exchangeRequest) return false;
      if (orderFilter === 'cancelled' && ord.status !== 'cancelled') return false;
      if (!q) return true;
      const hay = `${ord.id} ${ord.customer.name} ${ord.customer.phone} ${ord.customer.address} ${ord.items
        .map((i) => i.name)
        .join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [orders, orderFilter, orderSearch]);

  // Show orders 20 at a time so the list stays fast as the shop grows
  const orderPageCount = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));
  const safeOrderPage = Math.min(orderPage, orderPageCount);
  const pagedOrders = filteredOrders.slice((safeOrderPage - 1) * ORDERS_PER_PAGE, safeOrderPage * ORDERS_PER_PAGE);
  useEffect(() => setOrderPage(1), [orderFilter, orderSearch]);

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setEditName(p.name);
    setEditPrice(p.price);
    setEditOriginalPrice(p.originalPrice || p.price);
    setEditBadge(p.badge || '');
    setEditDescription(p.description || '');
    setEditVariants(p.variants.map((v) => ({ size: v.size, stock: v.stock })));
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setEditBusy(true);
    try {
      const payload: any = { variants: editVariants };
      if (isAdmin) {
        payload.name = editName.trim() || editingProduct.name;
        payload.price = Math.max(10000, Number(editPrice) || editingProduct.price);
        payload.originalPrice = Math.max(payload.price, Number(editOriginalPrice) || payload.price);
        payload.badge = editBadge.trim() || null;
        payload.description = editDescription.trim();
      }
      await api.updateProduct(editingProduct.id, payload);
      await refreshProductsAndCloset();
      await fetchAnalytics();
      setEditingProduct(null);
      notify(`Đã lưu cập nhật cho ${editingProduct.sku}!`);
    } catch (err: any) {
      notify(err.message || 'Không thể cập nhật sản phẩm.', 'warning');
    } finally {
      setEditBusy(false);
    }
  };

  if (authLoading) {
    return (
      <div className="py-24 text-center text-[15px] font-semibold text-[#4658CF]">
        Đang xác thực quyền truy cập Quản trị &amp; Vận hành...
      </div>
    );
  }

  if (!canAccessOps) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-6">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-200 bg-amber-50 text-amber-700 shadow-xs">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1EC] px-3.5 py-1 text-[12px] font-extrabold uppercase tracking-wider text-[#222637]">
            <Lock className="h-3.5 w-3.5 text-[#4658CF]" />
            {user ? '403 · Giới hạn quyền truy cập' : '401 · Yêu cầu đăng nhập Vận hành'}
          </span>
          <h1 className="font-heading text-[28px] font-extrabold text-[#222637] sm:text-[32px]">
            Khu vực dành riêng cho Quản trị viên &amp; Nhân viên Vận hành Kho Online
          </h1>
          <p className="text-[14.5px] leading-relaxed text-[#5A6075]">
            {user
              ? `Bạn đang đăng nhập bằng tài khoản Thành viên "${user.name}" (${user.tier}). Chỉ Quản trị viên (admin@fitmate.vn) hoặc Nhân viên Kho Online (staff@fitmate.vn) mới được phép truy cập hệ thống vận hành.`
              : 'Khách chưa đăng nhập không thể xem bảng điều khiển Seller Center. Vui lòng đăng nhập bằng tài khoản Quản trị viên hoặc Nhân viên Kho Online.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {user ? (
            <button
              type="button"
              onClick={async () => {
                await logoutAccount();
                openAuthModal('login');
              }}
              className="btn-primary inline-flex items-center gap-2 px-6 text-[14.5px] cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              <span>Chuyển sang tài khoản Admin / Nhân viên</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="btn-primary inline-flex items-center gap-2 px-6 text-[14.5px] cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              <span>Đăng nhập Seller Center</span>
            </button>
          )}
          <Link to="/" className="btn-neutral inline-flex items-center gap-2 px-5 text-[14.5px]">
            <Home className="h-4 w-4 text-[#4658CF]" />
            <span>Về Trang chủ mua sắm</span>
          </Link>
        </div>
      </div>
    );
  }

  const handleSimulateBudget = async (spentVnd: number, creditBalance?: number) => {
    await api.simulateQuota({ spentVnd, ...(creditBalance !== undefined ? { creditBalance } : {}) });
    await refreshProductsAndCloset();
    await fetchAnalytics();
    notify(`Đã cập nhật mô phỏng ngân sách AI: ${formatVnd(spentVnd)} / 1.000.000đ`);
  };

  const handleSetOutOfStock = async (p: Product) => {
    const zeroVariants = p.variants.map((v) => ({ ...v, stock: 0 }));
    await api.updateProduct(p.id, { variants: zeroVariants });
    await refreshProductsAndCloset();
    await fetchAnalytics();
    notify(`Đã đặt ${p.sku} về Hết hàng (0) — Đã chặn khỏi gợi ý mua ngay.`, 'warning');
  };

  const handleRestock = async (p: Product) => {
    const restocked = p.variants.map((v) => ({ ...v, stock: v.stock + 10 }));
    await api.updateProduct(p.id, { variants: restocked });
    await refreshProductsAndCloset();
    await fetchAnalytics();
    notify(`Đã nhập thêm +10 mỗi size cho ${p.sku}!`);
  };

  const handleOrderStatus = async (orderId: string, status: string) => {
    await api.updateOrder(orderId, { status });
    await refreshProductsAndCloset();
    await fetchAnalytics();
    notify(`Đã cập nhật trạng thái đơn ${orderId} & gửi thông báo tới khách hàng.`);
  };

  const handlePaymentStatus = async (orderId: string, paymentStatus: 'paid' | 'refunded') => {
    try {
      await api.updateOrder(orderId, { paymentStatus });
      await refreshProductsAndCloset();
      await fetchAnalytics();
      notify(paymentStatus === 'paid' ? `Đã xác nhận nhận tiền cho đơn ${orderId}.` : `Đã ghi nhận hoàn tiền cho đơn ${orderId}.`);
    } catch (err: any) {
      notify(err.message || 'Không cập nhật được thanh toán.', 'warning');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkuName.trim()) return;
    await api.createProduct({
      name: newSkuName,
      sku: newSkuCode,
      category: newSkuCategory,
      color: newSkuColor,
      price: newSkuPrice,
    });
    setShowAddModal(false);
    setNewSkuName('');
    await refreshProductsAndCloset();
    await fetchAnalytics();
    notify(`Đã thêm sản phẩm mới ${newSkuCode}!`);
  };

  const handleGenerateCopy = async () => {
    await api.generateMarketingCopy(mktProductId, mktChannel);
    await fetchAnalytics();
    notify('Đã tạo bản nháp nội dung — chờ nhân viên duyệt đăng.');
  };

  const handleApproveDraft = async (id: string, status: 'approved' | 'rejected') => {
    await api.updateMarketingDraft(id, status);
    await fetchAnalytics();
    notify(status === 'approved' ? 'Đã duyệt nội dung!' : 'Đã từ chối bản nháp.', 'info');
  };

  const handleExportCsvReport = () => {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: string[] = [];
    rows.push(['BAO CAO QUAN TRI FITMATE ONLINE', new Date().toISOString()].map(esc).join(','));
    rows.push('');
    if (analytics?.kpis) {
      rows.push(['CHI SO TONG QUAN', 'GIA TRI'].map(esc).join(','));
      rows.push(['Tong doanh thu (VND)', analytics.kpis.totalRevenue].map(esc).join(','));
      rows.push(['So don hang', analytics.kpis.orderCount].map(esc).join(','));
      rows.push(['Gia tri don trung binh AOV (VND)', analytics.kpis.avgOrderValue].map(esc).join(','));
      rows.push('');
    }
    rows.push(
      ['Ma don', 'Ngay tao', 'Khach hang', 'SDT', 'Hinh thuc nhan', 'Thanh toan', 'Trang thai', 'Tong tien (VND)']
        .map(esc)
        .join(',')
    );
    for (const o of orders) {
      rows.push(
        [
          o.id,
          o.createdAt,
          o.customer.name,
          o.customer.phone,
          o.shippingSpeed === 'express_2h' ? 'Hoa toc 2h TP.HCM' : 'Giao tieu chuan toan quoc',
          o.paymentMethod,
          o.status,
          o.total,
        ]
          .map(esc)
          .join(',')
      );
    }
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitmate-bao-cao-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã xuất báo cáo Quản trị & Đơn hàng ra tệp CSV!');
  };

  const pendingRmaCount = Number(analytics?.pendingRmaCount || 0);
  const tabGroups: Array<{
    groupLabel: string;
    tabs: Array<{ id: AdminTab; label: string; icon: any }>;
  }> = isAdmin
    ? [
        {
          groupLabel: 'Phân tích & Lãi ròng',
          tabs: [
            { id: 'economics', label: 'Doanh thu', icon: BarChart3 },
            { id: 'online_intel', label: 'Lãi ròng & Size', icon: TrendingUp },
          ],
        },
        {
          groupLabel: 'Đơn hàng & Kho Online',
          tabs: [
            { id: 'orders', label: `Đơn hàng (${orders.length})`, icon: ShoppingCart },
            { id: 'rma', label: `Đổi trả (${pendingRmaCount})`, icon: RotateCcw },
            { id: 'inventory', label: `Kho (${products.length})`, icon: Package },
          ],
        },
        {
          groupLabel: 'Marketing & Khách hàng',
          tabs: [
            { id: 'vouchers', label: 'KM & Flash Sale', icon: Ticket },
            { id: 'customers', label: 'Khách hàng (CRM)', icon: Users },
            { id: 'reviews', label: 'Đánh giá', icon: MessageSquare },
          ],
        },
        {
          groupLabel: 'Hệ thống',
          tabs: [{ id: 'hybrid_ai', label: 'AI & Audit Log', icon: Cpu }],
        },
      ]
    : [
        {
          groupLabel: 'Vận hành Kho & Đơn hàng',
          tabs: [
            { id: 'orders', label: `Đơn hàng (${orders.length})`, icon: ShoppingCart },
            { id: 'rma', label: `Đổi trả (${pendingRmaCount})`, icon: RotateCcw },
            { id: 'inventory', label: `Kho hàng (${products.length})`, icon: Package },
            { id: 'reviews', label: 'Đánh giá khách', icon: MessageSquare },
          ],
        },
      ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-4 border-b border-[#E5E7EB] pb-5">
        {/* Row 1: Full-width Title & SQLite Status Left + Export Buttons Right */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-block rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white ${
                  isAdmin ? 'bg-[#141722]' : 'bg-[#2F45C5]'
                }`}
              >
                {isAdmin ? 'FITMATE SELLER CENTER · QUẢN TRỊ VIÊN' : 'VẬN HÀNH KHO ONLINE · NHÂN VIÊN'}
              </span>
              <span className="text-[12px] font-semibold text-[#596070]">
                {user?.name} · Kho vận Online TP.HCM (100% E-Commerce)
              </span>
              {analytics?.storageInfo && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <Database className="h-3 w-3" />
                  {analytics.storageInfo.engine} · {analytics.storageInfo.sizeKb} KB
                </span>
              )}
            </div>
            <h1 className="mt-2 font-heading text-[24px] leading-[32px] font-extrabold text-[#141722] lg:text-[28px] lg:leading-[36px]">
              {isAdmin
                ? 'Trung Tâm Quản Trị Kinh Doanh, Kho Online & Đơn Hàng'
                : 'Bảng Điều Khiển Xử Lý Đơn Hàng, Tồn Kho Online & Đánh Giá'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.downloadAdminCsv('orders');
                  notify('Đã tải file Excel CSV danh sách đơn hàng!');
                } catch (e: any) {
                  notify(e.message || 'Không thể xuất CSV.', 'warning');
                }
              }}
              className="btn-secondary inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#141722]" />
              <span>CSV Đơn hàng</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.downloadAdminCsv('inventory');
                  notify('Đã tải file Excel CSV tồn kho theo size!');
                } catch (e: any) {
                  notify(e.message || 'Không thể xuất CSV.', 'warning');
                }
              }}
              className="btn-secondary inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#2F45C5]" />
              <span>CSV Tồn kho</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={handleExportCsvReport}
                className="btn-secondary inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700" />
                <span>Báo cáo KPI</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Grouped Operational Pillars Navigation (4 Clear Business Clusters) */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] p-2">
          {tabGroups.map((grp, idx) => (
            <div
              key={grp.groupLabel}
              className={`flex flex-wrap items-center gap-1.5 ${
                idx > 0 ? 'lg:border-l lg:border-[#DCE1EC] lg:pl-3' : ''
              }`}
            >
              <span className="hidden xl:inline-block pr-1 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#7A8194]">
                {grp.groupLabel}
              </span>
              {grp.tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-bold cursor-pointer transition ${
                    tab === t.id
                      ? 'bg-[#141722] text-white shadow-2xs'
                      : 'bg-white/80 border border-[#E5E7EB] text-[#4B5563] hover:border-[#141722] hover:text-[#141722]'
                  }`}
                >
                  <t.icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* =================================================================
          TAB 1: REVENUE, MARGIN & CASHFLOW (ADMIN ONLY)
      ================================================================= */}
      {tab === 'economics' && isAdmin && analytics && (
        <section className="my-4 rounded-xl border border-[#E5E7EB] p-4">
          <h2 className="font-heading text-lg font-bold">Luồng mua hàng</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm lg:grid-cols-5">
            {Object.entries({
              view_product: 'Phiên xem sản phẩm', add_to_cart: 'Phiên thêm giỏ', begin_checkout: 'Phiên bắt đầu checkout',
              order_created: 'Đơn đã tạo', order_delivered: 'Đơn đã giao',
            }).map(([event, label]) => (
              <div key={event}><dt>{label}</dt><dd className="text-xl font-extrabold">{
                (analytics.storefrontFunnel || []).filter((row: any) => row.event === event)
                  .reduce((sum: number, row: any) => sum + row.count, 0)
              }</dd></div>
            ))}
          </dl>
        </section>
      )}
      {tab === 'economics' && isAdmin && analytics && (
        <div className="space-y-7">
          {/* Live Store KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
              <span className="text-[13px] text-[#596070]">Tổng doanh thu ghi nhận</span>
              <p className="price-num mt-1 font-heading text-[23px] font-extrabold text-[#141722]">
                {formatVnd(analytics.kpis.totalRevenue)}
              </p>
              <span className="text-[12px] font-medium text-[#15803D]">
                {analytics.kpis.orderCount} đơn · Giá trị TB {formatVnd(analytics.kpis.avgOrderValue)}
              </span>
            </div>
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
              <span className="text-[13px] text-[#596070]">Tỷ lệ chuyển đổi từ Gợi ý phối đồ</span>
              <p className="price-num mt-1 font-heading text-[23px] font-extrabold text-[#141722]">
                {analytics.kpis.stylistConversionRate}%
              </p>
              <span className="text-[12px] text-[#596070]">
                {analytics.kpis.tryOnTotalSessions} lượt khách dùng Phòng thử đồ
              </span>
            </div>
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
              <span className="text-[13px] text-[#596070]">Tối ưu tài nguyên hệ thống</span>
              <p className="price-num mt-1 font-heading text-[23px] font-extrabold text-[#141722]">
                {analytics.kpis.cacheHitRate}% phản hồi tức thì
              </p>
              <span className="text-[12px] text-[#2F45C5] font-semibold">
                Mức sử dụng hạ tầng tháng: {analytics.aiBudgetStatus.budgetPct}%
              </span>
            </div>
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
              <span className="text-[13px] text-[#596070]">Tình trạng danh mục hàng hóa</span>
              <p className="price-num mt-1 font-heading text-[23px] font-extrabold text-[#141722]">
                {analytics.kpis.activeSkuCount}{' '}
                <span className="text-[15px] font-semibold text-red-600">({analytics.kpis.outOfStockSkuCount} hết hàng)</span>
              </p>
              <span className="text-[12px] text-[#596070]">Tỷ lệ đổi trả thực tế: {analytics.kpis.returnRatePct}%</span>
            </div>
          </div>

          {/* Visual Analytics Charts: 7-Day Revenue Bar Chart & Category Revenue Mix */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Chart 1: 7-Day Revenue Trend */}
            <div className="lg:col-span-7 rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                    BIỂU ĐỒ DOANH THU 7 NGÀY GẦN NHẤT
                  </span>
                  <h2 className="mt-0.5 font-heading text-[18px] font-extrabold text-[#141722]">
                    Xu hướng Doanh thu Kênh Online D2C
                  </h2>
                </div>
                <span className="rounded-full bg-[#F8F9FB] border border-[#E5E7EB] px-3 py-1 text-[11.5px] font-bold text-[#141722]">
                  Đơn vị: VNĐ
                </span>
              </div>

              {(() => {
                const days = analytics.dailyRevenue7d || [];
                const maxRev = Math.max(1, ...days.map((d: any) => d.revenue));
                return (
                  <div className="grid grid-cols-7 gap-2.5 sm:gap-4 items-end h-52 pt-6">
                    {days.map((d: any, idx: number) => {
                      const heightPct = Math.max(14, Math.round((d.revenue / maxRev) * 100));
                      const isToday = idx === days.length - 1;
                      return (
                        <div key={d.date} className="flex flex-col items-center h-full justify-end gap-1.5 group">
                          <span className="price-num text-[10.5px] font-bold text-[#596070] group-hover:text-[#141722] transition">
                            {(d.revenue / 1000000).toFixed(1)}tr
                          </span>
                          <div className="w-full flex-1 flex items-end justify-center">
                            <div
                              title={`${d.dayLabel} (${d.date}): ${formatVnd(d.revenue)} · ${d.orders} đơn`}
                              className={`w-full max-w-[44px] rounded-t-xl transition-all ${
                                isToday
                                  ? 'bg-[#2F45C5] shadow-md'
                                  : 'bg-[#141722]/85 group-hover:bg-[#141722]'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <div className="text-center leading-tight">
                            <p className={`text-[11.5px] font-extrabold ${isToday ? 'text-[#2F45C5]' : 'text-[#141722]'}`}>
                              {isToday ? 'Hôm nay' : d.dayLabel}
                            </p>
                            <p className="text-[10px] text-[#8A92A6]">{d.date}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Chart 2: Category Sales Breakdown */}
            <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                  TỶ TRỌNG THEO NHÓM HÀNG
                </span>
                <h2 className="mt-0.5 font-heading text-[18px] font-extrabold text-[#141722]">
                  Cơ cấu Doanh thu theo Danh mục
                </h2>
              </div>

              <div className="space-y-3.5 pt-1">
                {(analytics.categoryMix || []).map((cat: any, idx: number) => {
                  const barColors = ['bg-[#141722]', 'bg-[#2F45C5]', 'bg-emerald-600', 'bg-amber-500', 'bg-slate-400'];
                  return (
                    <div key={cat.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-bold text-[#141722]">{cat.label}</span>
                        <span className="price-num text-[12px] font-bold text-[#596070]">
                          {cat.pct}% · {cat.units} sp
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                        <div
                          className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                          style={{ width: `${Math.max(4, cat.pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {(analytics.restockAlerts?.length || 0) > 0 && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] font-semibold text-amber-950">
                  <Bell className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>Có {analytics.restockAlerts.length} khách đang đăng ký chờ nhập lại size hết hàng.</span>
                </div>
              )}
            </div>
          </div>

          {/* Per-Order Margin & Monthly Forecast */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <div>
                <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#2F45C5]">CẤU TRÚC LỢI NHUẬN ĐƠN HÀNG</span>
                <h2 className="font-heading text-[19px] font-extrabold text-[#141722]">
                  Phân tích Biên lợi nhuận tiêu chuẩn / Đơn
                </h2>
              </div>

              <div className="space-y-2 text-[14px]">
                <div className="flex justify-between rounded-xl bg-[#F8F9FB] p-3 font-bold text-[#141722]">
                  <span>Giá trị đơn hàng mục tiêu (AOV)</span>
                  <span className="price-num">400.000đ</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-[#596070]">
                  <span>Giá vốn hàng bán (COGS)</span>
                  <span className="price-num">−200.000đ</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-[#596070]">
                  <span>Chi phí tiếp thị phân bổ</span>
                  <span className="price-num">−40.000đ</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-[#596070]">
                  <span>Bao bì &amp; đóng gói tiêu chuẩn</span>
                  <span className="price-num">−10.000đ</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-[#596070]">
                  <span>Phí cổng thanh toán &amp; trợ giá vận chuyển</span>
                  <span className="price-num">−35.000đ</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-[#596070]">
                  <span>Dự phòng đổi size tận nơi 15 ngày</span>
                  <span className="price-num">−35.000đ</span>
                </div>
                <div className="flex justify-between rounded-xl border border-[#D1D5DB] bg-[#F8F9FB] p-3.5 font-heading font-extrabold text-[#141722]">
                  <span>Lãi gộp sau chi phí biến đổi (20%)</span>
                  <span className="price-num text-[#2F45C5]">80.000đ</span>
                </div>
              </div>
              <p className="text-[12.5px] text-[#596070]">
                Mốc hòa vốn vận hành cửa hàng: <strong>35 đơn hoàn tất / tháng</strong>.
              </p>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
              <div>
                <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#2F45C5]">KẾ HOẠCH KINH DOANH THÁNG</span>
                <h2 className="font-heading text-[19px] font-extrabold text-[#141722]">
                  Dự báo Doanh thu &amp; Lợi nhuận theo Tỷ lệ chuyển đổi
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[12px] font-bold uppercase text-[#596070]">
                      <th className="py-2.5 pr-3">Mức vận hành</th>
                      <th className="py-2.5 px-2">Tỷ lệ chốt / Đơn</th>
                      <th className="py-2.5 px-2">Doanh thu</th>
                      <th className="py-2.5 px-2">Lãi gộp</th>
                      <th className="py-2.5 px-2">Định phí vận hành</th>
                      <th className="py-2.5 pl-2 text-right">Lợi nhuận ròng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {analytics.v5UnitEconomicsModel.scenarios1000Visitors.map((sc: any) => (
                      <tr key={sc.label} className={sc.orders === 50 ? 'bg-[#F8F9FB] font-semibold' : ''}>
                        <td className="py-3 pr-3 font-bold text-[#141722]">{sc.label}</td>
                        <td className="price-num py-3 px-2">{sc.cr} ({sc.orders} đơn)</td>
                        <td className="price-num py-3 px-2">{formatVnd(sc.revenue)}</td>
                        <td className="price-num py-3 px-2">{formatVnd(sc.contribution)}</td>
                        <td className="price-num py-3 px-2">−{formatVnd(sc.aiCost + sc.fixedCost)}</td>
                        <td className="price-num py-3 pl-2 text-right font-extrabold text-emerald-700">
                          +{formatVnd(sc.preTaxProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Monthly Cashflow */}
              <div className="rounded-xl bg-[#F8F9FB] border border-[#E5E7EB] p-4 space-y-2">
                <h3 className="font-heading text-[15px] font-bold text-[#141722]">
                  Đối soát Dòng tiền Lưu động trong Tháng
                </h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-[13px]">
                  <div>
                    <span className="text-[#596070]">Quỹ tiền mặt đầu kỳ</span>
                    <p className="price-num font-bold text-[#141722]">12,0 triệu</p>
                  </div>
                  <div>
                    <span className="text-[#596070]">Dòng tiền thu bán hàng</span>
                    <p className="price-num font-bold text-[#15803D]">+20,0 triệu</p>
                  </div>
                  <div>
                    <span className="text-[#596070]">Tồn quỹ cuối kỳ</span>
                    <p className="price-num font-extrabold text-[#2F45C5]">13,2 triệu</p>
                  </div>
                  <div>
                    <span className="text-[#596070]">Dự phòng đối soát COD</span>
                    <p className="price-num font-bold text-amber-700">9,2 triệu</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Channel Conversion Comparison */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-[19px] font-extrabold text-[#141722]">
                  Hiệu quả Chuyển đổi theo Hành trình Mua sắm
                </h2>
                <p className="text-[13px] text-[#596070]">{analytics.abExperiment.sampleNote}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[analytics.abExperiment.groupA, analytics.abExperiment.groupB].map((g: any, idx: number) => (
                <div
                  key={g.label}
                  className={`rounded-xl border p-4 ${
                    idx === 1 ? 'border-[#4658CF] bg-[#EEF3FF]/50' : 'border-[#E4E7F1] bg-[#FAFAFC]'
                  }`}
                >
                  <h3 className="font-heading text-[15.5px] font-bold text-[#222637]">{g.label}</h3>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-[13px]">
                    <div>
                      <span className="text-[#5A6075] block">CR</span>
                      <strong className="text-[#222637]">{g.cr}</strong>
                    </div>
                    <div>
                      <span className="text-[#5A6075] block">AOV</span>
                      <strong className="price-num text-[#222637]">{formatVnd(g.aov)}</strong>
                    </div>
                    <div>
                      <span className="text-[#5A6075] block">Lãi/đơn</span>
                      <strong className="price-num text-[#4658CF]">{formatVnd(g.contributionPerOrder)}</strong>
                    </div>
                    <div>
                      <span className="text-[#5A6075] block">Đổi trả</span>
                      <strong className="text-[#222637]">{g.returnRate}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          TAB 2: SYSTEM INFRASTRUCTURE, SERVICE BUDGET & AUDIT LOG (ADMIN ONLY)
      ================================================================= */}
      {tab === 'hybrid_ai' && isAdmin && analytics && (
        <div className="space-y-6">
          {/* Staff & Admin Audit Log */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                  <History className="h-3.5 w-3.5" />
                  NHẬT KÝ THAO TÁC QUẢN TRỊ &amp; NHÂN VIÊN (AUDIT LOG)
                </span>
                <h2 className="mt-0.5 font-heading text-[19px] font-extrabold text-[#141722]">
                  Lịch sử cập nhật Kho hàng, Đơn hàng, Flash Sale &amp; Điểm thưởng
                </h2>
              </div>
              <span className="rounded-full bg-[#F8F9FB] border border-[#E5E7EB] px-3 py-1 text-[12px] font-bold text-[#141722]">
                {(analytics.auditLogs || []).length} bản ghi gần nhất
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[11.5px] font-bold uppercase text-[#596070]">
                    <th className="py-2.5 pr-3">Thời gian</th>
                    <th className="py-2.5 px-3">Nhân sự</th>
                    <th className="py-2.5 px-3">Thao tác</th>
                    <th className="py-2.5 px-3">Đối tượng</th>
                    <th className="py-2.5 pl-3">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {(analytics.auditLogs || []).slice(0, 20).map((log: any) => (
                    <tr key={log.id} className="hover:bg-[#FAFAFC]">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-[12px] text-[#596070]">
                        {formatDateVi(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-bold text-[#141722]">{log.actorName}</span>{' '}
                        <span
                          className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            log.actorRole === 'admin'
                              ? 'bg-[#141722] text-white'
                              : 'bg-[#EEF3FF] text-[#2F45C5]'
                          }`}
                        >
                          {log.actorRole === 'admin' ? 'Admin' : 'Staff Kho'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#2F45C5] whitespace-nowrap">{log.action}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#141722]">{log.target}</td>
                      <td className="py-2.5 pl-3 text-[#596070]">{log.detail}</td>
                    </tr>
                  ))}
                  {(!analytics.auditLogs || analytics.auditLogs.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#8A92A6]">
                        Chưa có thao tác nào được ghi nhận.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="text-[12px] font-bold uppercase text-[#2F45C5]">
                  Ngân sách vận hành Phòng thử đồ &amp; Tư vấn trực tuyến: 1.000.000đ / tháng
                </span>
                <h2 className="mt-1 font-heading text-[21px] font-extrabold text-[#141722]">
                  Đã sử dụng: {formatVnd(analytics.aiBudgetStatus.spentVnd)} ({analytics.aiBudgetStatus.budgetPct}%)
                </h2>
                <p className="mt-1 text-[14px] font-medium text-[#596070]">
                  Chế độ điều phối hiện tại: <strong className="text-[#141722]">{analytics.aiBudgetStatus.policyMode}</strong>
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleSimulateBudget(200400, 10)}
                  className="btn-neutral px-3.5 text-[12.5px] cursor-pointer"
                >
                  Đặt mức 20%
                </button>
                <button
                  onClick={() => handleSimulateBudget(820000)}
                  className="btn-neutral px-3.5 text-[12.5px] cursor-pointer"
                >
                  Ngưỡng 82%
                </button>
                <button
                  onClick={() => handleSimulateBudget(920000)}
                  className="btn-neutral px-3.5 text-[12.5px] cursor-pointer"
                >
                  Ngưỡng 92%
                </button>
                <button
                  onClick={() => handleSimulateBudget(1000000)}
                  className="btn-primary px-3.5 text-[12.5px] cursor-pointer"
                >
                  Ngưỡng 100%
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#F4F5F7]">
              <div
                className={`h-full transition-all ${
                  analytics.aiBudgetStatus.budgetPct >= 100
                    ? 'bg-red-600'
                    : analytics.aiBudgetStatus.budgetPct >= 80
                    ? 'bg-amber-500'
                    : 'bg-[#141722]'
                }`}
                style={{ width: `${analytics.aiBudgetStatus.budgetPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-[13.5px]">
              <div className="rounded-xl bg-[#F8F9FB] border border-[#E5E7EB] p-3.5">
                <span className="text-[#596070]">Tra cứu Size &amp; Đơn hàng</span>
                <p className="price-num mt-1 text-[20px] font-extrabold text-[#141722]">{analytics.aiBudgetStatus.tier1Count} lượt</p>
              </div>
              <div className="rounded-xl bg-[#F8F9FB] border border-[#E5E7EB] p-3.5">
                <span className="text-[#596070]">Gợi ý Phối đồ &amp; Tìm kiếm</span>
                <p className="price-num mt-1 text-[20px] font-extrabold text-[#141722]">{analytics.aiBudgetStatus.tier2Count} lượt</p>
              </div>
              <div className="rounded-xl bg-[#F8F9FB] border border-[#E5E7EB] p-3.5">
                <span className="text-[#2F45C5] font-semibold">Tư vấn Chuyên sâu &amp; Thử HD</span>
                <p className="price-num mt-1 text-[20px] font-extrabold text-[#2F45C5]">{analytics.aiBudgetStatus.tier3Count} lượt</p>
              </div>
              <div className="rounded-xl bg-[#F8F9FB] border border-[#E5E7EB] p-3.5">
                <span className="text-[#596070]">Tỷ lệ Phản hồi Tức thì</span>
                <p className="price-num mt-1 text-[20px] font-extrabold text-[#15803D]">{analytics.aiBudgetStatus.cacheHitRate}%</p>
              </div>
            </div>
          </div>

          {/* Service Activity Logs */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
            <h3 className="font-heading text-[18px] font-extrabold text-[#141722]">
              Nhật ký Hỗ trợ Khách hàng &amp; Phòng thử đồ gần nhất
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[12px] font-bold uppercase text-[#596070]">
                    <th className="py-2 pr-3">Nội dung yêu cầu</th>
                    <th className="py-2 px-3">Bộ phận xử lý</th>
                    <th className="py-2 px-3">Tốc độ</th>
                    <th className="py-2 px-3">Lượt HD</th>
                    <th className="py-2 pl-3 text-right">Chi phí vận hành</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7F1]">
                  {(analytics.aiBudgetStatus.logs || []).slice(0, 10).map((lg: any) => (
                    <tr key={lg.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#222637]">{lg.query}</td>
                      <td className="py-2.5 px-3 text-[#4658CF] font-semibold">{lg.tierLabel}</td>
                      <td className="py-2.5 px-3">{lg.cached ? '✓ Hit' : '—'}</td>
                      <td className="price-num py-2.5 px-3">{lg.creditUsed}</td>
                      <td className="price-num py-2.5 pl-3 text-right font-bold">{lg.costVnd}đ</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          TAB 3: INVENTORY, RESTOCK ALERTS & PRODUCT EDITOR
      ================================================================= */}
      {tab === 'inventory' && analytics && (
        <AdminInventoryTab
          products={products}
          analytics={analytics}
          isAdmin={isAdmin}
          openAddModal={() => setShowAddModal(true)}
          openEditProduct={openEditProduct}
          onRestock={handleRestock}
          onSetOutOfStock={handleSetOutOfStock}
          refreshProductsAndCloset={refreshProductsAndCloset}
          fetchAnalytics={fetchAnalytics}
          notify={notify}
        />
      )}

      {/* =================================================================
          TAB 4: ORDERS MANAGEMENT, FILTERS & PACKING SLIP
      ================================================================= */}
      {tab === 'orders' && analytics && (
        <div className="space-y-6">
          {/* Status Filter Chips & Order Search */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: `Tất cả (${orders.length})` },
                { key: 'confirmed', label: `Chờ xác nhận (${orders.filter((o) => o.status === 'confirmed').length})` },
                { key: 'packing', label: `Đang đóng gói (${orders.filter((o) => o.status === 'packing').length})` },
                { key: 'shipping', label: `Đang giao (${orders.filter((o) => o.status === 'shipping').length})` },
                { key: 'delivered', label: `Đã giao (${orders.filter((o) => o.status === 'delivered').length})` },
                { key: 'returned', label: `Đổi trả 15 ngày (${orders.filter((o) => o.status === 'returned' || o.exchangeRequest).length})` },
                { key: 'cancelled', label: `Đã hủy (${orders.filter((o) => o.status === 'cancelled').length})` },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setOrderFilter(f.key as any)}
                  className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition cursor-pointer ${
                    orderFilter === f.key
                      ? 'bg-[#141722] text-white'
                      : 'bg-[#F4F5F7] text-[#596070] hover:bg-[#E5E7EB] hover:text-[#141722]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A92A6]" />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Tìm mã đơn, SĐT, tên khách..."
                  className="h-10 w-full rounded-xl border border-[#D1D5DB] bg-white pl-9 pr-3 text-[13.5px] text-[#141722] focus:border-[#141722] focus:outline-none"
                />
              </div>
              {orderPageCount > 1 && (
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#596070]">
                  <button
                    type="button"
                    disabled={safeOrderPage <= 1}
                    onClick={() => setOrderPage(safeOrderPage - 1)}
                    className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 disabled:opacity-40 cursor-pointer"
                    aria-label="Trang trước"
                  >
                    ‹
                  </button>
                  <span>
                    Trang {safeOrderPage}/{orderPageCount}
                  </span>
                  <button
                    type="button"
                    disabled={safeOrderPage >= orderPageCount}
                    onClick={() => setOrderPage(safeOrderPage + 1)}
                    className="h-10 rounded-xl border border-[#D1D5DB] bg-white px-3 disabled:opacity-40 cursor-pointer"
                    aria-label="Trang sau"
                  >
                    ›
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3.5">
            {filteredOrders.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[#D1D5DB] bg-white py-12 text-center text-[14px] text-[#596070]">
                Không tìm thấy đơn hàng phù hợp bộ lọc hiện tại.
              </div>
            )}
            {pagedOrders.map((ord) => (
              <div key={ord.id} className="rounded-2xl border border-[#E4E7F1] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-[15.5px] font-extrabold text-[#222637]">{ord.id}</span>
                      <span className="rounded-lg bg-[#EEF3FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4658CF]">
                        {ord.source}
                      </span>
                      {ord.shippingSpeed === 'express_2h' && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-0.5 text-[11.5px] font-extrabold text-amber-900">
                          <Zap className="h-3 w-3" /> Hỏa tốc 2h TP.HCM
                        </span>
                      )}
                      {(() => {
                        const risk = ord.codRisk || analytics?.codRiskSummary?.byOrder?.[ord.id];
                        if (!risk) return null;
                        return (
                          <span
                            title={risk.reason}
                            className={`rounded-lg px-2.5 py-0.5 text-[11.5px] font-bold ${
                              risk.level === 'high'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : risk.level === 'medium'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {risk.label}
                          </span>
                        );
                      })()}
                      {ord.fulfillment?.trackingCode && (
                        <span className="rounded-lg bg-[#141722] px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                          ✓ {ord.fulfillment.carrier} · {ord.fulfillment.trackingCode}
                        </span>
                      )}
                      <span className="text-[12.5px] text-[#5A6075]">{formatDateVi(ord.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-[#596070]">
                      {paymentMethodLabel(ord.paymentMethod)} · <strong className={isAwaitingTransfer(ord) ? 'text-amber-800' : 'text-[#222637]'}>{paymentStatusLabel(ord)}</strong>
                      {isAwaitingTransfer(ord) && <> · Nội dung chuyển khoản <strong className="font-mono text-[#222637]">{ord.id.replace(/[^A-Za-z0-9]/g, '')}</strong></>}
                    </p>
                    <p className="mt-1 text-[13.5px] text-[#222637]">
                      <strong>{ord.customer.name}</strong> · {ord.customer.phone} · {ord.customer.address}
                      {ord.delivery?.location && (
                        <>
                          {' · '}
                          <a href={googleMapsLink(ord.delivery.location)} target="_blank" rel="noreferrer"
                            className="font-semibold text-[#2F45C5] underline">Mở vị trí giao</a>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="price-num font-heading text-[17px] font-extrabold text-[#4658CF]">
                      {formatVnd(ord.total)}
                    </span>
                    {isAwaitingTransfer(ord) && (
                      <button
                        type="button"
                        onClick={() => handlePaymentStatus(ord.id, 'paid')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-[12.5px] font-bold text-white hover:bg-emerald-800 transition cursor-pointer"
                      >
                        Đã nhận tiền
                      </button>
                    )}
                    {needsRefund(ord) && (
                      <button
                        type="button"
                        onClick={() => handlePaymentStatus(ord.id, 'refunded')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 text-[12.5px] font-bold text-red-700 hover:bg-red-50 transition cursor-pointer"
                      >
                        Đã hoàn tiền
                      </button>
                    )}
                    {(ord.status === 'confirmed' || ord.status === 'packing') && (
                      <button
                        type="button"
                        onClick={() => setPickPackOrder(ord)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2F45C5] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#141722] transition cursor-pointer"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        <span>Kiểm &amp; Xuất kho</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPackingSlipOrder(ord)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-3 text-[12.5px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Vận đơn</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => printFitMateInvoice(ord)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCE4FF] bg-[#F5F8FF] px-3 text-[12.5px] font-bold text-[#2F45C5] hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Hóa đơn PDF</span>
                    </button>
                    <select
                      value={ord.status}
                      onChange={(e) => handleOrderStatus(ord.id, e.target.value)}
                      className="h-10 max-w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[13px] font-semibold text-[#222637]"
                    >
                      <option value="confirmed">Đã xác nhận</option>
                      <option value="packing">Đang đóng gói</option>
                      <option value="shipping">Đang giao hàng</option>
                      <option value="delivered">Đã giao hoàn tất (+Điểm thưởng)</option>
                      <option value="returned">Đổi / Trả hàng 15 ngày</option>
                      <option value="cancelled">Đã hủy đơn</option>
                    </select>
                  </div>
                </div>

                {(ord.exchangeRequest || ord.customerNote) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-[12.5px] text-amber-950">
                    {ord.exchangeRequest ? (
                      <span>
                        <strong>Yêu cầu Đổi/Trả 15 ngày:</strong> {ord.exchangeRequest.reason}
                        {ord.exchangeRequest.targetSize ? ` · Đổi sang Size ${ord.exchangeRequest.targetSize}` : ''}
                      </span>
                    ) : (
                      <span>
                        <strong>Ghi chú khách hàng:</strong> {ord.customerNote}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {ord.items.map((it, idx) => (
                    <span
                      key={idx}
                      className="rounded-xl border border-[#E4E7F1] bg-[#FAFAFC] px-3 py-1.5 text-[13px] font-medium text-[#222637]"
                    >
                      {it.name} (Size {it.size} × {it.quantity})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Marketing Copy Approval (Admin Only) */}
          {isAdmin && (
            <div className="rounded-2xl border border-[#E4E7F1] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-heading text-[18px] font-extrabold text-[#222637]">
                  Nội dung Organic Marketing (Nhân viên duyệt trước khi đăng)
                </h3>
              </div>
              <div className="flex min-w-0 max-w-full flex-wrap gap-2">
                <select
                  value={mktProductId}
                  onChange={(e) => setMktProductId(e.target.value)}
                  className="h-10 max-w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[13.5px]"
                >
                  {products.filter((p) => p.inStock).slice(0, 30).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.brand ? `[${p.brand}] ` : ''}{p.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleGenerateCopy}
                  className="btn-primary inline-flex items-center gap-1.5 px-4 text-[13.5px] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Tạo bản nháp
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {(analytics.marketingDrafts || []).map((draft: any) => (
                <div key={draft.id} className="rounded-xl border border-[#E4E7F1] bg-[#FAFAFC] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-heading text-[14.5px] font-bold text-[#222637]">{draft.title}</span>
                    {draft.status === 'pending_approval' ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApproveDraft(draft.id, 'approved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#4658CF] px-3 py-1 text-[12px] font-bold text-white cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Duyệt
                        </button>
                        <button
                          onClick={() => handleApproveDraft(draft.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1 text-[12px] font-bold text-red-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          Từ chối
                        </button>
                      </div>
                    ) : (
                      <span className="rounded-lg bg-[#EEF3FF] px-2.5 py-1 text-[12px] font-bold text-[#4658CF]">
                        {draft.status === 'approved' ? 'Đã duyệt' : 'Đã từ chối'}
                      </span>
                    )}
                  </div>
                  <p className="text-[13.5px] text-[#5A6075]">{draft.content}</p>
                </div>
              ))}
            </div>
          </div>
          )}
        </div>
      )}

      {/* =================================================================
          TAB 1B: TRUE ONLINE P&L, FIT/RMA INTELLIGENCE & BROKEN-SIZE DETECTOR
      ================================================================= */}
      {tab === 'online_intel' && isAdmin && analytics && (
        <AdminOnlineIntelTab
          analytics={analytics}
          refreshProductsAndCloset={refreshProductsAndCloset}
          fetchAnalytics={fetchAnalytics}
          notify={notify}
        />
      )}

      {/* =================================================================
          TAB 5: FLASH SALE CAMPAIGN & DYNAMIC VOUCHER MANAGER (ADMIN ONLY)
      ================================================================= */}
      {tab === 'vouchers' && isAdmin && analytics && (
        <AdminVouchersTab
          analytics={analytics}
          products={products}
          fetchAnalytics={fetchAnalytics}
          notify={notify}
        />
      )}

      {/* =================================================================
          TAB 6: CRM CUSTOMERS & NEWSLETTER LEADS (ADMIN ONLY)
      ================================================================= */}
      {tab === 'customers' && isAdmin && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                  QUẢN TRỊ QUAN HỆ KHÁCH HÀNG (CRM)
                </span>
                <h2 className="mt-0.5 font-heading text-[19px] font-extrabold text-[#141722]">
                  Danh sách Thành viên FitClub &amp; Thưởng điểm Tri ân
                </h2>
              </div>
              <button
                type="button"
                onClick={fetchCustomers}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-1.5 text-[12.5px] font-bold text-[#141722] hover:bg-[#ECEEF3] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Làm mới
              </button>
            </div>

            {customersLoading ? (
              <p className="py-8 text-center text-[13.5px] text-[#596070]">Đang tải danh sách khách hàng...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[11.5px] font-bold uppercase text-[#596070]">
                      <th className="py-3 pr-3">Khách hàng</th>
                      <th className="py-3 px-3">Vai trò / Hạng</th>
                      <th className="py-3 px-3">Mã Giới thiệu</th>
                      <th className="py-3 px-3">Số đơn</th>
                      <th className="py-3 px-3">Tổng chi tiêu</th>
                      <th className="py-3 px-3">FitPoint</th>
                      <th className="py-3 pl-3 text-right">Tri ân</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {customers.map((c) => (
                      <tr key={c.id} className="hover:bg-[#FAFAFC]">
                        <td className="py-3.5 pr-3">
                          <p className="font-heading font-bold text-[#141722]">{c.name}</p>
                          <p className="text-[12px] text-[#596070]">
                            {c.email} · {c.phone}
                          </p>
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                              c.role === 'admin'
                                ? 'bg-[#141722] text-white'
                                : c.role === 'staff'
                                ? 'bg-[#EEF3FF] text-[#2F45C5]'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {c.tier || c.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[12.5px] font-bold text-[#2F45C5]">
                          {c.referralCode || '—'}
                        </td>
                        <td className="price-num py-3.5 px-3 font-bold text-[#141722]">{c.orderCount}</td>
                        <td className="price-num py-3.5 px-3 font-bold text-[#141722]">{formatVnd(c.totalSpent)}</td>
                        <td className="price-num py-3.5 px-3 font-extrabold text-[#2F45C5]">
                          {c.role === 'member' ? `${c.points} điểm` : '—'}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          {c.role === 'member' ? (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.grantCustomerPoints(
                                    c.id,
                                    100,
                                    'Quà tặng tri ân thành viên FitClub từ FITMATE Online'
                                  );
                                  await fetchCustomers();
                                  await fetchAnalytics();
                                  notify(`Đã tặng +100 FitPoint & gửi thông báo tới ${c.name}!`);
                                } catch (err: any) {
                                  notify(err.message || 'Không thể tặng điểm.', 'warning');
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-xl bg-[#EEF3FF] px-3 py-1.5 text-[12px] font-bold text-[#2F45C5] hover:bg-[#DBE4FF] cursor-pointer"
                            >
                              <Gift className="h-3.5 w-3.5" />
                              <span>+100 FitPoint</span>
                            </button>
                          ) : (
                            <span className="text-[12px] text-[#8A92A6]">Nội bộ</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Newsletter & First-Order Leads */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                  KHÁCH ĐĂNG KÝ NHẬN ƯU ĐÃI (LEADS)
                </span>
                <h3 className="mt-0.5 font-heading text-[18px] font-extrabold text-[#141722]">
                  Danh sách Email / SĐT nhận mã FITMATE10 ({newsletterLeads.length})
                </h3>
              </div>
            </div>

            {newsletterLeads.length > 0 ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {newsletterLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-4 py-3 text-[13px]"
                  >
                    <div>
                      <p className="font-bold text-[#141722]">{lead.contact}</p>
                      <p className="text-[11.5px] text-[#596070]">
                        Nguồn: {lead.source === 'welcome_popup' ? 'Popup Khách mới' : lead.source} ·{' '}
                        {formatDateVi(lead.createdAt)}
                      </p>
                    </div>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      FITMATE10
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13.5px] text-[#596070]">
                Chưa có khách mới đăng ký nhận ưu đãi từ Popup Chào mừng hoặc Footer.
              </p>
            )}
          </div>
        </div>
      )}

      {/* =================================================================
          TAB 7: REVIEWS MODERATION & OFFICIAL SHOP REPLIES (ADMIN & STAFF)
      ================================================================= */}
      {/* =================================================================
          TAB: RMA 15-DAY SIZE EXCHANGE & RETURN WORKFLOW (ADMIN & STAFF)
      ================================================================= */}
      {tab === 'rma' && analytics && (
        <AdminRmaTab
          rmaRequests={analytics.rmaRequests || []}
          refreshProductsAndCloset={refreshProductsAndCloset}
          fetchAnalytics={fetchAnalytics}
          notify={notify}
        />
      )}

      {tab === 'reviews' && (
        <AdminReviewsTab
          adminReviews={adminReviews}
          reviewsLoading={reviewsLoading}
          fetchReviews={fetchReviews}
          fetchAnalytics={fetchAnalytics}
          notify={notify}
        />
      )}

      {/* Edit Product Modal (Price, Badge, Per-Size Stock) */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#141722]/50 backdrop-blur-[2px]" onClick={() => setEditingProduct(null)} />
          <form
            onSubmit={handleSaveEditProduct}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                  {editingProduct.sku} · {isAdmin ? 'CHỈNH SỬA GIÁ & TỒN KHO' : 'CẬP NHẬT TỒN KHO ONLINE'}
                </span>
                <h3 className="mt-0.5 font-heading text-[19px] font-extrabold text-[#141722]">
                  {editingProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="h-4 w-4 text-[#596070]" />
              </button>
            </div>

            {isAdmin ? (
              <div className="space-y-3 text-[13.5px]">
                <div>
                  <label className="font-bold text-[#141722]">Tên sản phẩm</label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-[#141722]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#141722]">Giá bán hiện tại (VNĐ)</label>
                    <input
                      type="number"
                      step={1000}
                      value={editPrice}
                      onChange={(e) => setEditPrice(Number(e.target.value))}
                      className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-[#141722]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#141722]">Giá niêm yết gốc (VNĐ)</label>
                    <input
                      type="number"
                      step={1000}
                      value={editOriginalPrice}
                      onChange={(e) => setEditOriginalPrice(Number(e.target.value))}
                      className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-[#141722]"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-[#141722]">Nhãn nổi bật (Badge — để trống nếu bỏ nhãn)</label>
                  <input
                    value={editBadge}
                    onChange={(e) => setEditBadge(e.target.value)}
                    placeholder="VD: Bán chạy, Mới về, Flash Deal..."
                    className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] px-3 text-[#141722]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-[#141722]">Mô tả sản phẩm</label>
                    <button
                      type="button"
                      disabled={aiCopyBusy}
                      onClick={async () => {
                        if (!editingProduct) return;
                        setAiCopyBusy(true);
                        try {
                          const copy = await api.generateProductCopy(editingProduct.id);
                          setEditDescription(copy.description);
                          notify(copy.source === 'gemini' ? 'AI đã viết bản nháp mô tả. Hãy đọc lại trước khi lưu.' : 'Đã tạo bản nháp từ thông tin sản phẩm (chưa cấu hình khóa Gemini).', 'info');
                        } catch (err: any) {
                          notify(err.message || 'Không tạo được mô tả.', 'warning');
                        } finally {
                          setAiCopyBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#C5D5FF] bg-[#EEF3FF] px-2.5 py-1 text-[12px] font-bold text-[#2F45C5] disabled:opacity-50 cursor-pointer"
                    >
                      {aiCopyBusy ? 'Đang viết...' : '✨ AI viết mô tả'}
                    </button>
                  </div>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows={4}
                    className="mt-1 w-full rounded-xl border border-[#D1D5DB] px-3 py-2 text-[13px] text-[#141722]"
                  />
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3.5 py-2.5 text-[12.5px] text-[#596070]">
                Tài khoản Nhân viên Kho Online chỉ có quyền điều chỉnh số lượng tồn kho từng size. Giá bán và nhãn khuyến mãi do Quản trị viên quản lý.
              </p>
            )}

            <div className="space-y-2 pt-1">
              <label className="text-[13px] font-bold text-[#141722]">Tồn kho chi tiết theo Size (Kho vận Online TP.HCM)</label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {editVariants.map((v, idx) => (
                  <div key={v.size} className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-2.5">
                    <span className="block text-[11.5px] font-extrabold text-[#596070]">Size {v.size}</span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={v.stock}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setEditVariants((prev) => prev.map((item, i) => (i === idx ? { ...item, stock: val } : item)));
                      }}
                      className="mt-1 h-9 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-[14px] font-bold text-[#141722]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="btn-neutral px-4 text-[13.5px] cursor-pointer"
              >
                Hủy
              </button>
              <button type="submit" disabled={editBusy} className="btn-primary px-5 text-[13.5px] cursor-pointer">
                {editBusy ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Packing Slip & Shipping Label Modal */}
      <AdminPackingSlipModal
        order={packingSlipOrder}
        onClose={() => setPackingSlipOrder(null)}
      />

      {/* Add SKU Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#222637]/40 backdrop-blur-[2px]" onClick={() => setShowAddModal(false)} />
          <form
            onSubmit={handleCreateProduct}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E4E7F1] bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-heading text-[20px] font-extrabold text-[#222637]">Thêm SKU mới vào cửa hàng</h3>
            <div className="space-y-3 text-[14px]">
              <div>
                <label className="font-semibold text-[#222637]">Tên sản phẩm</label>
                <input
                  required
                  value={newSkuName}
                  onChange={(e) => setNewSkuName(e.target.value)}
                  placeholder="VD: Áo Sơ Mi Pastel Blue Oversize"
                  className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] px-3 text-[#222637]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#222637]">Mã SKU</label>
                  <input
                    required
                    value={newSkuCode}
                    onChange={(e) => setNewSkuCode(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] px-3"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#222637]">Giá bán (VNĐ)</label>
                  <input
                    required
                    type="number"
                    value={newSkuPrice}
                    onChange={(e) => setNewSkuPrice(Number(e.target.value))}
                    className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] px-3"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#222637]">Danh mục</label>
                  <select
                    value={newSkuCategory}
                    onChange={(e) => setNewSkuCategory(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3"
                  >
                    <option value="top">Áo</option>
                    <option value="outerwear">Áo khoác</option>
                    <option value="bottom">Quần</option>
                    <option value="footwear">Giày</option>
                    <option value="accessory">Phụ kiện</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[#222637]">Màu sắc</label>
                  <select
                    value={newSkuColor}
                    onChange={(e) => setNewSkuColor(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3"
                  >
                    <option value="skyblue">Xanh pastel</option>
                    <option value="beige">Be</option>
                    <option value="white">Trắng</option>
                    <option value="black">Đen</option>
                    <option value="indigo">Xanh denim</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="btn-neutral px-4 text-[14px] cursor-pointer"
              >
                Hủy
              </button>
              <button type="submit" className="btn-primary px-5 text-[14px] cursor-pointer">
                Lưu SKU
              </button>
            </div>
          </form>
        </div>
      )}

      {pickPackOrder && (
        <AdminPickPackModal
          order={pickPackOrder}
          onClose={() => setPickPackOrder(null)}
          onCompleted={async () => {
            await refreshProductsAndCloset();
            await fetchAnalytics();
          }}
          notify={notify}
        />
      )}

      {loading && !analytics && (
        <div className="py-12 text-center text-[14px] text-[#5A6075]">Đang tải dữ liệu quản trị...</div>
      )}
    </div>
  );
}
