export function setPageSeo({
  title,
  description,
  image,
}: {
  title: string;
  description?: string;
  image?: string;
}) {
  if (typeof document === 'undefined') return;
  document.title = title;

  const setMeta = (attr: 'name' | 'property', key: string, value?: string) => {
    if (!value) return;
    let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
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
  if (image) {
    setMeta('property', 'og:image', image);
  }
}
