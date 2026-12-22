import { useEffect, useState } from 'react';

/** True while the page footer is on screen, so floating bars can step aside and not cover it. */
export function useFooterInView() {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: '0px 0px -90px 0px' });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  return inView;
}
