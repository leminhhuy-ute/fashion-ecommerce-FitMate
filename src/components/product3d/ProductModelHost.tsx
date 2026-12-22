import React, { Suspense, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { getProductModel } from '../../lib/product3d/modelIndex';

// The viewer (three.js) loads only when a shopper opens a model.
const ProductModelViewer = React.lazy(() => import('./ProductModelViewer'));

/** Mounted once in App: shows the 3D dialog for whichever product called openView3D. */
export function ProductModelHost() {
  const { view3DProduct, closeView3D, lang } = useApp();
  const { pathname } = useLocation();
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (lastPath.current !== pathname) closeView3D();
    lastPath.current = pathname;
  }, [pathname, closeView3D]);

  const model = getProductModel(view3DProduct?.id);
  if (!view3DProduct || !model) return null;
  return (
    <Suspense fallback={null}>
      <ProductModelViewer
        product={view3DProduct}
        model={model}
        vi={lang === 'vi'}
        showLibraryLink={pathname !== '/3d-view'}
        onClose={closeView3D}
      />
    </Suspense>
  );
}
