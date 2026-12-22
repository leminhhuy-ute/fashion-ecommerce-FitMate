import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import type { Product } from '../../types';
import type { ProductModelInfo } from '../../lib/product3d/modelIndex';
import { modelNote } from '../../lib/product3d/modelIndex';
import ProductModelStage from './ProductModelStage';

interface Props {
  product: Product;
  model: ProductModelInfo;
  vi?: boolean;
  /** Hidden on the 3D page itself, where the link would lead back to the same place. */
  showLibraryLink?: boolean;
  onClose: () => void;
}

/** Full-screen 3D view of one product, opened from product cards, quick view, the product page and the 3D page. */
export default function ProductModelViewer({ product, model, vi = true, showLibraryLink = true, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#0B0D14]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={vi ? `Xem 3D: ${product.name}` : `3D view: ${product.name}`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92vh] w-full max-w-[980px] flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:h-[86vh] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E6E8EF] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#2F45C5]">
              {vi ? 'Xem 3D xoay 360°' : '360° 3D view'}
            </p>
            <h2 className="truncate text-[15px] font-bold text-[#141722]">{product.name}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={vi ? 'Đóng' : 'Close'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[#F4F4F2] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1">
          <ProductModelStage model={model} vi={vi} />
        </div>

        <div className="flex flex-col gap-1.5 border-t border-[#E6E8EF] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <p className="text-[11.5px] text-[#6B7080]">{modelNote(product, vi)}</p>
          {showLibraryLink && (
            <Link
              to={`/3d-view?item=${product.id}`}
              onClick={onClose}
              className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-bold text-[#2F45C5] hover:underline"
            >
              {vi ? 'Xem 3D các món khác' : 'More products in 3D'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
