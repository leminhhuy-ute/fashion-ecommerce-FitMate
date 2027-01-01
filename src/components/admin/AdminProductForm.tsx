import React, { useState } from 'react';
import { ImagePlus, Sparkles } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import type { Product } from '../../types';
import { AdminModelField, type ModelChange } from './AdminModelField';
import { Button, Field, Modal, errorText, inputClass, type Notify } from './adminUi';

const CATEGORIES = {
  top: { label: 'Áo', kinds: ['Áo sơ mi', 'Áo thun', 'Áo polo', 'Áo len'] },
  outerwear: { label: 'Áo khoác', kinds: ['Áo khoác', 'Áo blazer', 'Áo hoodie'] },
  bottom: { label: 'Quần, chân váy', kinds: ['Quần dài', 'Quần jeans', 'Quần short', 'Chân váy'] },
  footwear: { label: 'Giày', kinds: ['Sneaker', 'Giày Loafer', 'Dép'] },
  accessory: { label: 'Phụ kiện', kinds: ['Túi đeo chéo', 'Mũ', 'Thắt lưng'] },
} as const;
type Category = keyof typeof CATEGORIES;
const sizesFor = (category: Category) =>
  category === 'footwear' ? ['39', '40', '41', '42'] : category === 'accessory' ? ['Free'] : ['S', 'M', 'L', 'XL'];

const COLORS = [
  ['black', 'Đen'], ['white', 'Trắng ngà'], ['cream', 'Kem'], ['beige', 'Be'], ['khaki', 'Kaki cát'], ['grey', 'Xám tro'],
  ['charcoal', 'Xám than'], ['indigo', 'Xanh denim'], ['skyblue', 'Xanh sọc'], ['olive', 'Xanh olive'], ['camel', 'Nâu camel'],
  ['espresso', 'Nâu đất'], ['red', 'Đỏ đô'], ['pink', 'Hồng pastel'], ['orange', 'Cam đào'], ['purple', 'Tím pastel'],
];

const PHOTO_LIMIT = 590_000;

/** Phone photos weigh several megabytes: shrink them here so the page stays quick for shoppers. */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    for (const [side, quality] of [[1100, 0.84], [900, 0.8], [720, 0.74], [560, 0.7]]) {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length < PHOTO_LIMIT) return data;
    }
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error('too large');
}

function MoneyInput({ value, onChange, ...props }: { value: string; onChange: (digits: string) => void; id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  return (
    <div className="relative">
      <input {...props} inputMode="numeric" value={value ? Number(value).toLocaleString('vi-VN') : ''}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 9))} className={`${inputClass} price-num pr-8`} />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[15px] text-[#5C6274]" aria-hidden>đ</span>
    </div>
  );
}

