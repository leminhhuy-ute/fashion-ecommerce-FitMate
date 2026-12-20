import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Search, Sparkles, Package, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isStudioRoute } from './StudioHubShell';

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, openAuthModal, lang } = useApp();
  const vi = lang === 'vi';

  const items = [
    {
      to: '/',
      label: vi ? 'Trang chủ' : 'Home',
      icon: Home,
      active: pathname === '/',
    },
    {
      to: '/shop',
      label: vi ? 'Mua sắm' : 'Shop',
      icon: Search,
      active: pathname.startsWith('/shop') || pathname.startsWith('/product/'),
    },
    {
      to: '/studio',
      label: 'Studio',
      icon: Sparkles,
      active: isStudioRoute(pathname),
    },
    {
      to: '/orders',
      label: vi ? 'Đơn hàng' : 'Orders',
      icon: Package,
      active: pathname.startsWith('/orders') || pathname.startsWith('/checkout'),
    },
  ];

  const accountActive = pathname.startsWith('/account') || pathname.startsWith('/admin');

  return (
    <nav
      aria-label={vi ? 'Điều hướng di động' : 'Mobile navigation'}
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#E5E7EB] bg-white/98 px-1 shadow-[0_-4px_16px_rgba(20,23,34,0.06)] md:hidden"
    >
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className={`flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium transition ${
            item.active ? 'text-[#2F45C5] font-bold' : 'text-[#596070]'
          }`}
        >
          <item.icon className={`h-5 w-5 ${item.active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
          <span>{item.label}</span>
        </Link>
      ))}
      <button
        type="button"
        onClick={() => (user ? navigate('/account') : openAuthModal('login'))}
        className={`flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium transition cursor-pointer ${
          accountActive ? 'text-[#2F45C5] font-bold' : 'text-[#596070] hover:text-[#141722]'
        }`}
      >
        <User className={`h-5 w-5 ${accountActive ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
        <span>{user ? user.name.split(' ').slice(-1)[0] : vi ? 'Tài khoản' : 'Account'}</span>
      </button>
    </nav>
  );
}
