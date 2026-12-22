import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, LocateFixed, MapPin, Search, Truck } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import { googleMapsLink, HCM_PROVINCE_CODE, hcmWardCodeAt, type DeliveryAddress, type DeliveryProvince } from '../../lib/deliveryAreas';
import { AreaFields } from './AreaFields';

const DeliveryMap = React.lazy(() => import('./DeliveryMap'));

const CITY_VIEW = { lat: 10.79, lng: 106.69, zoom: 10.6 };

/** The map is optional: if its code or tiles cannot load, the address form keeps working. */
class MapBoundary extends React.Component<{ onError: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

interface Props {
  provinces: DeliveryProvince[];
  value: DeliveryAddress;
  onChange: (value: DeliveryAddress) => void;
  errors: { street?: string; ward?: string };
  freeInnerCity: boolean;
  freeFrom?: number;
}

type Message = { text: string; warning?: boolean };

export function DeliveryAddressPicker({ provinces, value, onChange, errors, freeInnerCity, freeFrom }: Props) {
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState<'search' | 'locate' | null>(null);
  const [suggestion, setSuggestion] = useState('');
  const [mapFailed, setMapFailed] = useState(false);
  const [view, setView] = useState(CITY_VIEW);
  // Answers that arrive after the shopper has moved on are dropped
  const turn = useRef(0);
  const searched = useRef('');
  const current = useRef(value);
  current.current = value;

  const ward = useMemo(
    () => provinces.find((province) => province.code === value.provinceCode)?.wards
      .find((entry) => entry.code === value.wardCode),
    [provinces, value.provinceCode, value.wardCode]);
  const { pin } = value;

  const update = (patch: Partial<DeliveryAddress>) => {
    current.current = { ...current.current, ...patch };
    onChange(current.current);
  };

  // Follow the chosen ward until there is a pin to look at
  useEffect(() => {
    if (pin) return;
    setSuggestion('');
    setView(ward ? { lat: ward.lat, lng: ward.lng, zoom: 14 } : CITY_VIEW);
  }, [ward, pin]);

  const search = async (wardCode: string) => {
    const street = current.current.streetLine.trim();
    if (!wardCode || street.length < 3) return;
    searched.current = wardCode + street;
    const id = ++turn.current;
    setBusy('search');
    setMessage(null);
    const result = await api.searchDeliveryPlace(street, wardCode).catch(() => ({ place: null, unavailable: true }));
    if (id !== turn.current) return;
    setBusy(null);
    if (!result.place) {
      setMessage({
        text: (result.unavailable ? 'Tìm địa chỉ đang bận.' : 'Chưa tìm thấy địa chỉ này trên bản đồ.') + ' Bạn hãy kéo ghim đến đúng nhà.',
        warning: true,
      });
      return;
    }
    const { lat, lng, exact } = result.place;
    update({ pin: { lat, lng, confirmed: exact } });
    setSuggestion('');
    setView({ lat, lng, zoom: 17 });
    setMessage(exact
      ? { text: 'Đã ghim địa chỉ. Kéo ghim nếu chưa đúng nhà.' }
      : { text: 'Đã tìm thấy đường, chưa có số nhà. Bạn hãy kéo ghim đến đúng nhà.', warning: true });
  };

  // Once per finished address, and never over a spot the shopper has already confirmed
  const autoSearch = (wardCode: string) => {
    if (current.current.pin?.confirmed || searched.current === wardCode + current.current.streetLine.trim()) return;
    void search(wardCode);
  };

  const placePin = async (lat: number, lng: number, fromDevice = false) => {
    const id = ++turn.current;
    setBusy(null);
    setMessage(null);
    setSuggestion('');
    if (fromDevice) setView({ lat, lng, zoom: 17 });
    update({ pin: { lat, lng, confirmed: false } });
    const wardCode = await hcmWardCodeAt(lat, lng).catch(() => undefined);
    if (id !== turn.current) return;
    const { provinceCode, wardCode: previous } = current.current;

    if (wardCode && wardCode !== previous) {
      const found = provinces.find((province) => province.code === HCM_PROVINCE_CODE)?.wards
        .find((entry) => entry.code === wardCode);
      update({ provinceCode: HCM_PROVINCE_CODE, wardCode, pin: { lat, lng, confirmed: true } });
      if (found) setMessage({ text: (previous ? 'Ghim nằm ở ' : 'Đã chọn ') + found.name + (previous ? ', đã đổi phường/xã theo ghim.' : ' theo vị trí ghim.') });
    } else if (wardCode === null && (provinceCode === HCM_PROVINCE_CODE || !previous)) {
      setMessage({ text: 'Ghim nằm ngoài TP.HCM. Bạn hãy chọn đúng tỉnh/thành phố và phường/xã.', warning: true });
      return;
    } else {
      update({ pin: { lat, lng, confirmed: true } });
    }

    const { street } = await api.getStreetAt(lat, lng).catch(() => ({ street: '' }));
    if (id !== turn.current || !street) return;
    // "Use my location" asks for a whole new address; a dragged pin must not erase what was typed
    if (fromDevice || !current.current.streetLine.trim()) update({ streetLine: street });
    else if (current.current.streetLine.trim() !== street) setSuggestion(street);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setMessage({ text: 'Trình duyệt này không hỗ trợ định vị.', warning: true });
      return;
    }
    const id = ++turn.current;
    setBusy('locate');
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { if (id === turn.current) void placePin(coords.latitude, coords.longitude, true); },
      () => {
        if (id !== turn.current) return;
        setBusy(null);
        setMessage({ text: 'Chưa lấy được vị trí. Hãy cho phép định vị hoặc chọn phường/xã bên dưới.', warning: true });
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const changeArea = (provinceCode: string, wardCode: string) => {
    turn.current += 1;
    setBusy(null);
    setMessage(null);
    update({ provinceCode, wardCode, pin: null });
    if (wardCode) autoSearch(wardCode);
  };

  const marker = pin || (ward ? { lat: ward.lat, lng: ward.lng, confirmed: false } : null);
  const inner = Boolean(ward?.formerDistrict);
  const buttonClass = 'inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-3 text-sm font-semibold text-[#141722] hover:border-[#141722] disabled:opacity-60 cursor-pointer';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">Địa chỉ giao hàng</p>
        <button type="button" onClick={locate} disabled={busy === 'locate' || !provinces.length} className={buttonClass}>
          <LocateFixed className="h-4 w-4" />
          {busy === 'locate' ? 'Đang định vị…' : 'Dùng vị trí hiện tại'}
        </button>
      </div>

      <AreaFields idPrefix="co" provinceCode={value.provinceCode} wardCode={value.wardCode}
        wardInvalid={Boolean(errors.ward)} onChange={changeArea} />
      {errors.ward && <p role="alert" className="text-sm text-red-700">{errors.ward}</p>}

      <div>
        <label htmlFor="co-addr" className="block text-sm font-bold">Số nhà, tên đường *</label>
        <div className="mt-1 flex gap-2">
          <input id="co-addr" autoComplete="address-line1" value={value.streetLine} maxLength={200}
            onChange={(event) => update({ streetLine: event.target.value })}
            onBlur={() => autoSearch(current.current.wardCode)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') { event.preventDefault(); void search(value.wardCode); }
            }}
            aria-invalid={Boolean(errors.street) || undefined}
            className={`h-12 min-w-0 flex-1 rounded-xl border px-3 text-base ${errors.street ? 'border-red-500' : 'border-[#D1D5DB]'}`} />
          <button type="button" onClick={() => void search(value.wardCode)}
            disabled={busy === 'search' || !value.wardCode || value.streetLine.trim().length < 3} className={buttonClass}>
            <Search className="h-4 w-4" />
            <span>{busy === 'search' ? 'Đang tìm…' : 'Tìm'}</span>
          </button>
        </div>
        {errors.street && <p role="alert" className="mt-1 text-sm text-red-700">{errors.street}</p>}
        {suggestion && (
          <p className="mt-1.5 text-sm text-[#596070]">
            Gần ghim: {suggestion}.{' '}
            <button type="button" className="font-semibold text-[#2F45C5] underline cursor-pointer"
              onClick={() => { update({ streetLine: suggestion }); setSuggestion(''); }}>
              Dùng địa chỉ này
            </button>
          </p>
        )}
      </div>

      {freeInnerCity && ward && (
        <p className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
          inner ? 'bg-[#ECFDF3] text-[#166534]' : 'bg-[#F4F5F7] text-[#596070]'}`}>
          <Truck className="h-4 w-4 shrink-0" />
          {inner ? `${ward.name} thuộc nội thành TP.HCM: miễn phí giao hàng` : 'Ngoài nội thành TP.HCM' + (freeFrom ? ': miễn phí giao cho đơn từ ' + formatVnd(freeFrom) : ': áp dụng phí giao tiêu chuẩn')}
        </p>
      )}

      {mapFailed ? (
        <p className="rounded-xl bg-[#F4F5F7] px-3 py-2.5 text-sm text-[#596070]">
          Bản đồ chưa tải được. Bạn vẫn đặt hàng bình thường với địa chỉ đã nhập.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#D1D5DB]">
          <div className="h-72 bg-[#EEF0F3] sm:h-80">
            <MapBoundary onError={() => setMapFailed(true)}>
              <Suspense fallback={<p role="status" className="flex h-full items-center justify-center text-sm text-[#596070]">Đang tải bản đồ…</p>}>
                <DeliveryMap center={view} marker={marker} wardCode={value.wardCode}
                  onPick={(lat, lng) => void placePin(lat, lng)} onUnavailable={() => setMapFailed(true)} />
              </Suspense>
            </MapBoundary>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#E5E7EB] px-3 py-2.5 text-sm">
            <p role="status" className={`flex items-start gap-1.5 ${message?.warning ? 'text-[#B45309]' : 'text-[#596070]'}`}>
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              {message?.text || (pin?.confirmed ? 'Đã ghim vị trí giao hàng.'
                : 'Bấm lên bản đồ hoặc kéo ghim đến đúng nhà.' + (freeInnerCity ? ' Vùng xanh được miễn phí giao.' : ''))}
            </p>
            {pin && (
              <a href={googleMapsLink(pin)} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#2F45C5] underline">
                Xem trên Google Maps <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
