import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3, ChevronDown, ClipboardList, ExternalLink, FileText, History, House, Link2, LogOut, Megaphone, Menu, MessageSquare, Package, RotateCcw, Shirt, Sparkles, Ticket, UserCog, Users, X,
} from 'lucide-react';
import { FitMateLogo } from '../FitMateLogo';
import { useDismiss } from '../../lib/useDismiss';
import type { AuthUser } from '../../types';

export interface AdminSection {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const HOME: AdminSection = { path: '', label: 'Việc hôm nay', icon: House };
const ASSISTANT: AdminSection = { path: 'assistant', label: 'Trợ lý AI', icon: Sparkles };
const OPERATIONS: AdminSection[] = [
  { path: 'orders', label: 'Đơn hàng', icon: ClipboardList },
  { path: 'inventory', label: 'Kho hàng', icon: Package },
  { path: 'returns', label: 'Đổi trả', icon: RotateCcw },
  { path: 'reviews', label: 'Đánh giá', icon: MessageSquare },
];

export interface AdminGroup {
  label?: string;
  sections: AdminSection[];
  collapsible?: boolean;
}

export const STAFF_GROUPS: AdminGroup[] = [{ sections: [HOME, ASSISTANT, ...OPERATIONS] }];

export const ADMIN_GROUPS: AdminGroup[] = [
  { sections: [HOME, ASSISTANT] },
  { label: 'Vận hành', sections: OPERATIONS, collapsible: true },
  {
    label: 'Bán hàng',
    sections: [
      { path: 'products', label: 'Sản phẩm', icon: Shirt },
      { path: 'promotions', label: 'Khuyến mãi', icon: Ticket },
      { path: 'customers', label: 'Khách hàng', icon: Users },
      { path: 'posts', label: 'Bài đăng', icon: FileText },
      { path: 'affiliate', label: 'Tiếp thị liên kết', icon: Link2 },
      { path: 'kol', label: 'Chiến dịch KOL', icon: Megaphone },
    ],
  },
  {
    label: 'Quản lý',
    sections: [
      { path: 'reports', label: 'Báo cáo', icon: BarChart3 },
      { path: 'staff', label: 'Nhân viên', icon: UserCog },
      { path: 'activity', label: 'Nhật ký', icon: History },
    ],
  },
];

export const sectionUrl = (path: string) => (path ? `/admin/${path}` : '/admin');

const ROLE_NAMES = { staff: 'Nhân viên', admin: 'Quản trị viên', member: '' };

const COLLAPSED_KEY = 'fitmate_admin_operations_collapsed';

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function CountBubble({ count, className = '' }: { count?: number; className?: string }) {
  if (!count) return null;
  return (
    <span className={`price-num min-w-5 rounded-full bg-[#B42318] px-1.5 text-center text-[12px] font-bold leading-5 text-white ${className}`}>
      {count > 99 ? '99+' : count}
      <span className="sr-only"> việc cần xử lý</span>
    </span>
  );
}

export function AdminShell({ user, counts, onLogout, children }: {
  user: AuthUser;
  counts: Record<string, number>;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const isAdmin = user.role === 'admin';
  const groups = isAdmin ? ADMIN_GROUPS : STAFF_GROUPS;
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const content = useRef<HTMLElement>(null);
  useDismiss(menuOpen, () => setMenuOpen(false));
  useEffect(() => setMenuOpen(false), [pathname]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
    } catch {
      // Storage blocked: the choice lasts until the page is reloaded.
    }
  };

  // Phones: the five daily screens at the bottom. For an admin the rest sits behind "Thêm".
  const bottom = isAdmin ? [HOME, ...OPERATIONS.slice(0, 3)] : [HOME, ...OPERATIONS];

  const links = (
    <nav aria-label="Khu vực làm việc" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((group, index) => {
        const closed = Boolean(group.collapsible && collapsed);
        // A closed group still shows how much work waits inside and whether the open page is one of its own.
        const waiting = group.sections.reduce((sum, section) => sum + (counts[section.path] || 0), 0);
        const holdsCurrent = group.sections.some((section) => `${pathname}/`.startsWith(`${sectionUrl(section.path)}/`));
        return (
          <div key={group.label || index}>
            {group.collapsible ? (
              <button type="button" onClick={toggleCollapsed} aria-expanded={!closed}
                className={`mb-1 flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-[13px] font-semibold transition-colors cursor-pointer lg:min-h-9 ${
                  closed && holdsCurrent ? 'bg-[#E8ECFB] text-[#2336A3]' : 'text-[#5C6274] hover:bg-[#F1F3F7] hover:text-[#141722]'
                }`}>
                {group.label}
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${closed ? '-rotate-90' : ''}`} />
                {closed && <CountBubble count={waiting} className="ml-auto" />}
              </button>
            ) : group.label && <p className="mb-1 px-3 text-[13px] font-semibold text-[#5C6274]">{group.label}</p>}
            <ul className="space-y-0.5" hidden={closed}>
              {group.sections.map((section) => (
                <li key={section.path}>
                  <NavLink
                    to={sectionUrl(section.path)}
                    end={!section.path}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-semibold transition-colors lg:min-h-10 ${
                        isActive ? 'bg-[#E8ECFB] text-[#2336A3]' : 'text-[#414757] hover:bg-[#F1F3F7] hover:text-[#141722]'
                      }`
                    }
                  >
                    <section.icon className="h-5 w-5 shrink-0" />
                    <span className="flex-1">{section.label}</span>
                    <CountBubble count={counts[section.path]} />
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const account = (
    <div className="border-t border-[#E6E8EF] p-3">
      <div className="px-3 pb-2">
        <p className="truncate text-[14.5px] font-semibold text-[#141722]">{user.name}</p>
        <p className="text-[13px] text-[#5C6274]">{ROLE_NAMES[user.role]}</p>
      </div>
      <Link to="/" className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14.5px] font-semibold text-[#414757] hover:bg-[#F1F3F7] lg:min-h-10">
        <ExternalLink className="h-4.5 w-4.5" /> Xem cửa hàng
      </Link>
      <button type="button" onClick={onLogout} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[14.5px] font-semibold text-[#414757] hover:bg-[#F1F3F7] cursor-pointer lg:min-h-10">
        <LogOut className="h-4.5 w-4.5" /> Đăng xuất
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#F5F6F9] text-[#141722] lg:pl-[248px]">
      <a href="#admin-content" onClick={(event) => { event.preventDefault(); content.current?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold">
        Đến nội dung chính
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-[#E1E4EC] bg-white lg:flex">
        <Link to="/admin" className="flex h-16 items-center border-b border-[#E6E8EF] px-6" aria-label="Về trang Việc hôm nay">
          <FitMateLogo />
        </Link>
        {links}
        {account}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E1E4EC] bg-white px-4 lg:hidden">
        <Link to="/admin" aria-label="Về trang Việc hôm nay"><FitMateLogo /></Link>
        <button type="button" onClick={() => setMenuOpen(true)} aria-label="Mở menu"
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#F1F3F7] cursor-pointer">
          <Menu className="h-5.5 w-5.5" />
        </button>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-[#141722]/55" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[290px] max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-[#E6E8EF] pl-6 pr-2">
              <span className="font-heading font-bold">Menu</span>
              <button type="button" autoFocus onClick={() => setMenuOpen(false)} aria-label="Đóng menu"
                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#F1F3F7] cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            {links}
            {account}
          </div>
        </div>
      )}

      <main id="admin-content" ref={content} tabIndex={-1} className="mx-auto max-w-[1180px] px-4 pb-28 pt-5 outline-none sm:px-6 lg:pb-16 lg:pt-8">
        {children}
      </main>

      <nav aria-label="Lối tắt" className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-[#E1E4EC] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {bottom.map((section) => (
          <NavLink key={section.path} to={sectionUrl(section.path)} end={!section.path}
            className={({ isActive }) => `relative flex h-15 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${isActive ? 'text-[#2F45C5]' : 'text-[#5C6274]'}`}>
            <section.icon className="h-5.5 w-5.5" />
            {section.path ? section.label : 'Hôm nay'}
            <CountBubble count={counts[section.path]} className="absolute left-1/2 top-1 ml-1.5" />
          </NavLink>
        ))}
        {isAdmin && (
          <button type="button" onClick={() => setMenuOpen(true)} className="flex h-15 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold text-[#5C6274] cursor-pointer">
            <Menu className="h-5.5 w-5.5" /> Thêm
          </button>
        )}
      </nav>
    </div>
  );
}
