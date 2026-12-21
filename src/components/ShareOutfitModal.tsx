import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';

export interface ShareOutfitItemSummary {
  id: string;
  name: string;
  image: string;
  price: number;
}

export interface ShareOutfitPayload {
  mode: 'single' | 'compare';
  title: string;
  occasion: string;
  defaultQuestion: string;
  optionALabel: string;
  optionAItems: ShareOutfitItemSummary[];
  optionBLabel?: string;
  optionBItems?: ShareOutfitItemSummary[];
  previewImage?: string | null;
}

interface ShareOutfitModalProps {
  open: boolean;
  payload: ShareOutfitPayload | null;
  onClose: () => void;
}

function compressPreviewImage(dataUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      resolve(dataUrl?.startsWith('/images/') ? dataUrl : null);
      return;
    }
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => {
      const maxSide = 540;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (Math.max(w, h) > maxSide) {
        const s = maxSide / Math.max(w, h);
        w = Math.round(w * s);
        h = Math.round(h * s);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL('image/jpeg', 0.78);
      resolve(out.length <= 360000 ? out : null);
    };
    img.src = dataUrl;
  });
}

export function buildResilientSharePath(poll: {
  id: string;
  mode?: string;
  question?: string;
  creatorName?: string;
  occasion?: string;
  optionALabel?: string;
  optionAItemIds?: string[];
  optionBLabel?: string;
  optionBItemIds?: string[];
}): string {
  const params = new URLSearchParams();
  if (poll.optionAItemIds?.length) params.set('items', poll.optionAItemIds.join(','));
  if (poll.mode === 'compare' && poll.optionBItemIds?.length) {
    params.set('itemsB', poll.optionBItemIds.join(','));
    if (poll.optionBLabel) params.set('lb', poll.optionBLabel.slice(0, 48));
  }
  if (poll.question) params.set('q', poll.question.slice(0, 140));
  if (poll.creatorName) params.set('by', poll.creatorName.slice(0, 40));
  if (poll.occasion) params.set('occ', poll.occasion.slice(0, 40));
  if (poll.optionALabel) params.set('la', poll.optionALabel.slice(0, 48));
  const qs = params.toString();
  return `/poll/${poll.id}${qs ? `?${qs}` : ''}`;
}

