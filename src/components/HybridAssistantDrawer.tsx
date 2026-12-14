import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  X,
  Send,
  ShieldCheck,
  ShoppingBag,
  Shirt,
  RotateCcw,
  MessageSquareText,
  ImagePlus,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, formatVnd } from '../lib/api';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  tierLabel?: string;
  suggestedProducts?: any[];
}

function compressChatPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const maxSide = 840;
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
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const SAMPLE_QUESTIONS = [
  'Nam cao 1m72 nặng 65kg mặc áo size nào vừa?',
  'Tìm áo polo công sở dưới 350k',
  'Chính sách đổi trả & phí vận chuyển',
  'Tra cứu đơn hàng FM-261124-001',
  'Gợi ý phối đồ đi làm với quần âu đen',
  'Tư vấn set đồ hẹn hò cuối tuần lịch sự',
];

const WELCOME_MSG: ChatMsg = {
  id: 'welcome',
  role: 'assistant',
  text: 'Xin chào! Chuyên viên tư vấn trực tuyến của FitMate sẵn sàng hỗ trợ bạn chọn size theo chiều cao & cân nặng, tìm trang phục theo nhu cầu, hoặc bấm biểu tượng ảnh (📷) để gửi ảnh món đồ đang có ở nhà — Gemini Vision sẽ nhìn ảnh và gợi ý phối đồ FITMATE miễn phí!',
};

