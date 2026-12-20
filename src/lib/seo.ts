export function setPageSeo({
  title,
  description,
  image,
  canonical,
  structuredData,
}: {
  title: string;
  description?: string;
  image?: string;
  canonical?: string;
  structuredData?: object;
}) {
  if (typeof document === 'undefined') return;
  document.title = title;
  if (canonical) {
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = canonical;
  }
  let script = document.querySelector<HTMLScriptElement>('#product-schema');
  if (structuredData) {
    if (!script) {
      script = document.createElement('script');
      script.id = 'product-schema';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(structuredData);
  } else {
    script?.remove();
  }

  const setMeta = (attr: 'name' | 'property', key: string, value?: string) => {
    let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
    if (!value) { el?.remove(); return; }
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', value);
  };

  if (description) {
    setMeta('name', 'description', description);
    setMeta('property', 'og:description', description);
  }
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:image', image);
  setMeta('property', 'og:type', structuredData ? 'product' : undefined);
}
