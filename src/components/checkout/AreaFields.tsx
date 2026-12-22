import React, { useEffect, useMemo, useState } from 'react';
import { HCM_PROVINCE_CODE, loadProvinces, type DeliveryProvince } from '../../lib/deliveryAreas';
import { SearchSelect } from './SearchSelect';

export function useProvinces() {
  const [provinces, setProvinces] = useState<DeliveryProvince[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadProvinces().then(
      (list) => { if (active) setProvinces(list); },
      () => { if (active) setFailed(true); }
    );
    return () => { active = false; };
  }, []);
  return { provinces, failed };
}

interface Props {
  idPrefix: string;
  provinceCode: string;
  wardCode: string;
  wardInvalid?: boolean;
  onChange: (provinceCode: string, wardCode: string) => void;
}

/** Province and ward, following the two-level administration in force since 07/2025. */
export function AreaFields({ idPrefix, provinceCode, wardCode, wardInvalid, onChange }: Props) {
  const { provinces } = useProvinces();
  const provinceOptions = useMemo(
    () => provinces.map((province) => ({ value: province.code, label: province.name })), [provinces]);
  const wardOptions = useMemo(
    () => (provinces.find((province) => province.code === provinceCode)?.wards || []).map((ward) => ({
      value: ward.code,
      label: ward.name,
      hint: ward.formerDistrict,
      badge: ward.formerDistrict ? 'Miễn phí giao' : undefined,
    })), [provinces, provinceCode]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <SearchSelect id={`${idPrefix}-province`} label="Tỉnh/Thành phố *" value={provinceCode} options={provinceOptions}
        placeholder={provinces.length ? 'Chọn tỉnh/thành phố' : 'Đang tải…'} disabled={!provinces.length}
        onChange={(code) => onChange(code, '')} />
      <SearchSelect id={`${idPrefix}-ward`} label="Phường/Xã *" value={wardCode} options={wardOptions}
        placeholder={!provinces.length ? 'Đang tải…' : provinceCode === HCM_PROVINCE_CODE ? 'Gõ tên phường hoặc quận cũ' : 'Gõ tên phường, xã'} disabled={!wardOptions.length}
        invalid={wardInvalid} onChange={(code) => onChange(provinceCode, code)} />
    </div>
  );
}
