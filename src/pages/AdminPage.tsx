import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { FitMateLogo } from '../components/FitMateLogo';
import { ADMIN_GROUPS, AdminShell, STAFF_GROUPS } from '../components/admin/AdminShell';
import { AdminHome, restockReady } from '../components/admin/AdminHome';
import { AdminAssistantTab, type ChatTurn } from '../components/admin/AdminAssistantTab';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminInventoryTab, EMPTY_DRAFT, type StockDraft } from '../components/admin/AdminInventoryTab';
import { AdminRmaTab } from '../components/admin/AdminRmaTab';
import { AdminReviewsTab } from '../components/admin/AdminReviewsTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminVouchersTab } from '../components/admin/AdminVouchersTab';
import { AdminCustomersTab } from '../components/admin/AdminCustomersTab';
import { AdminAffiliateTab } from '../components/admin/AdminAffiliateTab';
import { AdminKolTab } from '../components/admin/AdminKolTab';
import { AdminPostsTab } from '../components/admin/AdminPostsTab';
import { AdminReportsTab } from '../components/admin/AdminReportsTab';
import { AdminStaffTab } from '../components/admin/AdminStaffTab';
import { AdminActivityTab } from '../components/admin/AdminActivityTab';
import { Button, EmptyState, Field, Loading, errorText, inputClass, type Notify } from '../components/admin/adminUi';
import { orderCount, type AdminData } from '../components/admin/adminData';
import type { AuthUser } from '../types';

const REFRESH_MS = 30_000;

function CenterCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F5F6F9] px-4 py-10 text-[#141722]">
      <div className="w-full max-w-[440px] rounded-2xl border border-[#E1E4EC] bg-white p-6 sm:p-8">
        <Link to="/" aria-label="Về cửa hàng"><FitMateLogo /></Link>
        <h1 className="mt-6 font-heading text-[22px] font-bold leading-tight">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function SignIn({ user, login }: { user: AuthUser | null; login: (identifier: string, password: string) => Promise<void> }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(identifier.trim(), password);
    } catch (failure) {
      setError(errorText(failure, 'Chưa đăng nhập được. Vui lòng thử lại.'));
      setBusy(false);
    }
  };
  return (
    <CenterCard title={user ? 'Tài khoản này không vào được trang làm việc' : 'Đăng nhập để làm việc'}>
      <p className="mt-2 text-[15px] text-[#5C6274]">
        {user && `Bạn đang dùng tài khoản khách hàng ${user.name}. `}Trang này dành cho nhân viên và quản trị viên của FitMate.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <Field label="Email hoặc số điện thoại">{(props) => <input {...props} required autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className={inputClass} />}</Field>
        <Field label="Mật khẩu" hint="Quên mật khẩu? Nhờ quản trị viên cấp lại.">{(props) => <input {...props} required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />}</Field>
        {error && <p role="alert" className="text-[14.5px] font-semibold text-[#B42318]">{error}</p>}
        <Button tone="primary" type="submit" busy={busy} className="w-full">Đăng nhập</Button>
        <Link to="/" className="flex min-h-11 items-center justify-center text-[14.5px] font-semibold text-[#2F45C5] hover:underline">Về cửa hàng</Link>
      </form>
    </CenterCard>
  );
}

function FirstPassword({ user, onDone, onLogout, notify }: { user: AuthUser; onDone: () => Promise<void>; onLogout: () => void; notify: Notify }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (next !== repeat) return setError('Hai lần nhập mật khẩu mới chưa giống nhau.');
    setBusy(true);
    setError('');
    try {
      await api.changePassword({ currentPassword: current, newPassword: next });
      await onDone();
      notify('Đã đổi mật khẩu. Bạn có thể bắt đầu làm việc.');
    } catch (failure) {
      setError(errorText(failure, 'Chưa đổi được mật khẩu.'));
    } finally { setBusy(false); }
  };
  return (
    <CenterCard title="Đổi mật khẩu trước khi bắt đầu">
      <p className="mt-2 text-[15px] text-[#5C6274]">Chào {user.name}. Bạn đang dùng mật khẩu tạm do quản trị viên cấp, hãy đặt mật khẩu riêng mà chỉ bạn biết.</p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <Field label="Mật khẩu tạm">{(props) => <input {...props} required type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} className={inputClass} />}</Field>
        <Field label="Mật khẩu mới" hint="Ít nhất 8 ký tự">{(props) => <input {...props} required minLength={8} type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} className={inputClass} />}</Field>
        <Field label="Nhập lại mật khẩu mới">{(props) => <input {...props} required minLength={8} type="password" autoComplete="new-password" value={repeat} onChange={(event) => setRepeat(event.target.value)} className={inputClass} />}</Field>
        {error && <p role="alert" className="text-[14.5px] font-semibold text-[#B42318]">{error}</p>}
        <Button tone="primary" type="submit" busy={busy} className="w-full">Lưu và vào làm việc</Button>
        <Button tone="quiet" className="w-full" onClick={onLogout}>Đăng xuất</Button>
      </form>
    </CenterCard>
  );
}

