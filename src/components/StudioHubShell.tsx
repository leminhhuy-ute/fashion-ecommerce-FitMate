import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles, Wand2, QrCode, Box } from 'lucide-react';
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
    key: 'wardrobe-3d',
    to: '/wardrobe-3d',
    labelVi: 'Tủ đồ 3D',
    labelEn: '3D Wardrobe',
    descVi: 'Kéo áo, quần, giày lên người mẫu 3D theo số đo',
    descEn: 'Dress a 3D mannequin built from your size',
    icon: Box,
    match: (p: string) => p.startsWith('/wardrobe-3d'),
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
];

export function isStudioRoute(pathname: string): boolean {
  return STUDIO_PRIMARY_TABS.some((t) => t.match(pathname));
}

/**
 * Unified FitMate Studio Workspace Bar
 * Groups the 4 Studio tools (AI stylist, virtual try-on, 3D outfit builder and QR poll)
 * into one calm, 1-click workspace while keeping every direct URL and shareable query intact.
 */
export function StudioHubShell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { lang } = useApp();
  const vi = lang === 'vi';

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
              {STUDIO_PRIMARY_TABS.map((tab) => {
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
            </nav>
          </div>

        </div>
      </div>

      {/* Active Studio Tool Content */}
      {children}
    </div>
  );
}
