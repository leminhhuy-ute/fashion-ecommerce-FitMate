import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Cuộn lên đầu trang"
      title="Lên đầu trang"
      className="fixed bottom-36 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-[#141722] shadow-lg backdrop-blur-xs transition hover:border-[#141722] hover:bg-[#141722] hover:text-white md:bottom-22 md:right-7 cursor-pointer"
    >
      <ArrowUp className="h-4.5 w-4.5" />
    </button>
  );
}