/** Loads the shop's working data, keeps it fresh, and says so when a new order arrives. */
function useAdminData(active: boolean, isAdmin: boolean, notify: Notify) {
  const [data, setData] = useState<Omit<AdminData, 'isAdmin' | 'reload' | 'notify'> | null>(null);
  const [failed, setFailed] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const run = useRef(0);

  const reload = useCallback(async () => {
    const current = ++run.current;
    try {
      const [productRes, orderRes, analytics, reviewRes] = await Promise.all([
        api.getAdminProducts(), api.getOrders(), api.getAdminAnalytics(), api.getAdminReviews(),
      ]);
      // A slower, older answer must not replace a newer one
      if (current !== run.current) return;
      const fresh = known.current ? orderRes.orders.filter((order) => !known.current!.has(order.id)) : [];
      known.current = new Set(orderRes.orders.map((order) => order.id));
      setData({ products: productRes.products, orders: orderRes.orders, analytics, reviews: reviewRes.reviews });
      setFailed(false);
      if (fresh.length) notify(fresh.length === 1 ? `Có đơn mới: ${fresh[0].id}` : `Có ${fresh.length} đơn mới`, 'info');
    } catch {
      if (current === run.current) setFailed(true);
    }
  }, [notify]);

  useEffect(() => {
    known.current = null;
    setData(null);
    if (!active) return;
    reload();
    const refresh = () => { if (!document.hidden) reload(); };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      run.current += 1;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [active, isAdmin, reload]);

  return { data, failed, reload };
}

export default function AdminPage() {
  const { user, loading, loginWithCredentials, logoutAccount, refreshProductsAndCloset, notify } = useApp();
  const [section = '', view = ''] = (useParams()['*'] || '').split('/');
  const location = useLocation();
  const isAdmin = user?.role === 'admin';
  const allowed = isAdmin || user?.role === 'staff';
  const ready = Boolean(allowed && !user?.mustChangePassword);
  const { data, failed, reload } = useAdminData(ready, isAdmin, notify);
  const [stockDraft, setStockDraft] = useState<StockDraft>(EMPTY_DRAFT);
  // Kept here so the conversation is still there after visiting another screen
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const unsaved = Object.keys(stockDraft.values).length > 0;

  // Prices and stock may have changed here: the storefront reads them again on the way out
  useEffect(() => () => { refreshProductsAndCloset(); }, [refreshProductsAndCloset]);
  useEffect(() => { setStockDraft(EMPTY_DRAFT); setChat([]); }, [user?.id]);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  if (loading) return <div className="min-h-dvh bg-[#F5F6F9] pt-24"><Loading /></div>;

  if (!user || !allowed) return <SignIn key={user?.id || 'guest'} user={user} login={loginWithCredentials} />;

  if (user.mustChangePassword) return <FirstPassword user={user} onDone={refreshProductsAndCloset} onLogout={logoutAccount} notify={notify} />;

  const sections = (isAdmin ? ADMIN_GROUPS : STAFF_GROUPS).flatMap((group) => group.sections);
  if (!sections.some((entry) => entry.path === section)) {
    const hidden = ADMIN_GROUPS.flatMap((group) => group.sections).find((entry) => entry.path === section);
    return <Navigate to="/admin" replace state={hidden ? { denied: hidden.label } : undefined} />;
  }
  const denied = (location.state as { denied?: string } | null)?.denied;

  const counts: Record<string, number> = data ? {
    orders: orderCount(data.orders, 'todo'),
    returns: data.analytics.rmaRequests.filter((rma) => rma.status === 'pending').length,
    reviews: data.reviews.filter((review) => !review.adminReply && !review.hidden).length,
    inventory: restockReady(data).length,
    affiliate: data.analytics.affiliateTodo || 0,
    kol: data.analytics.kolTodo || 0,
  } : {};

  const screen = () => {
    if (!data) {
      return failed
        ? <EmptyState title="Chưa tải được dữ liệu" action={<Button tone="primary" onClick={reload}>Thử lại</Button>}>Hãy kiểm tra mạng rồi bấm thử lại.</EmptyState>
        : <Loading />;
    }
    const all: AdminData = { ...data, isAdmin, reload, notify };
    switch (section) {
      case 'assistant': return <AdminAssistantTab data={all} chat={chat} setChat={setChat} />;
      case 'orders': return <AdminOrdersTab data={all} />;
      case 'inventory': return <AdminInventoryTab data={all} view={view} draft={stockDraft} setDraft={setStockDraft} />;
      case 'returns': return <AdminRmaTab data={all} />;
      case 'reviews': return <AdminReviewsTab data={all} />;
      case 'products': return <AdminProductsTab data={all} />;
      case 'promotions': return <AdminVouchersTab data={all} />;
      case 'customers': return <AdminCustomersTab notify={notify} />;
      case 'posts': return <AdminPostsTab data={all} />;
      case 'affiliate': return <AdminAffiliateTab products={data.products} notify={notify} onChange={reload} />;
      case 'kol': return <AdminKolTab products={data.products} view={view} notify={notify} onChange={reload} />;
      case 'reports': return <AdminReportsTab data={all} />;
      case 'staff': return <AdminStaffTab currentUserId={user.id} notify={notify} />;
      case 'activity': return <AdminActivityTab data={all} />;
      default: return <AdminHome data={all} user={user} />;
    }
  };

  return (
    <AdminShell user={user} counts={counts} onLogout={logoutAccount}>
      {data && failed && (
        <p role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FEF0C7] px-4 py-2.5 text-[14.5px] text-[#4A2F07]">
          Đang mất kết nối, số liệu có thể đã cũ. <button type="button" onClick={reload} className="font-semibold underline cursor-pointer">Thử lại</button>
        </p>
      )}
      {denied && <p role="status" className="mb-4 rounded-lg bg-[#FEF0C7] px-4 py-2.5 text-[14.5px] text-[#4A2F07]">Mục “{denied}” chỉ dành cho quản trị viên.</p>}
      {screen()}
    </AdminShell>
  );
}
