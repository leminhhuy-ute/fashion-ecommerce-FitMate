import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Draws the QR in the browser, so payment details never go to an outside image service. */
export function PaymentQr({ text, label }: { text: string; label: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 2, width: 440 }).then(
      (url) => { if (active) setSrc(url); },
      () => { if (active) setSrc(''); }
    );
    return () => { active = false; };
  }, [text]);
  return src
    ? <img src={src} alt={label} className="h-52 w-52 rounded-xl border border-[#DCE5FF] bg-white" />
    : <div className="h-52 w-52 rounded-xl border border-[#DCE5FF] bg-white" aria-hidden="true" />;
}
