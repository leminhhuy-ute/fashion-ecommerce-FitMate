import React, { useEffect, useState } from 'react';
import { parseAddressText } from '../../lib/deliveryAreas';
import type { Order } from '../../types';
import { AreaFields, useProvinces } from './AreaFields';

/** New delivery address for an order that is not packed yet, picked by ward like at checkout. */
export function OrderAddressForm({ order, busy, onSave, onClose }: {
  order: Order;
  busy: boolean;
  onSave: (delivery: { wardCode: string; streetLine: string }) => void;
  onClose: () => void;
}) {
  const { provinces, failed } = useProvinces();
  const [provinceCode, setProvinceCode] = useState('');
  const [wardCode, setWardCode] = useState('');
  const [streetLine, setStreetLine] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!provinces.length) return;
    const current = parseAddressText(order.customer.address, provinces);
    setProvinceCode(current.provinceCode);
    setWardCode(current.wardCode);
    setStreetLine(current.streetLine);
  }, [order.id, order.customer.address, provinces]);
  const streetId = `street-${order.id}`;
  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      if (streetLine.trim().length < 3) return setError('Vui lòng nhập số nhà và tên đường.');
      if (!wardCode) return setError('Vui lòng chọn phường/xã.');
      setError('');
      onSave({ wardCode, streetLine: streetLine.trim() });
    }}>
      <div>
        <label htmlFor={streetId} className="text-sm font-bold text-[#141722]">Số nhà, tên đường *</label>
        <input id={streetId} value={streetLine} onChange={(event) => setStreetLine(event.target.value)} maxLength={200} autoComplete="street-address"
          className="mt-1 h-12 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[16px]" />
      </div>
      <AreaFields idPrefix={`move-${order.id}`} provinceCode={provinceCode} wardCode={wardCode} wardInvalid={Boolean(error) && !wardCode}
        onChange={(province, ward) => { setProvinceCode(province); setWardCode(ward); }} />
      {failed && <p role="alert" className="text-sm text-red-700">Không tải được danh sách phường/xã. Vui lòng tải lại trang.</p>}
      {error && <p role="alert" className="text-[13.5px] font-medium text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary h-11 px-5 text-[13.5px] cursor-pointer">{busy ? 'Đang lưu...' : 'Lưu địa chỉ'}</button>
        <button type="button" onClick={onClose} className="h-11 rounded-xl border border-[#D1D5DB] bg-white px-4 text-[13.5px] font-semibold text-[#596070] cursor-pointer">Đóng</button>
      </div>
    </form>
  );
}
