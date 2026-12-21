import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  QrCode,
  Copy,
  Check,
  ShoppingBag,
  MessageSquare,
  Crown,
  RefreshCw,
  Radio,
  ThumbsUp,
  SlidersHorizontal,
  ArrowLeft,
  Wand2,
  Send,
} from 'lucide-react';
import { api, formatVnd, formatDateVi } from '../lib/api';
import { useApp } from '../context/AppContext';
import { buildResilientSharePath } from '../components/ShareOutfitModal';

function getOrCreateVoterKey(): string {
  const key = 'fitmate_poll_voter_key_v1';
  try {
    let existing = localStorage.getItem(key);
    if (!existing) {
      existing = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `mem-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function OutfitPollPage() {
  const { id: routePollId } = useParams<{ id?: string }>();
  const location = useLocation();
  const { products, user, addToCart, setCartOpen, notify } = useApp();

  const [activePoll, setActivePoll] = useState<any | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);

  // Feedback / voting state
  const [voterName, setVoterName] = useState(user?.name || '');
  const [comment, setComment] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<'A' | 'B'>('A');
  const [submitting, setSubmitting] = useState(false);
  const [submittedChoice, setSubmittedChoice] = useState<'A' | 'B' | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (user?.name && !voterName) setVoterName(user.name);
  }, [user?.name, voterName]);

  const loadPoll = useCallback(async () => {
    setLoading(true);
    try {
      let targetId = routePollId;
      if (!targetId) {
        const listRes = await api.getPolls(5);
        targetId = listRes.polls?.[0]?.id;
      }
      if (targetId) {
        const detail = await api.getPoll(targetId, location.search);
        setActivePoll(detail.poll);
      } else {
        setActivePoll(null);
      }
    } catch (err: any) {
      setActivePoll(null);
      notify(err.message || 'Không tìm thấy trang chia sẻ bộ phối này.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [routePollId, location.search, notify]);

  useEffect(() => {
    loadPoll();
  }, [loadPoll]);

  // Real-time SSE updates so comments & votes show up live
  useEffect(() => {
    if (!activePoll?.id) return;
    setLiveConnected(false);
    const es = new EventSource(`/api/polls/${encodeURIComponent(activePoll.id)}/stream`);
    es.onopen = () => setLiveConnected(true);
    es.onmessage = (ev) => {
      try {
        const updated = JSON.parse(ev.data);
        if (updated?.id === activePoll.id) {
          setActivePoll(updated);
        }
      } catch {}
    };
    es.onerror = () => setLiveConnected(false);
    return () => {
      es.close();
      setLiveConnected(false);
    };
  }, [activePoll?.id]);

  const shareUrl = useMemo(() => {
    if (!activePoll?.id) return window.location.href;
    return `${window.location.origin}${buildResilientSharePath(activePoll)}`;
  }, [activePoll]);

  useEffect(() => {
    if (!shareUrl) return;
    let alive = true;
    QRCode.toDataURL(shareUrl, {
      width: 200,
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

  const handleSubmitFeedback = async (choiceOverride?: 'A' | 'B') => {
    if (!activePoll) return;
    const choiceToSend = choiceOverride || selectedChoice;
    setSubmitting(true);
    try {
      const voterKey = getOrCreateVoterKey();
      const res = await api.votePoll(activePoll.id, {
        choice: choiceToSend,
        voterKey,
        voterName: voterName.trim() || 'Bạn bè FitMate',
        comment: comment.trim(),
      });
      setActivePoll(res.poll);
      setSubmittedChoice(choiceToSend);
      setSelectedChoice(choiceToSend);
      setComment('');
      notify(
        activePoll.mode === 'single'
          ? 'Đã gửi góp ý của bạn cho bộ phối này!'
          : `Đã ghi nhận bình chọn Bộ ${choiceToSend}!`
      );
    } catch (err: any) {
      notify(err.message || 'Không thể gửi góp ý lúc này.', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    notify('Đã sao chép link chia sẻ!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddOutfitToCart = (items: any[], label: string) => {
    let added = 0;
    for (const item of items) {
      const full = products.find((p) => p.id === item.id);
      if (!full) continue;
      const firstAvail = full.variants.find((v) => v.stock > 0)?.size;
      if (!firstAvail) continue;
      addToCart(full, firstAvail);
      added += 1;
    }
    if (added > 0) {
      notify(`Đã thêm ${label} (${added} món) vào giỏ hàng!`);
      setCartOpen(true);
    } else {
      notify('Các sản phẩm trong bộ này hiện đã tạm hết hàng.', 'warning');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#FAF9F7]">
        <div className="flex items-center gap-2.5 text-[14px] font-semibold text-[#596070]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#2F45C5]" />
          <span>Đang tải bộ phối được chia sẻ...</span>
        </div>
      </div>
    );
  }

  if (!activePoll) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#FAF9F7] px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center space-y-4">
          <QrCode className="mx-auto h-10 w-10 text-[#9CA3AF]" />
          <h1 className="font-heading text-[20px] font-extrabold text-[#141722]">
            Chưa tìm thấy bộ phối này
          </h1>
          <p className="text-[13.5px] text-[#596070]">
            Liên kết chia sẻ có thể đã hết hạn hoặc bạn có thể tự phối bộ đồ mới trên FitMate Studio rồi chia sẻ cho bạn bè góp ý.
          </p>
          <Link
            to="/stylist"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#141722] px-6 text-[13.5px] font-bold text-white hover:bg-[#2F45C5] transition"
          >
            <span>Đi tới Phối đồ ngay</span>
          </Link>
        </div>
      </div>
    );
  }

  const isSingle = activePoll.mode === 'single' || !(activePoll.optionBItems?.length > 0);
  const itemsA = activePoll.optionAItems || [];
  const itemsB = activePoll.optionBItems || [];
  const tryOnLinkA = `/fitting-room?mode=ai-photo&items=${encodeURIComponent(itemsA.map((i: any) => i.id).join(','))}`;

  return (
    <div className="min-h-screen bg-[#FAF9F7] pb-20">
      <div className="mx-auto max-w-[1160px] px-4 pt-6 sm:px-6 lg:px-8 space-y-6">
        {/* Minimal Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/stylist"
            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#4B5563] hover:text-[#141722] transition"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Tự phối bộ của bạn</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E5E7EB] px-3 py-1 text-[11.5px] font-semibold ${
                liveConnected ? 'text-emerald-700' : 'text-[#596070]'
              }`}
            >
              <Radio className={`h-3 w-3 ${liveConnected ? 'animate-pulse' : ''}`} />
              {liveConnected ? 'Cập nhật trực tiếp' : 'Đang đồng bộ'}
            </span>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#141722] px-3.5 text-[12px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Đã chép link' : 'Chép link'}</span>
            </button>
          </div>
        </div>

        {/* Question Header Card */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#596070]">
            <span>
              Chia sẻ bởi <strong className="text-[#141722]">{activePoll.creatorName}</strong>
            </span>
            <span>·</span>
            <span>
              Dịp <strong className="text-[#141722]">{activePoll.occasion}</strong>
            </span>
          </div>
          <h1 className="font-heading text-[22px] sm:text-[28px] font-extrabold leading-snug text-[#141722]">
            {activePoll.question}
          </h1>

          {/* Live Consensus Bar */}
          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px] font-bold">
              <span className="text-[#2F45C5]">
                {isSingle ? '👍 Rất hợp · Chốt ngay' : 'Bộ A'}:{' '}
                <span className="price-num">{activePoll.pctA}%</span> ({activePoll.votesA})
              </span>
              <span className="text-[12px] font-semibold text-[#6B7280]">
                {activePoll.totalVotes} lượt góp ý
              </span>
              <span className="text-[#141722]">
                ({activePoll.votesB}) <span className="price-num">{activePoll.pctB}%</span> ·{' '}
                {isSingle ? 'Cần chỉnh nhẹ 🤔' : 'Bộ B'}
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#ECEEF4]">
              <div
                className="h-full bg-[#2F45C5] transition-all duration-500"
                style={{ width: `${activePoll.totalVotes === 0 ? 50 : Math.max(4, activePoll.pctA)}%` }}
              />
              <div
                className="h-full bg-[#141722] transition-all duration-500"
                style={{ width: `${activePoll.totalVotes === 0 ? 50 : Math.max(4, activePoll.pctB)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* LEFT: Outfit Showcase */}
          <div className="lg:col-span-7 space-y-5">
            {isSingle ? (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#596070]">
                      Bộ phối được chia sẻ
                    </p>
                    <h2 className="font-heading text-[18px] font-extrabold text-[#141722]">
                      {activePoll.optionALabel || 'Bộ phối của mình'}
                    </h2>
                  </div>
                  <span className="price-num text-[17px] font-extrabold text-[#2F45C5]">
                    {formatVnd(activePoll.optionATotal || 0)}
                  </span>
                </div>

                {/* Try-on Photo Preview (if creator attached it) */}
                {activePoll.previewImage && (
                  <div className="overflow-hidden rounded-2xl border border-[#EEF0F6] bg-[#F6F7F9] flex justify-center p-3">
                    <img
                      src={activePoll.previewImage}
                      alt="Ảnh mặc thử bộ phối"
                      className="max-h-[460px] w-auto rounded-xl object-contain shadow-xs"
                    />
                  </div>
                )}

                {/* Garment Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {itemsA.map((item: any) => (
                    <Link
                      key={item.id}
                      to={`/product/${item.id}`}
                      className="group overflow-hidden rounded-xl border border-[#EEF0F6] bg-white hover:border-[#141722] transition"
                    >
                      <div className="aspect-[4/5] w-full overflow-hidden bg-[#F4F5F7]">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-2.5 space-y-0.5">
                        <p className="truncate text-[12.5px] font-bold text-[#141722] group-hover:text-[#2F45C5]">
                          {item.name}
                        </p>
                        <p className="price-num text-[12.5px] font-extrabold text-[#2F45C5]">
                          {formatVnd(item.price)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>

                {/* Quick Shop / Try Actions */}
                <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#F1F2F6]">
                  <button
                    type="button"
                    onClick={() => handleAddOutfitToCart(itemsA, activePoll.optionALabel || 'bộ phối này')}
                    className="inline-flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#141722] px-5 text-[13.5px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>Mua trọn bộ ({itemsA.length} món)</span>
                  </button>
                  <Link
                    to={tryOnLinkA}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D4D4D8] bg-white px-5 text-[13px] font-bold text-[#141722] hover:border-[#141722] transition"
                  >
                    <Wand2 className="h-4 w-4 text-[#2F45C5]" />
                    <span>Thử lên ảnh bạn</span>
                  </Link>
                </div>
              </div>
            ) : (
              /* Compare Mode: Bộ A vs Bộ B */
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      side: 'A' as const,
                      label: activePoll.optionALabel,
                      items: itemsA,
                      total: activePoll.optionATotal || 0,
                      isLeading: activePoll.winner === 'A',
                    },
                    {
                      side: 'B' as const,
                      label: activePoll.optionBLabel,
                      items: itemsB,
                      total: activePoll.optionBTotal || 0,
                      isLeading: activePoll.winner === 'B',
                    },
                  ] as const
                ).map((opt) => (
                  <div
                    key={opt.side}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-4 space-y-4 ${
                      submittedChoice === opt.side
                        ? 'border-2 border-[#2F45C5]'
                        : opt.isLeading
                        ? 'border-[#141722]'
                        : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#596070]">
                            Phương án {opt.side}
                          </span>
                          <h3 className="font-heading text-[16px] font-extrabold text-[#141722]">{opt.label}</h3>
                        </div>
                        {opt.isLeading && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#141722] px-2 py-0.5 text-[10.5px] font-bold text-white shrink-0">
                            <Crown className="h-3 w-3 text-amber-300" />
                            Dẫn đầu
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {opt.items.slice(0, 3).map((item: any) => (
                          <Link
                            key={item.id}
                            to={`/product/${item.id}`}
                            className="aspect-[4/5] overflow-hidden rounded-lg bg-[#F4F5F7]"
                          >
                            <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                          </Link>
                        ))}
                      </div>

                      <div className="divide-y divide-[#F1F2F6] text-[12.5px]">
                        {opt.items.map((item: any) => (
                          <div key={item.id} className="flex items-center justify-between gap-2 py-1.5">
                            <Link to={`/product/${item.id}`} className="truncate font-medium text-[#141722] hover:text-[#2F45C5]">
                              {item.name}
                            </Link>
                            <span className="price-num shrink-0 font-bold text-[#141722]">{formatVnd(item.price)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-[#F1F2F6] pt-3">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="text-[#596070]">Tổng bộ</span>
                        <span className="price-num text-[15px] font-extrabold text-[#2F45C5]">{formatVnd(opt.total)}</span>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmitFeedback(opt.side)}
                        className={`flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-bold transition cursor-pointer ${
                          submittedChoice === opt.side
                            ? 'bg-emerald-600 text-white'
                            : opt.side === 'A'
                            ? 'bg-[#2F45C5] text-white hover:bg-[#141722]'
                            : 'bg-[#141722] text-white hover:bg-[#2F45C5]'
                        }`}
                      >
                        {submittedChoice === opt.side ? `✓ Bạn đã chọn Bộ ${opt.side}` : `Bình chọn Bộ ${opt.side}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddOutfitToCart(opt.items, `Bộ ${opt.side}`)}
                        className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>Mua Bộ {opt.side}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Friend Feedback Form + Comments + Compact QR */}
          <div className="lg:col-span-5 space-y-5">
            {/* Feedback Box */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitFeedback();
              }}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4.5 w-4.5 text-[#2F45C5]" />
                <h2 className="font-heading text-[16px] font-extrabold text-[#141722]">
                  Đóng góp ý kiến của bạn
                </h2>
              </div>

              {/* Quick Choice Pills */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedChoice('A')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold transition cursor-pointer ${
                    selectedChoice === 'A'
                      ? 'border-[#2F45C5] bg-[#EEF3FF] text-[#2F45C5]'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#141722]'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>{isSingle ? 'Rất hợp · Chốt ngay' : 'Chọn Bộ A'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChoice('B')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold transition cursor-pointer ${
                    selectedChoice === 'B'
                      ? 'border-[#141722] bg-[#F4F5F7] text-[#141722]'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#141722]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{isSingle ? 'Cần chỉnh nhẹ' : 'Chọn Bộ B'}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={voterName}
                  onChange={(e) => setVoterName(e.target.value)}
                  maxLength={50}
                  placeholder="Tên của bạn (không bắt buộc)"
                  className="w-full h-10 rounded-xl border border-[#D4D4D8] bg-white px-3.5 text-[13px] text-[#141722] outline-none focus:border-[#2F45C5]"
                />
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={220}
                  placeholder={
                    isSingle
                      ? 'Góp ý thêm (VD: Áo sáng mặt, thử phối thêm quần tối màu hoặc sneaker trắng sẽ rất đẹp!)'
                      : 'Lý do bạn chọn bộ này...'
                  }
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2.5 text-[13px] text-[#141722] outline-none focus:border-[#2F45C5] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#2F45C5] px-5 text-[13.5px] font-bold text-white hover:bg-[#141722] disabled:opacity-50 transition cursor-pointer"
              >
                {submitting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span>{submittedChoice ? 'Cập nhật góp ý của bạn' : 'Gửi ý kiến đóng góp'}</span>
              </button>
            </form>

            {/* Live Comments List */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-[15px] font-extrabold text-[#141722]">
                  Ý kiến từ bạn bè ({activePoll.comments?.length || 0})
                </h3>
              </div>

              {activePoll.comments?.length ? (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {activePoll.comments.map((c: any) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-[#EEF0F6] bg-[#FAFAFB] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-bold text-[#141722]">{c.voterName}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            c.choice === 'A'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isSingle
                            ? c.choice === 'A'
                              ? 'Rất hợp'
                              : 'Góp ý chỉnh'
                            : `Chọn Bộ ${c.choice}`}
                        </span>
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#374151]">{c.comment}</p>
                      <p className="text-[10.5px] text-[#9CA3AF]">{formatDateVi(c.createdAt)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-[#FAFAFB] px-3.5 py-4 text-center text-[13px] text-[#6B7280]">
                  Chưa có bình luận nào — hãy là người đầu tiên góp ý cho bộ đồ này nhé!
                </p>
              )}
            </div>

            {/* Compact QR Card for Re-sharing */}
            <div className="flex items-center gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-4">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Mã QR chia sẻ"
                  className="h-24 w-24 shrink-0 rounded-xl border border-[#EEF0F6] p-1 bg-white"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="font-heading text-[13.5px] font-extrabold text-[#141722]">
                  Quét QR để mời thêm bạn góp ý
                </p>
                <p className="text-[12px] text-[#596070]">
                  Mở Camera hoặc Zalo quét mã này trên điện thoại khác để xem ngay.
                </p>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Đã sao chép!' : 'Sao chép liên kết'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
