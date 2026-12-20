import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  QrCode,
  Copy,
  Check,
  Plus,
  ShoppingBag,
  Sparkles,
  Wifi,
  MessageSquare,
  Crown,
  X,
  RefreshCw,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { api, formatVnd, formatDateVi } from '../lib/api';
import { useApp } from '../context/AppContext';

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
  const navigate = useNavigate();
  const { products, user, addToCart, setCartOpen, notify } = useApp();

  const [polls, setPolls] = useState<any[]>([]);
  const [activePoll, setActivePoll] = useState<any | null>(null);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [selectedHost, setSelectedHost] = useState<string>('current');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);

  // Voting state
  const [voterName, setVoterName] = useState(user?.name || '');
  const [comment, setComment] = useState('');
  const [votingChoice, setVotingChoice] = useState<'A' | 'B' | null>(null);
  const [myChoice, setMyChoice] = useState<'A' | 'B' | null>(null);
  const [copied, setCopied] = useState(false);

  // Create new poll panel
  const [showCreator, setShowCreator] = useState(false);
  const [newQuestion, setNewQuestion] = useState('Đi hẹn hò tối thứ 7 nên chốt bộ nào chuẩn phom hơn?');
  const [newOccasion, setNewOccasion] = useState('Hẹn hò & Dạo phố');
  const [newLabelA, setNewLabelA] = useState('Bộ A · Tối giản thanh lịch');
  const [newLabelB, setNewLabelB] = useState('Bộ B · Layering trẻ trung');
  const [selectedAIds, setSelectedAIds] = useState<string[]>([]);
  const [selectedBIds, setSelectedBIds] = useState<string[]>([]);
  const [activeSlotPicker, setActiveSlotPicker] = useState<'A' | 'B'>('A');
  const [creatorSearch, setCreatorSearch] = useState('');
  const [creating, setCreating] = useState(false);

  // Seed sensible defaults for creator picker when products load
  useEffect(() => {
    if (products.length > 0 && selectedAIds.length === 0 && selectedBIds.length === 0) {
      const tops = products.filter((p) => p.category === 'top' && p.variants.some((v) => v.stock > 0));
      const bottoms = products.filter((p) => p.category === 'bottom' && p.variants.some((v) => v.stock > 0));
      const outers = products.filter((p) => p.category === 'outerwear' && p.variants.some((v) => v.stock > 0));
      const shoes = products.filter((p) => p.category === 'footwear' && p.variants.some((v) => v.stock > 0));
      setSelectedAIds([tops[0]?.id, bottoms[0]?.id, shoes[0]?.id].filter(Boolean) as string[]);
      setSelectedBIds([tops[2]?.id || tops[1]?.id, outers[0]?.id, bottoms[1]?.id || bottoms[0]?.id].filter(Boolean) as string[]);
    }
  }, [products, selectedAIds.length, selectedBIds.length]);

  useEffect(() => {
    if (user?.name && !voterName) setVoterName(user.name);
  }, [user?.name]);

  const loadPollsAndActive = useCallback(async () => {
    setLoading(true);
    try {
      const listRes = await api.getPolls(15);
      setPolls(listRes.polls || []);
      setLanIps(listRes.lanIps || []);

      const targetId = routePollId || listRes.polls?.[0]?.id;
      if (targetId) {
        const detail = await api.getPoll(targetId);
        setActivePoll(detail.poll);
        if (detail.lanIps?.length) setLanIps(detail.lanIps);
      }
    } catch (err: any) {
      notify(err.message || 'Không thể tải danh sách bình chọn.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [routePollId, notify]);

  useEffect(() => {
    loadPollsAndActive();
  }, [loadPollsAndActive]);

  // Real-time SSE stream for instant multi-device vote updates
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
          setPolls((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }
      } catch {}
    };
    es.onerror = () => setLiveConnected(false);
    return () => {
      es.close();
      setLiveConnected(false);
    };
  }, [activePoll?.id]);

  // Compute scannable share URL (supports switching localhost -> LAN Wi-Fi IP for phone scanning!)
  const shareUrl = useMemo(() => {
    if (!activePoll?.id) return window.location.href;
    const path = `/poll/${activePoll.id}`;
    if (selectedHost === 'current') {
      return `${window.location.origin}${path}`;
    }
    const port = window.location.port ? `:${window.location.port}` : '';
    return `${window.location.protocol}//${selectedHost}${port}${path}`;
  }, [activePoll?.id, selectedHost]);

  // Generate real ISO-standard scannable QR image locally via `qrcode`
  useEffect(() => {
    if (!shareUrl) return;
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

  const handleVote = async (choice: 'A' | 'B') => {
    if (!activePoll) return;
    setVotingChoice(choice);
    try {
      const voterKey = getOrCreateVoterKey();
      const res = await api.votePoll(activePoll.id, {
        choice,
        voterKey,
        voterName: voterName.trim() || 'Khách xem phối đồ',
        comment: comment.trim(),
      });
      setActivePoll(res.poll);
      setPolls((prev) => prev.map((p) => (p.id === res.poll.id ? res.poll : p)));
      setMyChoice(choice);
      setComment('');
      notify(`Đã ghi nhận bình chọn Bộ ${choice} trực tiếp!`);
    } catch (err: any) {
      notify(err.message || 'Không thể gửi bình chọn lúc này.', 'warning');
    } finally {
      setVotingChoice(null);
    }
  };

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    notify('Đã sao chép liên kết bình chọn! Gửi qua Zalo hoặc Messenger ngay.');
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
      notify(`Đã thêm trọn ${label} (${added} món) vào giỏ hàng!`);
      setCartOpen(true);
    } else {
      notify('Các sản phẩm trong bộ này hiện đã tạm hết hàng.', 'warning');
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedAIds.length === 0 || selectedBIds.length === 0) {
      notify('Mỗi phương án Bộ A và Bộ B cần chọn ít nhất 1 món đồ.', 'warning');
      return;
    }
    setCreating(true);
    try {
      const res = await api.createPoll({
        question: newQuestion.trim() || 'Mình nên chốt bộ phối đồ nào đẹp hơn?',
        occasion: newOccasion.trim() || 'Phối đồ hàng ngày',
        creatorName: user?.name || voterName.trim() || 'Thành viên FitMate',
        optionALabel: newLabelA.trim() || 'Bộ A',
        optionAItemIds: selectedAIds,
        optionBLabel: newLabelB.trim() || 'Bộ B',
        optionBItemIds: selectedBIds,
      });
      setActivePoll(res.poll);
      setPolls((prev) => [res.poll, ...prev.filter((p) => p.id !== res.poll.id)]);
      setShowCreator(false);
      setMyChoice(null);
      navigate(`/poll/${res.poll.id}`);
      notify('Đã tạo cuộc bình chọn kèm mã QR trực tiếp!');
    } catch (err: any) {
      notify(err.message || 'Không thể tạo cuộc bình chọn.', 'warning');
    } finally {
      setCreating(false);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = creatorSearch.trim().toLowerCase();
    return products
      .filter((p) => p.variants.some((v) => v.stock > 0))
      .filter((p) => !q || `${p.name} ${p.subCategory} ${p.colorLabel}`.toLowerCase().includes(q))
      .slice(0, 24);
  }, [products, creatorSearch]);

  const toggleProductInCreator = (pid: string) => {
    const setter = activeSlotPicker === 'A' ? setSelectedAIds : setSelectedBIds;
    setter((prev) => {
      if (prev.includes(pid)) return prev.filter((id) => id !== pid);
      if (prev.length >= 4) {
        notify('Mỗi bộ phối chọn tối đa 4 món để hiển thị gọn đẹp trên màn hình QR.', 'info');
        return prev;
      }
      return [...prev, pid];
    });
  };

  const winningItems = activePoll
    ? activePoll.winner === 'B'
      ? activePoll.optionBItems
      : activePoll.optionAItems
    : [];
  const winningLabel = activePoll
    ? activePoll.winner === 'B'
      ? activePoll.optionBLabel
      : activePoll.optionALabel
    : '';

  return (
    <div className="min-h-screen bg-[#FAF9F7] pb-20">
      <div className="mx-auto max-w-[1360px] px-4 pt-8 sm:px-6 lg:px-8 space-y-7">
        {/* Direct Editorial Header */}
        <div className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="editorial-display text-[30px] font-extrabold tracking-tight text-[#141722] sm:text-[38px]">
              Bình chọn phối đồ trực tiếp qua mã QR
            </h1>
            <p className="text-[14.5px] leading-relaxed text-[#596070]">
              Phân vân giữa 2 bộ đồ trước khi đặt hàng Online? Quét mã QR trên điện thoại để bạn bè bình chọn và xem tỷ lệ thay đổi tức thì.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCreator((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#141722] px-5 text-[13.5px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
            >
              {showCreator ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{showCreator ? 'Đóng khung tạo mới' : 'Tạo bình chọn mới'}</span>
            </button>
          </div>
        </div>

        {/* Inline Creator Panel */}
        {showCreator && (
          <form
            onSubmit={handleCreatePoll}
            className="rounded-2xl border border-[#141722] bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F6] pb-3.5">
              <h2 className="font-heading text-[18px] font-extrabold text-[#141722]">
                Tạo kèo so sánh Bộ A vs Bộ B
              </h2>
              <span className="text-[12.5px] text-[#596070]">
                Chọn 1–4 sản phẩm FITMATE cho mỗi phương án rồi xuất mã QR ngay
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-8">
                <label className="mb-1 block text-[12px] font-bold uppercase tracking-wider text-[#596070]">
                  Câu hỏi gửi bạn bè
                </label>
                <input
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="VD: Cuối tuần đi cà phê Đà Lạt nên mặc bộ nào?"
                  className="h-11 w-full rounded-xl border border-[#D4D4D8] px-3.5 text-[14px] text-[#141722] focus:border-[#141722] focus:outline-none"
                  required
                />
              </div>
              <div className="md:col-span-4">
                <label className="mb-1 block text-[12px] font-bold uppercase tracking-wider text-[#596070]">
                  Dịp mặc
                </label>
                <input
                  value={newOccasion}
                  onChange={(e) => setNewOccasion(e.target.value)}
                  placeholder="Đi chơi, Đi làm, Hẹn hò..."
                  className="h-11 w-full rounded-xl border border-[#D4D4D8] px-3.5 text-[14px] text-[#141722] focus:border-[#141722] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {(['A', 'B'] as const).map((side) => {
                const active = activeSlotPicker === side;
                const ids = side === 'A' ? selectedAIds : selectedBIds;
                const labelVal = side === 'A' ? newLabelA : newLabelB;
                const setLabel = side === 'A' ? setNewLabelA : setNewLabelB;
                return (
                  <div
                    key={side}
                    onClick={() => setActiveSlotPicker(side)}
                    className={`rounded-xl border p-4 space-y-3 cursor-pointer transition ${
                      active ? 'border-[#2F45C5] bg-[#F8FAFF]' : 'border-[#E5E7EB] bg-[#FAF9F7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                        Phương án {side} ({ids.length} món)
                      </span>
                      <span className="text-[11.5px] font-semibold text-[#596070]">
                        {active ? 'Đang chọn đồ cho bộ này' : 'Chạm để chọn đồ'}
                      </span>
                    </div>
                    <input
                      value={labelVal}
                      onChange={(e) => setLabel(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-9 w-full rounded-lg border border-[#D4D4D8] bg-white px-3 text-[13px] font-semibold text-[#141722]"
                    />
                    <div className="flex flex-wrap gap-2">
                      {ids.map((pid) => {
                        const prod = products.find((p) => p.id === pid);
                        if (!prod) return null;
                        return (
                          <span
                            key={pid}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-[12px] font-medium text-[#141722]"
                          >
                            <img src={prod.image} alt={prod.name} className="h-6 w-5 rounded object-cover" />
                            <span className="max-w-[130px] truncate">{prod.name}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                (side === 'A' ? setSelectedAIds : setSelectedBIds)((prev) =>
                                  prev.filter((x) => x !== pid)
                                );
                              }}
                              className="text-[#6B7280] hover:text-red-600 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-[#141722]">
                  Chọn nhanh sản phẩm cho <span className="text-[#2F45C5]">Bộ {activeSlotPicker}</span>
                </p>
                <input
                  value={creatorSearch}
                  onChange={(e) => setCreatorSearch(e.target.value)}
                  placeholder="Tìm áo sơ mi, quần jeans, áo khoác..."
                  className="h-9 w-full sm:w-64 rounded-full border border-[#D4D4D8] px-3.5 text-[12.5px]"
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
                {filteredCatalog.map((p) => {
                  const chosen = (activeSlotPicker === 'A' ? selectedAIds : selectedBIds).includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProductInCreator(p.id)}
                      className={`overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                        chosen ? 'border-2 border-[#2F45C5] bg-[#F8FAFF]' : 'border-[#E5E7EB] bg-white hover:border-[#141722]'
                      }`}
                    >
                      <div className="relative aspect-[4/5] bg-[#F4F4F4]">
                        <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                        {chosen && (
                          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#2F45C5] text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="truncate text-[11.5px] font-semibold text-[#141722]">{p.name}</p>
                        <p className="price-num text-[11px] font-bold text-[#2F45C5]">{formatVnd(p.price)}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#F1F2F6] pt-4">
              <button
                type="button"
                onClick={() => setShowCreator(false)}
                className="rounded-full border border-[#D4D4D8] px-5 py-2.5 text-[13px] font-bold text-[#141722] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-full bg-[#2F45C5] px-6 py-2.5 text-[13.5px] font-bold text-white hover:bg-[#141722] transition cursor-pointer"
              >
                {creating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                <span>Tạo phòng bình chọn &amp; xuất mã QR</span>
              </button>
            </div>
          </form>
        )}

        {loading && !activePoll ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-14 text-center text-[14px] text-[#596070]">
            Đang tải phòng bình chọn phối đồ trực tiếp...
          </div>
        ) : activePoll ? (
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 items-start">
            {/* LEFT 8 COLS: Live Comparison & Real-Time Votes */}
            <div className="lg:col-span-8 space-y-6">
              {/* Poll Question + Live Sync Status + Progress Bar */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#596070]">
                  <span>
                    Đăng bởi <strong className="text-[#141722]">{activePoll.creatorName}</strong> · Dịp{' '}
                    <strong className="text-[#141722]">{activePoll.occasion}</strong> · Mã{' '}
                    <span className="font-mono font-semibold text-[#141722]">{activePoll.id}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      liveConnected ? 'text-emerald-700' : 'text-[#596070]'
                    }`}
                  >
                    <Radio className={`h-3.5 w-3.5 ${liveConnected ? 'animate-pulse' : ''}`} />
                    {liveConnected ? 'Đồng bộ trực tiếp' : 'Đang kết nối'}
                  </span>
                </div>

                <h2 className="font-heading text-[22px] font-extrabold leading-snug text-[#141722] sm:text-[26px]">
                  {activePoll.question}
                </h2>

                {/* Live Split Ratio Bar */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[13px] font-bold">
                    <span className="text-[#141722]">
                      Bộ A · <span className="price-num text-[#2F45C5]">{activePoll.pctA}%</span> ({activePoll.votesA} phiếu)
                    </span>
                    <span className="price-num text-[12px] font-semibold text-[#596070]">
                      Tổng {activePoll.totalVotes} lượt bình chọn
                    </span>
                    <span className="text-[#141722]">
                      ({activePoll.votesB} phiếu) <span className="price-num text-[#141722]">{activePoll.pctB}%</span> · Bộ B
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#ECEEF4]">
                    <div
                      className="h-full bg-[#2F45C5] transition-all duration-500"
                      style={{ width: `${Math.max(4, activePoll.pctA)}%` }}
                    />
                    <div
                      className="h-full bg-[#141722] transition-all duration-500"
                      style={{ width: `${Math.max(4, activePoll.pctB)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Side-by-Side Outfit A vs Outfit B */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {(
                  [
                    {
                      side: 'A' as const,
                      label: activePoll.optionALabel,
                      items: activePoll.optionAItems || [],
                      total: activePoll.optionATotal || 0,
                      votes: activePoll.votesA,
                      pct: activePoll.pctA,
                      isLeading: activePoll.winner === 'A',
                    },
                    {
                      side: 'B' as const,
                      label: activePoll.optionBLabel,
                      items: activePoll.optionBItems || [],
                      total: activePoll.optionBTotal || 0,
                      votes: activePoll.votesB,
                      pct: activePoll.pctB,
                      isLeading: activePoll.winner === 'B',
                    },
                  ] as const
                ).map((opt) => (
                  <div
                    key={opt.side}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-5 space-y-4 transition ${
                      myChoice === opt.side
                        ? 'border-2 border-[#2F45C5]'
                        : opt.isLeading
                        ? 'border-[#141722]'
                        : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#596070]">
                            Phương án {opt.side}
                          </span>
                          <h3 className="font-heading text-[17px] font-extrabold text-[#141722]">{opt.label}</h3>
                        </div>
                        {opt.isLeading && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#141722] px-2.5 py-1 text-[11px] font-bold text-white shrink-0">
                            <Crown className="h-3 w-3 text-amber-300" />
                            Đang dẫn đầu
                          </span>
                        )}
                      </div>

                      {/* Portrait Product Grid */}
                      <div className="grid grid-cols-3 gap-2">
                        {opt.items.slice(0, 3).map((item: any) => (
                          <Link
                            key={item.id}
                            to={`/product/${item.id}`}
                            className="group block overflow-hidden rounded-xl bg-[#F4F4F4]"
                          >
                            <div className="aspect-[4/5] w-full overflow-hidden">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                          </Link>
                        ))}
                      </div>

                      {/* Item Breakdown */}
                      <div className="divide-y divide-[#F1F2F6] border-t border-[#F1F2F6] pt-2">
                        {opt.items.map((item: any) => (
                          <div key={item.id} className="flex items-center justify-between gap-2 py-2 text-[13px]">
                            <Link
                              to={`/product/${item.id}`}
                              className="truncate font-medium text-[#141722] hover:text-[#2F45C5]"
                            >
                              {item.name}
                            </Link>
                            <span className="price-num shrink-0 font-bold text-[#141722]">{formatVnd(item.price)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-[#F1F2F6] pt-3">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-[#596070]">Tổng giá trọn bộ</span>
                        <span className="price-num text-[16px] font-extrabold text-[#2F45C5]">
                          {formatVnd(opt.total)}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={votingChoice !== null}
                        onClick={() => handleVote(opt.side)}
                        className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-bold transition cursor-pointer ${
                          myChoice === opt.side
                            ? 'bg-emerald-600 text-white'
                            : opt.side === 'A'
                            ? 'bg-[#2F45C5] text-white hover:bg-[#141722]'
                            : 'bg-[#141722] text-white hover:bg-[#2F45C5]'
                        }`}
                      >
                        {votingChoice === opt.side ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : myChoice === opt.side ? (
                          <Check className="h-4 w-4" />
                        ) : null}
                        <span>
                          {myChoice === opt.side
                            ? `Bạn đã chọn Bộ ${opt.side} (${opt.pct}%)`
                            : `Bình chọn Bộ ${opt.side} (${opt.votes} phiếu)`}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Name + Live Comment Input for Voters */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#141722]">
                  <MessageSquare className="h-4 w-4 text-[#2F45C5]" />
                  <span>Ghi tên &amp; góp ý trước khi bấm bình chọn (không bắt buộc)</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <input
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    placeholder="Tên bạn (VD: Minh Anh)"
                    className="h-10 sm:col-span-4 rounded-xl border border-[#D4D4D8] px-3.5 text-[13.5px] text-[#141722] focus:border-[#141722] focus:outline-none"
                  />
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Nhận xét nhanh (VD: Bộ A sáng da hơn, đi cà phê rất hợp!)"
                    className="h-10 sm:col-span-8 rounded-xl border border-[#D4D4D8] px-3.5 text-[13.5px] text-[#141722] focus:border-[#141722] focus:outline-none"
                  />
                </div>
              </div>

              {/* Winner Instant Conversion Actions */}
              {winningItems.length > 0 && (
                <div className="flex flex-col gap-3 rounded-2xl border border-[#141722] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-wider text-[#2F45C5]">
                      Chốt đơn theo số đông
                    </p>
                    <p className="font-heading text-[16px] font-extrabold text-[#141722]">
                      {winningLabel} đang dẫn đầu ({activePoll.winner === 'B' ? activePoll.pctB : activePoll.pctA}%)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddOutfitToCart(winningItems, winningLabel)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#141722] px-5 text-[13px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>Thêm bộ thắng vào giỏ</span>
                    </button>
                    <Link
                      to={`/fitting-room?mode=ai-photo&items=${encodeURIComponent(
                        winningItems.map((x: any) => x.id).join(',')
                      )}`}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-4 text-[13px] font-bold text-[#141722] hover:border-[#141722] transition"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#2F45C5]" />
                      <span>Thử lên dáng</span>
                    </Link>
                  </div>
                </div>
              )}

              {/* Live Comments List */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                <h3 className="font-heading text-[16px] font-extrabold text-[#141722]">
                  Góp ý trực tiếp từ bạn bè ({activePoll.comments?.length || 0})
                </h3>
                {activePoll.comments?.length > 0 ? (
                  <div className="divide-y divide-[#F1F2F6]">
                    {activePoll.comments.map((c: any) => (
                      <div key={c.id} className="flex items-start justify-between gap-3 py-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-bold text-[#141722]">{c.voterName}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                                c.choice === 'A'
                                  ? 'bg-[#EEF3FF] text-[#2F45C5]'
                                  : 'bg-[#F4F5F7] text-[#141722]'
                              }`}
                            >
                              Chọn Bộ {c.choice}
                            </span>
                          </div>
                          <p className="text-[13.5px] text-[#374151]">{c.comment}</p>
                        </div>
                        <span className="shrink-0 text-[11px] text-[#8E95A9]">{formatDateVi(c.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#596070]">
                    Chưa có nhận xét nào — quét mã QR hoặc nhập góp ý ở trên để mở đầu nhé!
                  </p>
                )}
              </div>
            </div>

            {/* RIGHT 4 COLS (Sticky): Real Scannable ISO QR Card + Poll Switcher */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-[16px] font-extrabold text-[#141722]">
                    Quét QR bình chọn bằng điện thoại
                  </h3>
                  <QrCode className="h-4.5 w-4.5 text-[#2F45C5]" />
                </div>

                {/* High-contrast ISO QR Canvas */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-4">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`Mã QR bình chọn ${activePoll.id}`}
                      className="h-[212px] w-[212px] rounded-lg bg-white p-2 shadow-xs"
                    />
                  ) : (
                    <div className="flex h-[212px] w-[212px] items-center justify-center text-[12.5px] text-[#596070]">
                      Đang tạo mã QR...
                    </div>
                  )}
                  <p className="mt-2.5 text-center font-mono text-[11px] text-[#596070] break-all">{shareUrl}</p>
                </div>

                {/* Host Switcher for Classroom / Same-WiFi Smartphone Scanning */}
                {lanIps.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#596070]">
                      <Wifi className="h-3.5 w-3.5 text-[#2F45C5]" />
                      <span>Đổi địa chỉ QR khi quét từ điện thoại cùng Wi-Fi:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedHost('current')}
                        className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold transition cursor-pointer ${
                          selectedHost === 'current'
                            ? 'bg-[#141722] text-white'
                            : 'bg-[#F4F5F7] text-[#141722] hover:bg-[#E5E7EB]'
                        }`}
                      >
                        Mặc định
                      </button>
                      {lanIps.slice(0, 2).map((ip) => (
                        <button
                          key={ip}
                          type="button"
                          onClick={() => setSelectedHost(ip)}
                          className={`rounded-full px-2.5 py-1 font-mono text-[11.5px] font-bold transition cursor-pointer ${
                            selectedHost === ip
                              ? 'bg-[#2F45C5] text-white'
                              : 'bg-[#F4F5F7] text-[#141722] hover:bg-[#E5E7EB]'
                          }`}
                        >
                          {ip}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#141722] bg-white px-3 text-[12.5px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Đã chép' : 'Sao chép link'}</span>
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F4F5F7] px-3 text-[12.5px] font-bold text-[#141722] hover:bg-[#E5E7EB] transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Mở tab mới</span>
                  </a>
                </div>
              </div>

              {/* Recent Polls List */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                <h3 className="font-heading text-[15px] font-extrabold text-[#141722]">
                  Cuộc bình chọn gần đây ({polls.length})
                </h3>
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {polls.map((p) => {
                    const isCurrent = p.id === activePoll.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActivePoll(p);
                          setMyChoice(null);
                          navigate(`/poll/${p.id}`);
                        }}
                        className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                          isCurrent
                            ? 'border-[#141722] bg-[#FAF9F7]'
                            : 'border-[#E5E7EB] bg-white hover:border-[#141722]'
                        }`}
                      >
                        <p className="line-clamp-2 text-[13px] font-bold text-[#141722]">{p.question}</p>
                        <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[#596070]">
                          <span>{p.creatorName}</span>
                          <span className="price-num font-bold text-[#2F45C5]">{p.totalVotes} phiếu</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        ) : null}
      </div>
    </div>
  );
}