export function HybridAssistantDrawer() {
  const navigate = useNavigate();
  const {
    assistantOpen,
    setAssistantOpen,
    products,
    user,
    addToCart,
    loadOutfitIntoFitting,
    refreshProductsAndCloset,
  } = useApp();

  const [input, setInput] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([WELCOME_MSG]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (assistantOpen) {
      const id = window.setTimeout(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 90);
      return () => window.clearTimeout(id);
    }
  }, [messages, sending, assistantOpen]);

  if (!assistantOpen) return null;

  const handleAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressChatPhoto(file);
      setPendingImage(compressed);
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const q = (textToSend ?? input).trim();
    const imgToSend = textToSend ? null : pendingImage;
    if ((!q && !imgToSend) || sending) return;
    setInput('');
    setPendingImage(null);
    const displayText = q || 'Nhờ AI nhìn ảnh món đồ này và gợi ý cách phối đồ FITMATE đẹp nhất!';
    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: displayText,
      imageUrl: imgToSend || undefined,
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await api.sendHybridChat(displayText, imgToSend);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          tierLabel: res.tierLabel,
          suggestedProducts: res.suggestedProducts,
        },
      ]);
      if (res.creditUsed > 0) {
        await refreshProductsAndCloset();
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Kết nối đang gián đoạn nhẹ, bạn vui lòng thử gửi lại tin nhắn nhé.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-[#141722]/40 backdrop-blur-[2px]"
        onClick={() => setAssistantOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-[430px] flex-col border-l border-[#E5E7EB] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#141722] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/12">
              <MessageSquareText className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="font-heading text-[15.5px] font-bold leading-tight">
                Tư Vấn Khách Hàng FitMate {user ? `· ${user.name}` : ''}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-white/75">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>Trực tuyến · Tư vấn size, phối đồ &amp; đơn hàng</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMessages([WELCOME_MSG])}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
              title="Làm mới hội thoại"
              aria-label="Làm mới hội thoại"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAssistantOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Service Sub-Banner */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8F9FB] px-5 py-2 text-[11.5px] text-[#596070]">
          <span className="flex items-center gap-1.5 font-semibold text-[#141722]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Đổi size tận nơi 15 ngày
          </span>
          <span>Hotline: 1900.2727.37</span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8F9FB]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[#141722] text-white rounded-br-sm'
                    : 'border border-[#E5E7EB] bg-white text-[#141722] shadow-2xs rounded-bl-sm'
                }`}
              >
                {m.imageUrl && (
                  <img
                    src={m.imageUrl}
                    alt="Ảnh món đồ bạn gửi"
                    className="mb-2 max-h-44 w-full rounded-xl object-cover border border-white/20"
                  />
                )}
                {m.role === 'assistant' && m.tierLabel && m.tierLabel.includes('Vision') && (
                  <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#EEF3FF] px-2 py-0.5 text-[10.5px] font-bold text-[#2F45C5]">
                    <Sparkles className="h-3 w-3" />
                    {m.tierLabel}
                  </span>
                )}
                <p>{m.text}</p>

                {m.suggestedProducts && m.suggestedProducts.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-[#E5E7EB] pt-2.5">
                    {m.suggestedProducts.slice(0, 3).map((p: any) => {
                      const fullProd = products.find((x) => x.id === p.id) || p;
                      return (
                        <div
                          key={p.id}
                          className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-2.5 space-y-2"
                        >
                          <Link
                            to={`/product/${p.id}`}
                            onClick={() => setAssistantOpen(false)}
                            className="flex items-center gap-2.5 group"
                          >
                            <img
                              src={p.image}
                              alt={p.name}
                              className="h-14 w-11 rounded-md object-cover bg-white shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              {p.brand && (
                                <p className="text-[10px] font-bold uppercase text-[#596070]">{p.brand}</p>
                              )}
                              <p className="truncate text-[12.5px] font-bold text-[#141722] group-hover:text-[#2F45C5]">
                                {p.name}
                              </p>
                              <p className="price-num text-[12.5px] font-extrabold text-[#141722]">
                                {formatVnd(p.price)}
                              </p>
                            </div>
                          </Link>

                          {fullProd?.variants && (
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => addToCart(fullProd, undefined, 1, 'chat-advisor')}
                                className="flex flex-1 items-center justify-center gap-1 rounded-full bg-[#141722] py-1.5 text-[11.5px] font-bold text-white hover:bg-[#2F45C5] cursor-pointer"
                              >
                                <ShoppingBag className="h-3 w-3" />
                                Thêm giỏ
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  loadOutfitIntoFitting([fullProd]);
                                  setAssistantOpen(false);
                                  navigate('/fitting-room?mode=ai-photo');
                                }}
                                className="flex flex-1 items-center justify-center gap-1 rounded-full border border-[#D1D5DB] bg-white py-1.5 text-[11.5px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                              >
                                <Shirt className="h-3 w-3" />
                                Mặc thử
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-start">
              <div className="rounded-2xl rounded-bl-sm border border-[#E5E7EB] bg-white px-4 py-3 text-[13px] text-[#596070] shadow-2xs flex items-center gap-2">
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#141722]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#141722] [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#141722] [animation-delay:240ms]" />
                </span>
                <span>Đang kiểm tra thông tin cho bạn...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick Sample Chips & Input */}
        <div className="border-t border-[#E5E7EB] bg-white px-4 pt-3 pb-2">
          <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">
            {SAMPLE_QUESTIONS.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => sendMessage(sq)}
                className="shrink-0 rounded-full border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-1.5 text-[11.5px] font-semibold text-[#141722] hover:border-[#141722] cursor-pointer transition"
              >
                {sq}
              </button>
            ))}
          </div>

          {pendingImage && (
            <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#DCE4FF] bg-[#F5F8FF] p-2">
              <img src={pendingImage} alt="Ảnh đính kèm" className="h-12 w-12 rounded-lg object-cover bg-white" />
              <div className="flex-1 min-w-0">
                <p className="text-[11.5px] font-bold text-[#2F45C5]">Ảnh đính kèm · Gemini Vision (Miễn phí)</p>
                <p className="text-[11px] text-[#596070] truncate">Nhập câu hỏi hoặc bấm Gửi ngay để nhờ phối đồ</p>
              </div>
              <button
                type="button"
                onClick={() => setPendingImage(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#596070] hover:text-red-600 cursor-pointer"
                aria-label="Bỏ ảnh đính kèm"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="mt-1 flex items-center gap-2 pb-2"
          >
            <label
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#D1D5DB] bg-[#F8F9FB] text-[#141722] hover:border-[#2F45C5] hover:text-[#2F45C5] transition cursor-pointer"
              title="Tải ảnh món đồ ở nhà để AI Vision gợi ý phối đồ miễn phí"
              aria-label="Tải ảnh món đồ hỏi AI Vision"
            >
              <ImagePlus className="h-4.5 w-4.5" />
              <input type="file" accept="image/*" onChange={handleAttachPhoto} className="hidden" />
            </label>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={pendingImage ? 'VD: Quần này phối áo nào đi hẹn hò?' : 'Nhập chiều cao/cân nặng, tìm đồ hoặc gửi ảnh...'}
              className="h-11 flex-1 rounded-full border border-[#D1D5DB] bg-[#F8F9FB] px-4 text-[13.5px] text-[#141722] focus:border-[#141722] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="btn-primary flex w-11 items-center justify-center rounded-full cursor-pointer"
              aria-label="Gửi tin nhắn"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
