import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Search, Sparkles, Shirt, User } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { user, openAuthModal, setProfileModalOpen, lang } = useApp();
  const vi = lang === 'vi';

  const items = [
    { to: '/', label: vi ? 'Trang chủ' : 'Home', icon: Home },
    { to: '/shop', label: vi ? 'Sản phẩm' : 'Shop', icon: Search },
    { to: '/fitting-room', label: vi ? 'Thử đồ' : 'Fitting', icon: Shirt },
    { to: '/stylist', label: vi ? 'Phối đồ' : 'Stylist', icon: Sparkles },
  ];

  return (
    <nav
      aria-label={vi ? 'Điều hướng di động' : 'Mobile navigation'}
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#E5E7EB] bg-white/98 px-1 shadow-[0_-4px_16px_rgba(20,23,34,0.06)] md:hidden"
    >
      {items.map((item) => {
        const active = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to));
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium transition ${
              active ? 'text-[#141722] font-bold' : 'text-[#596070]'
            }`}
          >
            <item.icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <button
        onClick={() => (user ? setProfileModalOpen(true) : openAuthModal('login'))}
        className="flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium text-[#596070] hover:text-[#141722] cursor-pointer"
      >
        <User className="h-5 w-5 stroke-[1.8]" />
        <span>{user ? user.name.split(' ').slice(-1)[0] : vi ? 'Tài khoản' : 'Account'}</span>
      </button>
    </nav>
  );
}
