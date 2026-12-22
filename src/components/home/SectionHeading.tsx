import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { DISPLAY, GUTTER } from './homeArt';

/** Heading row shared by every homepage section: title, optional tabs, and a link standing on the fifth column. */
export function SectionHeading({ title, to, linkLabel, children }: { title: string; to: string; linkLabel: string; children?: ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-end gap-y-4 pb-7 pt-16 text-[#141722] lg:grid-cols-5 lg:pb-9 lg:pt-24">
      <h2 className={`col-span-2 text-[44px] leading-[1.05] sm:text-[64px] lg:text-[4.6vw] ${GUTTER} ${children ? '' : 'lg:col-span-4'}`} style={DISPLAY}>
        {title}
      </h2>
      {children && <div className={`no-scrollbar flex items-center gap-1 overflow-x-auto max-lg:pr-0 lg:col-span-2 lg:gap-2 ${GUTTER}`}>{children}</div>}
      <div className={GUTTER}>
        <Link to={to} className="inline-flex min-h-[48px] items-center gap-1.5 text-[16px] font-bold hover:underline lg:text-[clamp(16px,0.9vw,22px)]">
          {linkLabel} <ArrowRight className="h-[1.1em] w-[1.1em]" />
        </Link>
      </div>
    </div>
  );
}

export function SectionTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[48px] shrink-0 cursor-pointer rounded-full px-4 text-[16px] font-bold transition-colors lg:px-6 lg:text-[clamp(16px,0.9vw,22px)] ${
        active ? 'bg-[#141722] text-white' : 'text-[#141722] hover:bg-[#EEF0F5]'
      }`}
    >
      {children}
    </button>
  );
}