export function AdminProductForm({ product, onClose, onSaved, notify }: {
  /** Leave out to add a new product. */
  product?: Product;
  onClose: () => void;
  onSaved: () => Promise<void>;
  notify: Notify;
}) {
  const [photo, setPhoto] = useState(product?.image || '');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [name, setName] = useState(product?.name || '');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<Category>('top');
  const [kind, setKind] = useState<string>(CATEGORIES.top.kinds[0]);
  const [gender, setGender] = useState('unisex');
  const [color, setColor] = useState('black');
  const [material, setMaterial] = useState('');
  const [price, setPrice] = useState(product ? String(product.price) : '');
  const [original, setOriginal] = useState(product && product.originalPrice > product.price ? String(product.originalPrice) : '');
  const [cost, setCost] = useState(product?.costPrice ? String(product.costPrice) : '');
  const [badge, setBadge] = useState(product?.badge || '');
  const [description, setDescription] = useState(product?.description || '');
  const [stock, setStock] = useState<Record<string, string>>({});
  const [model, setModel] = useState<ModelChange>(null);
  const [photoError, setPhotoError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      setPhoto(await shrinkPhoto(file));
      setPhotoError('');
    } catch {
      setPhotoError('Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG khác.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const findErrors = () => {
    const found: Record<string, string> = {};
    if (!photo) found.photo = 'Hãy chọn ảnh sản phẩm.';
    if (name.trim().length < 3) found.name = 'Tên cần ít nhất 3 ký tự.';
    if (Number(price) < 1000) found.price = 'Hãy nhập giá bán từ 1.000đ.';
    if (original && Number(original) <= Number(price)) found.original = 'Giá gốc phải cao hơn giá bán. Không giảm giá thì để trống.';
    if (cost && Number(cost) >= Number(price)) found.cost = 'Giá vốn đang cao hơn hoặc bằng giá bán.';
    return found;
  };
  // Shown after the first try, and each message goes away as soon as its field is right
  const errors: Record<string, string> = { ...(submitted ? findErrors() : {}), ...(photoError ? { photo: photoError } : {}) };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(findErrors()).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('#product-form [aria-invalid="true"]')?.focus());
      return;
    }
    const pickedModel = model && model !== 'remove' ? model : null;
    if (pickedModel?.opened === false) {
      notify('File model 3D không mở được. Hãy chọn file khác hoặc bỏ file này.', 'warning');
      return;
    }
    setBusy(true);
    const shared = {
      name: name.trim(), price: Number(price), originalPrice: Number(original) || Number(price),
      description: description.trim() || undefined,
      ...(cost ? { costPrice: Number(cost) } : {}),
    };
    try {
      let savedId = product?.id;
      if (product) {
        await api.updateProduct(product.id, { ...shared, description: description.trim(), badge: badge.trim() || null, ...(photo !== product.image ? { image: photo } : {}) });
      } else {
        const created = await api.createProduct({
          ...shared, image: photo, sku: sku.trim(), category, subCategory: kind, gender, color, material: material.trim() || undefined,
          stockBySize: Object.fromEntries(sizesFor(category).map((size) => [size, Number(stock[size]) || 0])),
        });
        savedId = created.product.id;
      }
      // The product is saved by now. A failed model must not keep the form open, or saving again adds the product twice.
      let modelError = '';
      try {
        if (pickedModel) await api.uploadProductModel(savedId!, pickedModel.file);
        else if (model === 'remove') await api.removeProductModel(savedId!);
      } catch (error) {
        modelError = errorText(error, 'Vui lòng thử lại.');
      }
      await onSaved();
      if (modelError) notify(`Đã lưu “${name.trim()}” nhưng chưa ${model === 'remove' ? 'gỡ' : 'tải'} được model 3D. ${modelError} Bấm Sửa ở sản phẩm này để làm lại.`, 'warning');
      else notify(product ? `Đã lưu “${name.trim()}”.` : `Đã thêm “${name.trim()}” vào cửa hàng.`);
      onClose();
    } catch (error) {
      notify(errorText(error, 'Chưa lưu được sản phẩm.'), 'warning');
      setBusy(false);
    }
  };

  const profit = Number(price) - Number(cost);
  return (
    <Modal title={product ? 'Sửa sản phẩm' : 'Thêm sản phẩm'} subtitle={product ? `Mã ${product.sku}` : undefined} wide locked onClose={onClose}
      footer={<><Button onClick={onClose}>Quay lại</Button><Button tone="primary" type="submit" form="product-form" busy={busy} disabled={photoBusy || Boolean(model && model !== 'remove' && model.opened === null)}>{product ? 'Lưu thay đổi' : 'Thêm vào cửa hàng'}</Button></>}>
      <form id="product-form" noValidate onSubmit={submit} className="grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div>
          <label className="block cursor-pointer has-focus-visible:rounded-xl has-focus-visible:ring-2 has-focus-visible:ring-[#2F45C5]">
            <span className="mb-1 block text-[14px] font-semibold">Ảnh sản phẩm</span>
            <span className={`flex aspect-[3/4] w-[150px] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-[#F7F8FC] sm:w-full ${errors.photo ? 'border-[#B42318]' : 'border-[#CDD2DD]'}`}>
              {photo ? <img src={photo} alt="Ảnh đang chọn" className="h-full w-full object-cover" />
                : <span className="flex flex-col items-center gap-2 px-3 text-center text-[14px] font-medium text-[#414757]"><ImagePlus className="h-7 w-7" aria-hidden /> Chọn ảnh hoặc chụp</span>}
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" aria-invalid={Boolean(errors.photo)} className="sr-only" onChange={(event) => pick(event.target.files?.[0])} />
            <span className="mt-1.5 block text-[14px] font-semibold text-[#2F45C5]">{photoBusy ? 'Đang xử lý ảnh...' : photo ? 'Đổi ảnh' : ''}</span>
          </label>
          {errors.photo && <p className="mt-1 text-[13px] font-semibold text-[#B42318]" role="alert">{errors.photo}</p>}
        </div>
        <div className="space-y-4">
          <Field label="Tên sản phẩm" error={errors.name}>{(props) => <input {...props} value={name} maxLength={120} onChange={(event) => setName(event.target.value)} className={inputClass} />}</Field>
          {!product && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Nhóm hàng">{(props) => (
                <select {...props} value={category} className={inputClass} onChange={(event) => { const next = event.target.value as Category; setCategory(next); setKind(CATEGORIES[next].kinds[0]); setStock({}); }}>
                  {Object.entries(CATEGORIES).map(([key, entry]) => <option key={key} value={key}>{entry.label}</option>)}
                </select>
              )}</Field>
              <Field label="Loại">{(props) => (
                <select {...props} value={kind} className={inputClass} onChange={(event) => setKind(event.target.value)}>{CATEGORIES[category].kinds.map((entry) => <option key={entry}>{entry}</option>)}</select>
              )}</Field>
              <Field label="Dành cho">{(props) => (
                <select {...props} value={gender} className={inputClass} onChange={(event) => setGender(event.target.value)}><option value="unisex">Nam và nữ</option><option value="nam">Nam</option><option value="nu">Nữ</option></select>
              )}</Field>
              <Field label="Màu">{(props) => (
                <select {...props} value={color} className={inputClass} onChange={(event) => setColor(event.target.value)}>{COLORS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
              )}</Field>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Giá bán" error={errors.price}>{(props) => <MoneyInput {...props} value={price} onChange={setPrice} />}</Field>
            <Field label="Giá gốc (nếu đang giảm)" error={errors.original} hint="Khách thấy giá này bị gạch ngang">{(props) => <MoneyInput {...props} value={original} onChange={setOriginal} />}</Field>
          </div>
          <Field label="Giá vốn" error={errors.cost} hint={cost && profit > 0 ? `Lời ${formatVnd(profit)} mỗi cái, chưa trừ phí. Khách không thấy số này.` : 'Tiền nhập một cái, dùng để tính lãi. Khách không thấy số này.'}>
            {(props) => <MoneyInput {...props} value={cost} onChange={setCost} />}
          </Field>
          {!product && (
            <fieldset>
              <legend className="mb-1 text-[14px] font-semibold">Số lượng đang có</legend>
              <div className="flex flex-wrap gap-3">
                {sizesFor(category).map((size) => (
                  <label key={size} className="w-[76px]">
                    <span className="block text-[14px]">{size === 'Free' ? 'Một cỡ' : `Size ${size}`}</span>
                    <input inputMode="numeric" value={stock[size] || ''} placeholder="0" onChange={(event) => setStock({ ...stock, [size]: event.target.value.replace(/\D/g, '').slice(0, 4) })} className={`${inputClass} price-num px-1 text-center`} />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {!product && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Chất liệu">{(props) => <input {...props} value={material} maxLength={80} placeholder="VD: Cotton" onChange={(event) => setMaterial(event.target.value)} className={inputClass} />}</Field>
              <Field label="Mã sản phẩm" hint="Để trống, máy tự tạo mã">{(props) => <input {...props} value={sku} maxLength={30} onChange={(event) => setSku(event.target.value.toUpperCase())} className={inputClass} />}</Field>
            </div>
          )}
          {product && <Field label="Nhãn trên ảnh" hint="VD: Bán chạy, Mới về. Để trống nếu không cần.">{(props) => <input {...props} value={badge} maxLength={24} onChange={(event) => setBadge(event.target.value)} className={inputClass} />}</Field>}
          <AdminModelField product={product} change={model} onChange={setModel} />
          <Field label="Mô tả">{(props) => <textarea {...props} rows={4} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} className={`${inputClass} h-auto py-2`} />}</Field>
          {product && (
            <div>
              <Button busy={writing} onClick={async () => {
                setWriting(true);
                try {
                  const copy = await api.generateProductCopy(product.id);
                  setDescription(copy.description);
                  notify('Đã viết bản nháp. Hãy đọc lại trước khi lưu.', 'info');
                } catch (error) {
                  notify(errorText(error, 'Chưa viết được mô tả.'), 'warning');
                } finally { setWriting(false); }
              }}>{!writing && <Sparkles className="h-4 w-4" />} Viết giúp mô tả</Button>
              <p className="mt-3 text-[14px] text-[#5C6274]">Muốn sửa số lượng? Vào mục Kho hàng.</p>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
