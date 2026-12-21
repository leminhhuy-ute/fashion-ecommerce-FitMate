import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Sparkles,
  Wand2,
  Shirt,
  Luggage,
  QrCode,
  ScanSearch,
  Layers,
  Scale,
  Box,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const STUDIO_PRIMARY_TABS = [
  {
    key: 'stylist',
    to: '/stylist',
    labelVi: 'Phối đồ AI',
    labelEn: 'AI Stylist',
    descVi: 'Gợi ý bộ đồ theo dịp, ngân sách & tủ đồ',
    descEn: 'Smart outfits by occasion & budget',
    icon: Sparkles,
    match: (p: string) => p === '/studio' || p.startsWith('/stylist'),
  },
  {
    key: 'fitting',
    to: '/fitting-room?mode=ai-photo',
    labelVi: 'Thử đồ Ảo',
    labelEn: 'Virtual Try-On',
    descVi: 'Ướm áo quần lên ảnh cá nhân & Camera',
    descEn: 'Try outfits on your photo or live camera',
    icon: Wand2,
    match: (p: string) => p.startsWith('/fitting-room'),
  },
  {
    key: 'closet',
    to: '/closet',
    labelVi: 'Tủ đồ & Capsule',
    labelEn: 'Wardrobe & Capsule',
    descVi: 'Lưu đồ sẵn có, lịch 7 ngày & so sánh phối',
    descEn: 'Digital closet, 7-day plan & capsule sets',
    icon: Shirt,
    match: (p: string) =>
      p.startsWith('/closet') || p.startsWith('/capsule') || p.startsWith('/outfit-value'),
  },
  {
    key: 'wardrobe-3d',
    to: '/wardrobe-3d',
    labelVi: 'Phối đồ 3D',
    labelEn: '3D Outfit',
    descVi: 'Kéo áo, quần, giày lên người mẫu 3D theo số đo',
    descEn: 'Dress a 3D mannequin built from your size',
    icon: Box,
    match: (p: string) => p.startsWith('/wardrobe-3d'),
  },
  {
    key: 'trip',
    to: '/trip-packer',
    labelVi: 'Xếp Vali',
    labelEn: 'Trip Packer',
    descVi: 'Xếp hành lý du lịch theo thời tiết & số ngày',
    descEn: 'Weather-aware packing checklist',
    icon: Luggage,
    match: (p: string) => p.startsWith('/trip-packer'),
  },
  {
    key: 'poll',
    to: '/poll',
    labelVi: 'Bình chọn QR',
    labelEn: 'Live QR Poll',
    descVi: 'Đặt Bộ A vs Bộ B, quét QR nhờ bạn chọn',
    descEn: 'Compare 2 looks via scannable QR votes',
    icon: QrCode,
    match: (p: string) => p.startsWith('/poll'),
  },
  {
    key: 'look-finder',
    to: '/look-finder',
    labelVi: 'Tìm qua Ảnh',
    labelEn: 'Shop by Photo',
    descVi: 'Tải ảnh mẫu thích để tìm món tương đồng',
    descEn: 'Upload an outfit photo to match products',
    icon: ScanSearch,
    match: (p: string) => p.startsWith('/look-finder'),
  },
];

const WARDROBE_SUB_TABS = [
  { to: '/closet', labelVi: 'Tủ đồ & Lịch 7 ngày', labelEn: 'My Closet & 7-Day Plan', icon: Shirt },
  { to: '/capsule', labelVi: 'Tủ đồ tinh gọn (Capsule)', labelEn: 'Capsule Wardrobe', icon: Layers },
  { to: '/outfit-value', labelVi: 'So sánh độ dễ phối', labelEn: 'Compare Versatility', icon: Scale },
];

export function isStudioRoute(pathname: string): boolean {
  return STUDIO_PRIMARY_TABS.some((t) => t.match(pathname));
}

/**
 * Unified FitMate Studio Workspace Bar
 * Groups all 8 smart styling, virtual fitting, wardrobe, trip-packing, QR polling, and visual search tools
 * into one calm, 1-click workspace while keeping every direct URL and shareable query intact.
 */
export function StudioHubShell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { lang } = useApp();
  const vi = lang === 'vi';

  const isWardrobeSection =
    pathname.startsWith('/closet') ||
    pathname.startsWith('/capsule') ||
    pathname.startsWith('/outfit-value');

  return (
    <div className="min-h-[70vh] bg-white">
      {/* Unified Studio Switcher Strip */}
      <div className="border-b border-[#E6E8EF] bg-[#FAFAFB]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 py-2.5">
            <div className="hidden xl:flex items-center gap-2 shrink-0 pr-3 border-r border-[#E2E4EC]">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#141722] text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="font-heading text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#141722]">
                FITMATE STUDIO
              </span>
            </div>

            <nav
              aria-label={vi ? 'Công cụ FitMate Studio' : 'FitMate Studio Tools'}
              className="flex flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
            >
              {/* 3 main jobs first (outfit, try-on, wardrobe); the extra tools follow as quieter links */}
              {STUDIO_PRIMARY_TABS.slice(0, 3).map((tab) => {
                const active = tab.match(pathname);
                const Icon = tab.icon;
                return (
                  <Link
                    key={tab.key}
                    to={tab.to}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-bold transition ${
                      active
                        ? 'bg-[#141722] text-white shadow-xs'
                        : 'bg-white border border-[#E6E8EF] text-[#4B5563] hover:border-[#141722] hover:text-[#141722]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{vi ? tab.labelVi : tab.labelEn}</span>
                  </Link>
                );
              })}
              <span className="mx-1.5 h-5 w-px shrink-0 bg-[#E2E4EC]" aria-hidden="true" />
              <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#8A90A6]">
                {vi ? 'Tiện ích' : 'More'}
              </span>
              {STUDIO_PRIMARY_TABS.slice(3).map((tab) => {
                const active = tab.match(pathname);
                const Icon = tab.icon;
                return (
                  <Link
                    key={tab.key}
                    to={tab.to}
                    title={vi ? tab.descVi : tab.descEn}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold transition ${
                      active ? 'bg-[#EEF3FF] text-[#2F45C5]' : 'text-[#596070] hover:bg-white hover:text-[#141722]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{vi ? tab.labelVi : tab.labelEn}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Inline Wardrobe Sub-Tools (Closet / Capsule / Outfit Value unified cleanly) */}
          {isWardrobeSection && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-[#ECEEF4] py-2 text-[12.5px]">
              <span className="shrink-0 font-bold uppercase tracking-wider text-[11px] text-[#6B7280] mr-1">
                {vi ? 'Tiện ích Tủ đồ:' : 'Wardrobe tools:'}
              </span>
              {WARDROBE_SUB_TABS.map((sub) => {
                const active = pathname === sub.to;
                const SubIcon = sub.icon;
                return (
                  <Link
                    key={sub.to}
                    to={sub.to}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                      active
                        ? 'bg-[#EEF3FF] text-[#2F45C5]'
                        : 'text-[#596070] hover:bg-white hover:text-[#141722]'
                    }`}
                  >
                    <SubIcon className="h-3.5 w-3.5" />
                    <span>{vi ? sub.labelVi : sub.labelEn}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Active Studio Tool Content */}
      {children}
    </div>
  );
}
