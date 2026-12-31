import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Phone, X, MessageSquareText, Headset, ArrowUp } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function FloatingSupportWidget() {
  const { pathname } = useLocation();
  const { assistantOpen, setAssistantOpen } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [showTop, setShowTop] = useState(false);
  // On phones the button sits over the page, so it steps aside while the reader moves down and returns on the way up
  const isProductDetail = pathname.startsWith('/product/');
  // A product page has the buy bar in the same corner, so there the button only appears on the way up
  const [aside, setAside] = useState(isProductDetail);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      setShowTop(y > 520);
      if (y < 80) setAside(isProductDetail);
      else if (Math.abs(y - last) < 12) return;
      else setAside(y > last);
      last = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isProductDetail]);

  useEffect(() => { setExpanded(false); setAside(isProductDetail); }, [pathname, isProductDetail]);

  if (assistantOpen) return null;

  return (
    <div
      className={`fixed right-3 z-30 flex flex-col items-end gap-2.5 transition duration-200 md:bottom-6 md:right-6 ${
        isProductDetail ? 'bottom-36' : 'bottom-20'
      } ${aside && !expanded ? 'max-md:invisible max-md:translate-y-4 max-md:opacity-0' : ''}`}
    >
      {expanded && (
        <div className="flex flex-col items-end gap-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
          {/* 1. Online Stylist & CSKH */}
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              setAssistantOpen(true);
            }}
            className="flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-white pl-4 pr-2.5 py-2 text-[13px] font-bold text-[#141722] shadow-lg hover:border-[#141722] transition cursor-pointer"
          >
            <span>Tư vấn chọn size & phối đồ trực tuyến</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141722] text-white">
              <MessageSquareText className="h-4 w-4" />
            </span>
          </button>

          {/* 2. Hotline */}
          <a
            href="tel:1900272737"
            onClick={() => setExpanded(false)}
            className="flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-white pl-4 pr-2.5 py-2 text-[13px] font-semibold text-[#141722] shadow-lg hover:border-[#141722] transition"
          >
            <span>Hotline 1900.2727.37 (8:30 - 22:00)</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2F45C5] text-white">
              <Phone className="h-4 w-4" />
            </span>
          </a>
        </div>
      )}

      {showTop && !expanded && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Cuộn lên đầu trang"
          title="Lên đầu trang"
          data-snow
          className="hidden h-10 w-10 items-center md:flex justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-[#141722] shadow-lg transition hover:border-[#141722] cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Main Compact Launcher Button (Never covers bottom-right cards/buttons) */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        title="Tư vấn chọn size & Hỗ trợ khách hàng"
        aria-label={expanded ? 'Đóng menu hỗ trợ' : 'Mở hỗ trợ khách hàng FitMate'}
        data-snow
        className="group relative flex h-11 w-11 items-center justify-center rounded-full bg-[#141722] text-white shadow-xl md:h-12 md:w-12 ring-4 ring-black/10 transition hover:scale-105 cursor-pointer"
      >
        {!expanded && (
          <span className="absolute right-0 top-0 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
          </span>
        )}
        {expanded ? <X className="h-5 w-5" /> : <Headset className="h-5 w-5" />}
        {!expanded && (
          <span className="pointer-events-none absolute right-14 whitespace-nowrap rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-bold text-[#141722] opacity-0 shadow-lg transition group-hover:opacity-100">
            Tư vấn chọn size
          </span>
        )}
      </button>
    </div>
  );
}
