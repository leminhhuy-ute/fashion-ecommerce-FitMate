import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function HomeHero({ vi }: { vi: boolean }) {
  return (
    <section className="bg-[#8E251D] text-[#FFF8EE]" aria-labelledby="home-hero-title">
      <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] items-center gap-4 px-4 py-5 sm:gap-10 sm:px-10 sm:py-8 lg:px-14">
        <div className="min-w-0 space-y-3 lg:space-y-5">
          <h1 id="home-hero-title" className="editorial-display text-[clamp(1.6rem,4vw,3.5rem)] font-extrabold leading-[1.08] tracking-tight">
            {vi ? 'Mặc đẹp mùa lễ hội' : 'Dress for the holidays'}
          </h1>
          <p className="max-w-sm text-[13px] leading-relaxed text-[#FFF8EE]/90 sm:text-base">
            {vi ? 'Khám phá áo khoác, sơ mi và các mẫu đang ưu đãi.' : 'Explore jackets, shirts, and current offers.'}
          </p>
          <Link to="/shop?promo=true" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#FFF8EE] px-3.5 text-[13px] font-bold text-[#141722] hover:bg-white sm:px-6 sm:text-sm">
            {vi ? 'Xem ưu đãi' : 'Shop offers'}
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          </Link>
        </div>
        <img src="/images/banners/artist-keonho.jpg" alt={vi ? 'Phối áo khoác da lộn mùa lễ hội' : 'Holiday suede jacket outfit'}
          fetchPriority="high" className="h-[clamp(10.5rem,29vw,24rem)] w-full rounded-xl object-cover object-top sm:rounded-2xl" />
      </div>
    </section>
  );
}
