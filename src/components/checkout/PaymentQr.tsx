import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Draws the QR in the browser, so payment details never go to an outside image service. */
export function PaymentQr({ text, label, className = 'h-52 w-52 rounded-xl border border-[#DCE5FF] bg-white' }: {
  text: string; label: string; className?: string;
}) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 2, width: 560 }).then(
      (url) => { if (active) setSrc(url); },
      () => { if (active) setSrc(''); }
    );
    return () => { active = false; };
  }, [text]);
  return src
    ? <img src={src} alt={label} className={className} />
    : <div className={className} aria-hidden="true" />;
}

const BRANDS = {
  VIETCOMBANK: {
    logo: '/images/payments/vietcombank.png', logoClass: 'h-11',
    frame: 'bg-gradient-to-br from-[#F8F0CB] via-[#F3F8DA] to-[#DDFBC2]', ticket: 'bg-[#FDFEF6]',
  },
  MOMO: { logo: '/images/payments/momo.svg', logoClass: 'h-12', frame: 'bg-[#FDE8F3]', ticket: 'bg-white border-2 border-[#F3AED6]' },
};

/** A receiving code laid out like the one the bank or wallet app shows. */
export function PaymentQrCard({ brand, text, label, bankName, accountName, accountNo }: {
  brand: keyof typeof BRANDS; text: string; label: string; bankName: string; accountName: string; accountNo: string;
}) {
  const { logo, logoClass, frame, ticket } = BRANDS[brand];
  const known = brand === 'MOMO' || bankName === 'Vietcombank';
  return (
    <div className={`w-full max-w-[264px] shrink-0 rounded-3xl px-5 pb-5 pt-4 text-center ${frame}`}>
      <div className="flex h-12 items-center justify-center">
        {known
          ? <img src={logo} alt={bankName} className={`${logoClass} w-auto`} />
          : <strong className="font-heading text-[19px] text-[#222637]">{bankName}</strong>}
      </div>
      <div className={`mt-3 rounded-2xl p-3 shadow-sm ${ticket}`}>
        <PaymentQr text={text} label={label} className="mx-auto aspect-square w-full bg-white" />
        <div className="mt-2 flex items-center justify-between px-1">
          <img src="/images/payments/vietqr.svg" alt="VietQR" className="h-4 w-auto" />
          <img src="/images/payments/napas247.png" alt="Napas 247" className="h-4 w-auto" />
        </div>
        <div className="mt-3 border-t border-dashed border-[#B9BDA9] pt-2.5 text-[#222637]">
          <p className="text-[14.5px] font-bold">{accountName}</p>
          <p className="price-num text-[14.5px] font-semibold">{accountNo}</p>
        </div>
      </div>
    </div>
  );
}

/** The code opens a real account, but this website never checks for money. Shoppers must know that before they pay. */
export function DemoPaymentNote() {
  return (
    <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-left text-[12.5px] font-semibold text-amber-900">
      Website đồ án, thanh toán chỉ để demo: bạn không cần chuyển tiền thật, đơn vẫn hoàn tất khi bấm nút.
    </p>
  );
}
