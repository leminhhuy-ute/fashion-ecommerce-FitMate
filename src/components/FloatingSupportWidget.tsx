import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Phone, X, MessageSquareText, Headset } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function FloatingSupportWidget() {
  const { pathname } = useLocation();
  const { assistantOpen, setAssistantOpen, notify } = useApp();
  const [expanded, setExpanded] = useState(false);

  if (assistantOpen) return null;

  const isProductDetail = pathname.startsWith('/product/');

  return (
    <div
      className={`fixed right-4 z-30 flex flex-col items-end gap-2.5 md:bottom-6 md:right-6 ${
        isProductDetail ? 'bottom-36' : 'bottom-20'
      }`}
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

          {/* 2. Zalo OA */}
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              notify('Chuyên viên CSKH FitMate sẵn sàng hỗ trợ bạn ngay trong khung chat trực tuyến.', 'info');
              setAssistantOpen(true);
            }}
            className="flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-white pl-4 pr-2.5 py-2 text-[13px] font-semibold text-[#141722] shadow-lg hover:border-[#0068FF] transition cursor-pointer"
          >
            <span>Nhắn tin qua Zalo Official</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0068FF] text-[11.5px] font-extrabold text-white">
              Zalo
            </span>
          </button>

          {/* 3. Hotline */}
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

      {/* Main Compact Launcher Button (Never covers bottom-right cards/buttons) */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        title="Tư vấn chọn size & Hỗ trợ khách hàng"
        aria-label={expanded ? 'Đóng menu hỗ trợ' : 'Mở hỗ trợ khách hàng FitMate'}
        className="group relative flex h-12 w-12 items-center justify-center rounded-full bg-[#141722] text-white shadow-xl ring-4 ring-black/10 transition hover:scale-105 cursor-pointer"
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
