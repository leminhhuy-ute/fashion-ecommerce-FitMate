/**
 * 3D models built in Blender that ship with the site (files in public/models/products/<id>.glb).
 * The list is written by the model pipeline. Models for newer products are uploaded in the admin product form
 * and arrive with the product itself. A product with neither simply shows no 3D button.
 */
import type { Product } from '../../types';

export interface ProductModelInfo {
  /** Public URL of the compressed GLB model. */
  url: string;
  /** File size in bytes (shown before the download starts). */
  bytes: number;
}

export const PRODUCT_MODELS: Record<string, ProductModelInfo> = {
  'prod-01': { url: '/models/products/prod-01.glb', bytes: 393780 },
  'prod-02': { url: '/models/products/prod-02.glb', bytes: 484072 },
  'prod-03': { url: '/models/products/prod-03.glb', bytes: 522852 },
  'prod-04': { url: '/models/products/prod-04.glb', bytes: 181992 },
  'prod-05': { url: '/models/products/prod-05.glb', bytes: 387312 },
  'prod-06': { url: '/models/products/prod-06.glb', bytes: 519020 },
  'prod-07': { url: '/models/products/prod-07.glb', bytes: 449760 },
  'prod-08': { url: '/models/products/prod-08.glb', bytes: 420072 },
  'prod-09': { url: '/models/products/prod-09.glb', bytes: 435864 },
  'prod-10': { url: '/models/products/prod-10.glb', bytes: 410544 },
  'prod-11': { url: '/models/products/prod-11.glb', bytes: 557576 },
  'prod-12': { url: '/models/products/prod-12.glb', bytes: 379336 },
  'prod-13': { url: '/models/products/prod-13.glb', bytes: 652552 },
  'prod-14': { url: '/models/products/prod-14.glb', bytes: 489976 },
  'prod-15': { url: '/models/products/prod-15.glb', bytes: 440612 },
  'prod-16': { url: '/models/products/prod-16.glb', bytes: 416436 },
  'prod-17': { url: '/models/products/prod-17.glb', bytes: 470536 },
  'prod-18': { url: '/models/products/prod-18.glb', bytes: 437828 },
  'prod-19': { url: '/models/products/prod-19.glb', bytes: 415568 },
  'prod-20': { url: '/models/products/prod-20.glb', bytes: 685880 },
  'prod-21': { url: '/models/products/prod-21.glb', bytes: 594596 },
  'prod-22': { url: '/models/products/prod-22.glb', bytes: 495464 },
  'prod-23': { url: '/models/products/prod-23.glb', bytes: 426812 },
  'prod-24': { url: '/models/products/prod-24.glb', bytes: 428680 },
  'prod-25': { url: '/models/products/prod-25.glb', bytes: 398276 },
  'prod-26': { url: '/models/products/prod-26.glb', bytes: 837784 },
  'prod-27': { url: '/models/products/prod-27.glb', bytes: 402504 },
  'prod-28': { url: '/models/products/prod-28.glb', bytes: 245448 },
  'prod-29': { url: '/models/products/prod-29.glb', bytes: 499020 },
  'prod-30': { url: '/models/products/prod-30.glb', bytes: 428348 },
  'prod-31': { url: '/models/products/prod-31.glb', bytes: 417164 },
  'prod-32': { url: '/models/products/prod-32.glb', bytes: 435104 },
  'prod-33': { url: '/models/products/prod-33.glb', bytes: 406440 },
  'prod-34': { url: '/models/products/prod-34.glb', bytes: 391484 },
  'prod-35': { url: '/models/products/prod-35.glb', bytes: 553668 },
  'prod-36': { url: '/models/products/prod-36.glb', bytes: 466996 },
  'prod-37': { url: '/models/products/prod-37.glb', bytes: 597940 },
  'prod-38': { url: '/models/products/prod-38.glb', bytes: 340576 },
  'prod-39': { url: '/models/products/prod-39.glb', bytes: 460064 },
  'prod-40': { url: '/models/products/prod-40.glb', bytes: 561888 },
  'prod-41': { url: '/models/products/prod-41.glb', bytes: 359004 },
  'prod-42': { url: '/models/products/prod-42.glb', bytes: 464312 },
  'prod-43': { url: '/models/products/prod-43.glb', bytes: 483320 },
  'prod-44': { url: '/models/products/prod-44.glb', bytes: 328196 },
  'prod-45': { url: '/models/products/prod-45.glb', bytes: 479436 },
  'prod-46': { url: '/models/products/prod-46.glb', bytes: 541544 },
  'prod-47': { url: '/models/products/prod-47.glb', bytes: 447808 },
  'prod-48': { url: '/models/products/prod-48.glb', bytes: 398080 },
  'prod-49': { url: '/models/products/prod-49.glb', bytes: 526760 },
  'prod-50': { url: '/models/products/prod-50.glb', bytes: 404680 },
  'prod-51': { url: '/models/products/prod-51.glb', bytes: 576776 },
  'prod-52': { url: '/models/products/prod-52.glb', bytes: 448128 },
  'prod-53': { url: '/models/products/prod-53.glb', bytes: 561964 },
  'prod-54': { url: '/models/products/prod-54.glb', bytes: 486268 },
  'prod-55': { url: '/models/products/prod-55.glb', bytes: 471576 },
  'prod-56': { url: '/models/products/prod-56.glb', bytes: 479736 },
  'prod-57': { url: '/models/products/prod-57.glb', bytes: 481596 },
  'prod-58': { url: '/models/products/prod-58.glb', bytes: 530920 },
  'prod-59': { url: '/models/products/prod-59.glb', bytes: 729304 },
  'prod-60': { url: '/models/products/prod-60.glb', bytes: 665668 },
  'prod-61': { url: '/models/products/prod-61.glb', bytes: 196100 },
  'prod-62': { url: '/models/products/prod-62.glb', bytes: 509044 },
  'prod-63': { url: '/models/products/prod-63.glb', bytes: 499920 },
  'prod-64': { url: '/models/products/prod-64.glb', bytes: 518796 },
  'prod-65': { url: '/models/products/prod-65.glb', bytes: 557904 },
  'prod-66': { url: '/models/products/prod-66.glb', bytes: 537296 },
  'prod-67': { url: '/models/products/prod-67.glb', bytes: 431104 },
  'prod-68': { url: '/models/products/prod-68.glb', bytes: 194376 },
  'prod-69': { url: '/models/products/prod-69.glb', bytes: 325904 },
  'prod-70': { url: '/models/products/prod-70.glb', bytes: 333480 },
  'prod-71': { url: '/models/products/prod-71.glb', bytes: 191092 },
  'prod-72': { url: '/models/products/prod-72.glb', bytes: 210240 },
  'prod-73': { url: '/models/products/prod-73.glb', bytes: 241392 },
  'prod-74': { url: '/models/products/prod-74.glb', bytes: 312800 },
  'prod-75': { url: '/models/products/prod-75.glb', bytes: 308152 },
  'prod-76': { url: '/models/products/prod-76.glb', bytes: 203988 },
  'prod-77': { url: '/models/products/prod-77.glb', bytes: 252620 },
  'prod-78': { url: '/models/products/prod-78.glb', bytes: 186904 },
  'prod-79': { url: '/models/products/prod-79.glb', bytes: 159196 },
  'prod-80': { url: '/models/products/prod-80.glb', bytes: 213000 },
  'prod-81': { url: '/models/products/prod-81.glb', bytes: 476776 },
  'prod-82': { url: '/models/products/prod-82.glb', bytes: 260168 },
  'prod-83': { url: '/models/products/prod-83.glb', bytes: 409144 },
  'prod-84': { url: '/models/products/prod-84.glb', bytes: 305880 },
  'prod-85': { url: '/models/products/prod-85.glb', bytes: 318012 },
  'prod-86': { url: '/models/products/prod-86.glb', bytes: 489576 },
  'prod-87': { url: '/models/products/prod-87.glb', bytes: 596460 },
  'prod-88': { url: '/models/products/prod-88.glb', bytes: 345300 },
  'prod-89': { url: '/models/products/prod-89.glb', bytes: 357136 },
  'prod-90': { url: '/models/products/prod-90.glb', bytes: 349820 },
  'prod-91': { url: '/models/products/prod-91.glb', bytes: 331020 },
  'prod-92': { url: '/models/products/prod-92.glb', bytes: 394396 },
  'prod-93': { url: '/models/products/prod-93.glb', bytes: 259748 },
  'prod-94': { url: '/models/products/prod-94.glb', bytes: 456200 },
  'prod-95': { url: '/models/products/prod-95.glb', bytes: 273760 },
  'prod-96': { url: '/models/products/prod-96.glb', bytes: 183460 },
  'prod-97': { url: '/models/products/prod-97.glb', bytes: 184436 },
  'prod-98': { url: '/models/products/prod-98.glb', bytes: 279312 },
  'prod-99': { url: '/models/products/prod-99.glb', bytes: 160424 },
  'prod-100': { url: '/models/products/prod-100.glb', bytes: 174992 },
  'prod-101': { url: '/models/products/prod-101.glb', bytes: 274032 },
  'prod-102': { url: '/models/products/prod-102.glb', bytes: 151992 },
  'prod-103': { url: '/models/products/prod-103.glb', bytes: 401404 },
  'prod-104': { url: '/models/products/prod-104.glb', bytes: 404852 },
  'prod-105': { url: '/models/products/prod-105.glb', bytes: 355180 },
  'prod-106': { url: '/models/products/prod-106.glb', bytes: 385132 },
  'prod-107': { url: '/models/products/prod-107.glb', bytes: 376536 },
  'prod-108': { url: '/models/products/prod-108.glb', bytes: 420044 },
  'prod-109': { url: '/models/products/prod-109.glb', bytes: 369768 },
  'prod-110': { url: '/models/products/prod-110.glb', bytes: 364904 },
  'prod-111': { url: '/models/products/prod-111.glb', bytes: 391800 },
  'prod-112': { url: '/models/products/prod-112.glb', bytes: 375212 },
  'prod-113': { url: '/models/products/prod-113.glb', bytes: 522292 },
  'prod-114': { url: '/models/products/prod-114.glb', bytes: 510704 },
  'prod-115': { url: '/models/products/prod-115.glb', bytes: 448052 },
  'prod-116': { url: '/models/products/prod-116.glb', bytes: 512484 },
  'prod-117': { url: '/models/products/prod-117.glb', bytes: 341048 },
  'prod-118': { url: '/models/products/prod-118.glb', bytes: 160364 },
  'prod-119': { url: '/models/products/prod-119.glb', bytes: 327620 },
  'prod-120': { url: '/models/products/prod-120.glb', bytes: 120624 },
  'prod-121': { url: '/models/products/prod-121.glb', bytes: 135528 },
  'prod-122': { url: '/models/products/prod-122.glb', bytes: 98460 },
};

/** The uploaded model wins over the one that ships with the site. */
export function getProductModel(product: Pick<Product, 'id' | 'model3d'> | null | undefined): ProductModelInfo | null {
  if (!product) return null;
  return product.model3d ?? PRODUCT_MODELS[product.id] ?? null;
}

/** Caption under a model. Each product has one model, so products sold in several colours say which colour it shows. */
export function modelNote(product: Product, vi: boolean): string {
  const base = vi
    ? 'Model 3D dựng theo ảnh sản phẩm, màu thực tế có thể chênh nhẹ.'
    : 'The 3D model is built from product photos; real colours may vary slightly.';
  if ((product.colorOptions?.length ?? 0) < 2) return base;
  return vi ? `Đang hiện màu ${product.colorLabel}. ${base}` : `Shown in ${product.colorLabel}. ${base}`;
}
