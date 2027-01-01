import React, { Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Box } from 'lucide-react';
import { PRODUCT_MODELS, getProductModel } from '../../lib/product3d/modelIndex';
import type { Product } from '../../types';
import { Button } from './adminUi';

// three.js loads only when a model is shown
const ProductModelStage = React.lazy(() => import('../product3d/ProductModelStage'));

/** Same limit as the server (server/services/modelFile.mjs). */
const MODEL_LIMIT = 4 * 1024 * 1024;
const SLOW_SIZE = 1.5 * 1024 * 1024;
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;

/** What saving the form should do with the 3D model. Left out when nothing changes. */
export type ModelChange = { file: File; opened: boolean | null } | 'remove' | null;

/** Picks a .glb file and opens it right away, so a broken file is caught before shoppers see it. */
export function AdminModelField({ product, change, onChange }: {
  product?: Product;
  change: ModelChange;
  onChange: (change: ModelChange) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [pickError, setPickError] = useState('');
  const [showSaved, setShowSaved] = useState(false);

  const picked = change && change !== 'remove' ? change : null;
  const file = picked?.file;
  const [fileUrl, setFileUrl] = useState('');
  useEffect(() => {
    if (!file) { setFileUrl(''); return; }
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shipped = product ? PRODUCT_MODELS[product.id] : undefined;
  const saved = change === 'remove' ? shipped : getProductModel(product);
  const shown = useMemo(() => {
    if (file) return fileUrl ? { url: fileUrl, bytes: file.size } : null;
    return showSaved && saved ? saved : null;
  }, [file, fileUrl, showSaved, saved]);

  const pick = (next?: File) => {
    if (!next) return;
    if (!/\.glb$/i.test(next.name)) {
      setPickError('Hãy chọn file đuôi .glb. Trong Blender: File > Export > glTF 2.0, định dạng glTF Binary.');
      return;
    }
    if (next.size > MODEL_LIMIT) {
      setPickError(`File này nặng ${megabytes(next.size)}, tối đa là 4 MB. Hãy giảm cỡ ảnh bề mặt còn 1024px rồi xuất lại, nhớ bật Compression.`);
      return;
    }
    setPickError('');
    onChange({ file: next, opened: null });
  };

  const error = pickError || (picked?.opened === false ? 'Không mở được file này. Hãy xuất lại từ Blender hoặc chọn file khác.' : '');
  const status = picked ? `${picked.file.name} · ${megabytes(picked.file.size)}${picked.opened ? ' · mở tốt' : ''}`
    : saved ? `Đang có model ${saved === shipped ? 'đi kèm web' : 'đã tải lên'} · ${megabytes(saved.bytes)}`
    : 'Chưa có model. Khách sẽ không thấy nút Xem 3D.';

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <p id={`${id}-label`} className="mb-1 text-[14px] font-semibold text-[#141722]">Model 3D (không bắt buộc)</p>
      <div className="rounded-lg border border-[#CDD2DD] p-3">
        <p role="status" className="flex items-start gap-2 text-[14px] text-[#414757]">
          <Box className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span className="min-w-0 break-words">{status}</span>
        </p>
        {shown && (
          <div className="mt-3 h-[340px] overflow-hidden rounded-lg border border-[#E1E4EC]">
            <Suspense fallback={<p className="p-4 text-[14px] text-[#5C6274]">Đang mở model...</p>}>
              <ProductModelStage key={shown.url} model={shown}
                onResult={file ? (opened) => onChange({ file, opened }) : undefined} />
            </Suspense>
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => input.current?.click()} aria-describedby={`${id}-note`}>{picked || saved ? 'Đổi file .glb' : 'Chọn file .glb'}</Button>
          {!picked && saved && <Button tone="quiet" aria-expanded={showSaved} onClick={() => setShowSaved(!showSaved)}>{showSaved ? 'Ẩn model' : 'Xem model'}</Button>}
          {picked && <Button tone="quiet" onClick={() => onChange(null)}>Bỏ file này</Button>}
          {!picked && change !== 'remove' && product?.model3d && <Button tone="quiet" onClick={() => onChange('remove')}>Gỡ model đã tải</Button>}
          {change === 'remove' && <Button tone="quiet" onClick={() => onChange(null)}>Không gỡ nữa</Button>}
        </div>
        <input ref={input} type="file" accept=".glb,model/gltf-binary" tabIndex={-1} aria-hidden className="hidden"
          onChange={(event) => { pick(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      <p id={`${id}-note`} role={error ? 'alert' : undefined} className={`mt-1 text-[13px] ${error ? 'font-semibold text-[#B42318]' : 'text-[#5C6274]'}`}>
        {error || (change === 'remove' ? (shipped ? 'Bấm Lưu thay đổi để gỡ. Sản phẩm sẽ dùng lại model đi kèm web.' : 'Bấm Lưu thay đổi để gỡ. Nút Xem 3D sẽ ẩn đi.')
          : picked && picked.file.size > SLOW_SIZE ? 'File hơi nặng, khách dùng 4G sẽ phải chờ. Nên dưới 1 MB.'
          : 'File .glb xuất từ Blender, tối đa 4 MB, nên dưới 1 MB.')}
      </p>
    </div>
  );
}
