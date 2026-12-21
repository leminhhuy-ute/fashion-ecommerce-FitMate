import React from 'react';
import type { BodyGender } from '../../lib/fit3d/body';
import type { FitPreference } from '../../lib/fit3d/fit';

export interface BodyState {
  gender: BodyGender;
  heightCm: number;
  weightKg: number;
  fitPreference: FitPreference;
}

interface Props {
  value: BodyState;
  onChange: (next: BodyState) => void;
  vi?: boolean;
  compact?: boolean;
}

function Slider({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[12.5px] font-semibold text-[#141722]">
        {label}
        <span className="flex items-center gap-1">
          <input
            type="number"
            min={min}
            max={max}
            value={value}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
            }}
            className="w-16 rounded-md border border-[#E2E4EC] px-2 py-0.5 text-right text-[12.5px] font-bold tabular-nums"
          />
          <span className="text-[11.5px] font-medium text-[#5C6274]">{unit}</span>
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 w-full accent-[#2F45C5]"
      />
    </label>
  );
}

export function BodyControls({ value, onChange, vi = true, compact = false }: Props) {
  const set = (patch: Partial<BodyState>) => onChange({ ...value, ...patch });
  const seg = (active: boolean) =>
    `flex-1 rounded-lg px-2.5 py-1.5 text-[12.5px] font-bold transition cursor-pointer ${
      active ? 'bg-[#141722] text-white shadow-xs' : 'text-[#5C6274] hover:text-[#141722]'
    }`;
  const bmi = value.weightKg / (value.heightCm / 100) ** 2;
  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex gap-1 rounded-xl bg-[#F4F4F2] p-1">
        <button type="button" className={seg(value.gender === 'nam')} onClick={() => set({ gender: 'nam' })}>
          {vi ? 'Dáng nam' : 'Male'}
        </button>
        <button type="button" className={seg(value.gender === 'nu')} onClick={() => set({ gender: 'nu' })}>
          {vi ? 'Dáng nữ' : 'Female'}
        </button>
      </div>
      <div className={compact ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
        <Slider label={vi ? 'Chiều cao' : 'Height'} unit="cm" value={value.heightCm} min={140} max={200} onChange={(v) => set({ heightCm: v })} />
        <Slider label={vi ? 'Cân nặng' : 'Weight'} unit="kg" value={value.weightKg} min={35} max={120} onChange={(v) => set({ weightKg: v })} />
      </div>
      <div>
        <p className="mb-1.5 text-[12.5px] font-semibold text-[#141722]">{vi ? 'Bạn thích mặc' : 'Preferred fit'}</p>
        <div className="flex gap-1 rounded-xl bg-[#F4F4F2] p-1">
          {(
            [
              ['slim', vi ? 'Ôm gọn' : 'Slim'],
              ['regular', vi ? 'Vừa vặn' : 'Regular'],
              ['relaxed', vi ? 'Rộng rãi' : 'Relaxed'],
            ] as Array<[FitPreference, string]>
          ).map(([k, label]) => (
            <button key={k} type="button" className={seg(value.fitPreference === k)} onClick={() => set({ fitPreference: k })}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {!compact && (
        <p className="text-[11.5px] leading-relaxed text-[#5C6274]">
          {vi
            ? `BMI ${bmi.toFixed(1)}. Số đo ngực, eo, mông của ma-nơ-canh được ước tính từ chiều cao và cân nặng, nên chỉ mang tính tham khảo.`
            : `BMI ${bmi.toFixed(1)}. Chest, waist and hip are estimated from height and weight.`}
        </p>
      )}
    </div>
  );
}
