import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Package, Coins, Sparkles, MessageSquare, CheckCheck } from 'lucide-react';
import { api, formatDateVi } from '../lib/api';
import { useApp } from '../context/AppContext';
import type { AppNotification } from '../types';

export function NotificationBell() {
  const { user, orders } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null);

  const loadNotifications = () => {
    api
      .getNotifications()
      .then((res) => {
        setItems(res.notifications || []);
        setUnread(res.unreadCount || 0);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadNotifications();
  }, [user?.id, orders.length]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleMarkAllRead = async () => {
    await api.markAllNotificationsRead().catch(() => {});
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
  };

  const iconForType = (type: string) => {
    if (type === 'order') return <Package className="h-4 w-4 text-[#2F45C5]" />;
    if (type === 'points') return <Coins className="h-4 w-4 text-amber-600" />;
    if (type === 'review') return <MessageSquare className="h-4 w-4 text-emerald-600" />;
    return <Sparkles className="h-4 w-4 text-[#141722]" />;
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        aria-label={`Thông báo (${unread} chưa đọc)`}
        title="Thông báo"
        className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#141722] hover:bg-[#F4F5F7] transition cursor-pointer"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="price-num absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3 bg-[#FAFAFB]">
            <h3 className="font-heading text-[14.5px] font-extrabold text-[#141722]">
              Thông báo ({unread} mới)
            </h3>
            {unread > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Đã đọc tất cả</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F0F1F5]">
            {items.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-[#596070]">Chưa có thông báo mới nào.</div>
            ) : (
              items.map((n) => (
                <Link
                  key={n.id}
                  to={n.link || '/account'}
                  onClick={() => setOpen(false)}
                  className={`flex items-start gap-3 px-4 py-3 transition hover:bg-[#F8F9FB] ${
                    !n.read ? 'bg-[#F8FAFF]' : 'bg-white'
                  }`}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4F5F7]">
                    {iconForType(n.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-bold text-[#141722] leading-snug">{n.title}</p>
                      {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#2F45C5]" />}
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#596070] line-clamp-2">{n.body}</p>
                    <p className="mt-1 text-[10.5px] text-[#8A92A6]">{formatDateVi(n.createdAt)}</p>
                  </div>
                </Link>
              ))
            )}
          </div>

          <div className="border-t border-[#E5E7EB] bg-[#FAFAFB] px-4 py-2.5 text-center">
            <Link
              to="/account"
              onClick={() => setOpen(false)}
              className="text-[12.5px] font-bold text-[#141722] hover:text-[#2F45C5]"
            >
              Vào Trung tâm Tài khoản →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