export function ShareOutfitModal({ open, payload, onClose }: ShareOutfitModalProps) {
  const { user, notify } = useApp();

  const [question, setQuestion] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [poll, setPoll] = useState<any | null>(null);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const createSharePoll = useCallback(
    async (targetPayload: ShareOutfitPayload, customQuestion: string, customName: string) => {
      setCreating(true);
      setErrorMsg(null);
      try {
        const compactPreview = targetPayload.previewImage
          ? await compressPreviewImage(targetPayload.previewImage)
          : null;
        const res = await api.createPoll({
          mode: targetPayload.mode,
          question: customQuestion.trim() || targetPayload.defaultQuestion,
          occasion: targetPayload.occasion,
          creatorName: customName.trim() || user?.name || 'Thành viên FitMate',
          optionALabel: targetPayload.optionALabel,
          optionAItemIds: targetPayload.optionAItems.map((i) => i.id),
          optionBLabel: targetPayload.optionBLabel || '',
          optionBItemIds: (targetPayload.optionBItems || []).map((i) => i.id),
          previewImage: compactPreview,
        });
        setPoll(res.poll);
      } catch (err: any) {
        setErrorMsg(err.message || 'Không thể tạo mã chia sẻ lúc này, vui lòng thử lại.');
      } finally {
        setCreating(false);
      }
    },
    [user?.name]
  );

  // Auto-create share link & QR immediately when modal opens
  useEffect(() => {
    if (!open || !payload) {
      setPoll(null);
      setQrDataUrl('');
      setErrorMsg(null);
      setCopied(false);
      return;
    }
    const initQ = payload.defaultQuestion;
    const initName = user?.name || 'Thành viên FitMate';
    setQuestion(initQ);
    setCreatorName(initName);
    createSharePoll(payload, initQ, initName);
  }, [open, payload, user?.name, createSharePoll]);

  const sharePath = useMemo(() => {
    if (!poll) return '';
    return buildResilientSharePath(poll);
  }, [poll]);

  const shareUrl = useMemo(() => {
    if (!sharePath) return '';
    return `${window.location.origin}${sharePath}`;
  }, [sharePath]);

  useEffect(() => {
    if (!shareUrl) {
      setQrDataUrl('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#141722', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl('');
      });
    return () => {
      alive = false;
    };
  }, [shareUrl]);

  if (!open || !payload) return null;

  const totalA = payload.optionAItems.reduce((s, i) => s + Number(i.price || 0), 0);

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    notify('Đã sao chép link chia sẻ! Gửi qua Zalo hoặc Messenger để bạn bè góp ý ngay.');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#E5E7EB]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EEF0F6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#2F45C5]">
              <QrCode className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-heading text-[16px] font-extrabold text-[#141722]">
                {payload.mode === 'compare' ? 'Chia sẻ so sánh 2 bộ đồ' : 'Chia sẻ bộ đồ lấy ý kiến'}
              </h3>
              <p className="text-[12px] text-[#596070]">
                Quét QR hoặc gửi link để bạn bè xem &amp; đóng góp ý kiến ngay
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#596070] hover:bg-[#F4F5F7] hover:text-[#141722] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Compact Outfit Preview */}
          <div className="flex items-center gap-3 rounded-xl border border-[#EEF0F6] bg-[#FAFAFB] p-3">
            {payload.previewImage ? (
              <img
                src={payload.previewImage}
                alt="Ảnh mặc thử"
                className="h-16 w-12 shrink-0 rounded-lg object-cover border border-[#E5E7EB]"
              />
            ) : (
              <div className="flex -space-x-2 shrink-0">
                {payload.optionAItems.slice(0, 3).map((item) => (
                  <img
                    key={item.id}
                    src={item.image}
                    alt={item.name}
                    className="h-12 w-10 rounded-lg object-cover border-2 border-white shadow-xs"
                  />
                ))}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-[#141722]">{payload.title}</p>
              <p className="text-[12px] text-[#596070]">
                {payload.optionAItems.length} món
                {payload.mode === 'compare' && payload.optionBItems?.length
                  ? ` vs ${payload.optionBItems.length} món`
                  : ` · Tổng ${formatVnd(totalA)}`}
                {payload.previewImage ? ' · Đính kèm ảnh mặc thử' : ''}
              </p>
            </div>
          </div>

          {/* Quick Editable Message */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createSharePoll(payload, question, creatorName);
            }}
            className="space-y-2.5"
          >
            <div>
              <label className="block text-[11.5px] font-bold text-[#374151] mb-1">
                Lời nhắn hỏi ý kiến bạn bè
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={160}
                  placeholder="Bộ này mặc đi chơi ổn không mọi người?"
                  className="flex-1 h-10 rounded-xl border border-[#D4D4D8] bg-white px-3 text-[13px] text-[#141722] outline-none focus:border-[#2F45C5]"
                />
                <button
                  type="submit"
                  disabled={creating}
                  className="h-10 shrink-0 rounded-xl border border-[#D4D4D8] bg-white px-3.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] disabled:opacity-50 cursor-pointer"
                >
                  Cập nhật
                </button>
              </div>
            </div>
          </form>

          {errorMsg && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-900">
              {errorMsg}
            </div>
          )}

          {/* QR Code + Share Actions */}
          <div className="flex flex-col sm:flex-row items-center gap-5 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFF] p-4">
            <div className="flex h-[176px] w-[176px] shrink-0 items-center justify-center rounded-xl bg-white p-2.5 shadow-xs border border-[#E5E7EB]">
              {creating ? (
                <div className="flex flex-col items-center gap-2 text-[#596070]">
                  <RefreshCw className="h-6 w-6 animate-spin text-[#2F45C5]" />
                  <span className="text-[11.5px] font-semibold">Đang tạo QR...</span>
                </div>
              ) : qrDataUrl ? (
                <img src={qrDataUrl} alt="Mã QR chia sẻ bộ đồ" className="h-full w-full object-contain" />
              ) : (
                <QrCode className="h-10 w-10 text-[#9CA3AF]" />
              )}
            </div>

            <div className="flex-1 space-y-3 text-center sm:text-left">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#2F45C5]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Không cần bạn bè đăng nhập</span>
                </p>
                <p className="text-[13px] leading-relaxed text-[#4B5563]">
                  Đưa mã QR cho bạn bè quét bằng Camera / Zalo hoặc gửi link. Ý kiến đóng góp sẽ hiện trực tiếp trên trang chia sẻ.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={!shareUrl || creating}
                  onClick={handleCopy}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#2F45C5] px-4 text-[13px] font-bold text-white hover:bg-[#141722] disabled:opacity-50 transition cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? 'Đã sao chép link!' : 'Sao chép link chia sẻ'}</span>
                </button>

                {sharePath && (
                  <Link
                    to={sharePath}
                    onClick={onClose}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-4 text-[12.5px] font-bold text-[#141722] hover:border-[#141722] transition"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#2F45C5]" />
                    <span>Mở trang xem góp ý</span>
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
