import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Loader2, Send, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import type { AssistantAnswer, AssistantTask, Order } from '../../types';
import { Badge, Button, PageHead, Panel, errorText, inputClass } from './adminUi';
import type { AdminData } from './adminData';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  answer?: AssistantAnswer;
}

const linkClass = 'inline-flex min-h-11 items-center text-[14.5px] font-semibold text-[#2F45C5] hover:underline lg:min-h-9';

function TaskList({ tasks }: { tasks: AssistantTask[] }) {
  return (
    <ol className="divide-y divide-[#EEF0F4]">
      {tasks.map((task) => (
        <li key={task.title}>
          <Link to={task.to} className="flex min-h-14 items-center gap-3 py-2.5 hover:text-[#2336A3]">
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">{task.title}{task.urgent && <Badge tone="red">Gấp</Badge>}</span>
              <span className="block text-[14px] text-[#5C6274]">{task.detail}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#5C6274]" aria-hidden />
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** On the start page: the three things worth doing first. It reads again whenever the page's orders do. */
export function AssistantCard({ orders }: { orders: Order[] }) {
  const [tasks, setTasks] = useState<AssistantTask[] | null>(null);
  useEffect(() => {
    let current = true;
    api.getAssistant().then((res) => { if (current) setTasks(res.briefing); }).catch(() => {});
    return () => { current = false; };
  }, [orders]);
  if (!tasks) return null;
  return (
    <Panel title="Trợ lý gợi ý làm trước" action={<Link to="/admin/assistant" className={linkClass}><Sparkles className="mr-1.5 h-4 w-4" aria-hidden /> Hỏi trợ lý AI</Link>}>
      {tasks.length ? <TaskList tasks={tasks.slice(0, 3)} /> : <p className="text-[14.5px] text-[#5C6274]">Chưa có việc nào cần ưu tiên. Bạn có thể hỏi trợ lý về đơn hàng, kho và đổi trả.</p>}
    </Panel>
  );
}

function Answer({ answer }: { answer: AssistantAnswer }) {
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-line leading-relaxed">{answer.text}</p>
      {answer.items.length > 0 && (
        <ul className="divide-y divide-[#EEF0F4] rounded-lg border border-[#E1E4EC]">
          {answer.items.map((item, index) => {
            const row = (
              <>
                <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{item.label}</span>{item.note && <span className="block text-[13.5px] text-[#5C6274]">{item.note}</span>}</span>
                {item.value && <span className="price-num max-w-[45%] shrink-0 text-right font-semibold">{item.value}</span>}
              </>
            );
            const rowClass = 'flex min-h-12 items-center gap-3 px-3 py-2';
            return <li key={`${item.label}-${index}`}>{item.to ? <Link to={item.to} className={`${rowClass} hover:bg-[#F7F8FC]`}>{row}</Link> : <div className={rowClass}>{row}</div>}</li>;
          })}
        </ul>
      )}
      {answer.links.length > 0 && <p className="flex flex-wrap gap-x-5">{answer.links.map((link) => <Link key={link.to} to={link.to} className={linkClass}>{link.label}</Link>)}</p>}
      <p className="text-[13px] text-[#5C6274]">{answer.source === 'ai' ? 'AI viết dựa trên số liệu của shop. Hãy kiểm tra trước khi quyết định.' : 'Lấy trực tiếp từ số liệu của shop.'}</p>
    </div>
  );
}

export function AdminAssistantTab({ data, chat, setChat }: {
  data: AdminData;
  chat: ChatTurn[];
  setChat: React.Dispatch<React.SetStateAction<ChatTurn[]>>;
}) {
  const [info, setInfo] = useState<{ aiReady: boolean; questions: string[] } | null>(null);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const end = useRef<HTMLDivElement>(null);

  const ask = async (text: string) => {
    const asked = text.trim();
    if (asked.length < 2 || busy) return;
    const history = chat.slice(-6).map(({ role, text: said }) => ({ role, text: said }));
    setChat((turns) => [...turns, { role: 'user', text: asked }]);
    setQuestion('');
    setBusy(true);
    try {
      const answer = await api.askAssistant(asked, history);
      setChat((turns) => [...turns, { role: 'assistant', text: answer.text, answer }]);
    } catch (error) {
      setChat((turns) => turns.slice(0, -1));
      setQuestion(asked);
      data.notify(errorText(error, 'Trợ lý chưa trả lời được. Vui lòng thử lại.'), 'warning');
    } finally { setBusy(false); }
  };

  useEffect(() => {
    let current = true;
    api.getAssistant().then((res) => { if (current) setInfo(res); }).catch(() => {});
    return () => { current = false; };
  }, []);

  // The stock suggestion on the start page opens this page with its list already asked for
  const opened = useRef(false);
  useEffect(() => {
    if (params.get('hoi') !== 'nhap-hang' || opened.current) return;
    opened.current = true;
    setParams({}, { replace: true });
    ask('Hàng nào cần nhập thêm?');
  }, [params]);

  useEffect(() => { if (chat.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [chat.length, busy]);

  return (
    <div className="space-y-4">
      <PageHead title="Trợ lý AI" hint={data.isAdmin
        ? 'Hỏi về doanh thu, đơn hàng, kho, đổi trả và nhân viên. Trợ lý chỉ xem số liệu và gợi ý, không tự thay đổi gì.'
        : 'Hỏi về đơn hàng, kho, đổi trả và đánh giá. Trợ lý chỉ xem số liệu và gợi ý, không tự thay đổi gì.'}>
        {chat.length > 0 && <Button disabled={busy} onClick={() => setChat([])}>Bắt đầu lại</Button>}
      </PageHead>
      {info && !info.aiReady && (
        <p className="rounded-lg bg-[#FEF0C7] px-4 py-2.5 text-[14.5px] text-[#4A2F07]">
          Chưa có khóa Gemini nên trợ lý chỉ tra cứu số liệu và dùng câu soạn sẵn. {data.isAdmin && 'Thêm biến GEMINI_API_KEY trên máy chủ để trợ lý phân tích và viết theo từng trường hợp.'}
        </p>
      )}

      <div className="rounded-xl border border-[#E1E4EC] bg-white">
        <div role="log" aria-label="Cuộc trò chuyện" className="space-y-4 p-4 text-[15px] sm:p-5">
          {!chat.length && <p className="text-[#5C6274]">Chọn một câu bên dưới hoặc gõ câu hỏi của bạn. Bạn cũng có thể gõ mã đơn hoặc tên sản phẩm.</p>}
          {chat.map((turn, index) => turn.role === 'user'
            ? <p key={index} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#2F45C5] px-4 py-2.5 text-white">{turn.text}</p>
            : <div key={index} className="max-w-[760px]">{turn.answer && <Answer answer={turn.answer} />}</div>)}
          {busy && <p role="status" className="flex items-center gap-2 text-[#5C6274]"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang xem số liệu...</p>}
        </div>
        <div className="border-t border-[#E6E8EF] p-4 sm:p-5">
          {info && (
            <div role="group" aria-label="Câu hỏi gợi ý" className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              {info.questions.map((entry) => (
                <button key={entry} type="button" disabled={busy} onClick={() => ask(entry)}
                  className="min-h-11 shrink-0 rounded-lg border border-[#D9DDE6] px-3 text-[14px] font-semibold text-[#414757] hover:border-[#141722] disabled:opacity-50 cursor-pointer lg:min-h-9">{entry}</button>
              ))}
            </div>
          )}
          <form onSubmit={(event) => { event.preventDefault(); ask(question); }} className="flex gap-2">
            <input aria-label="Câu hỏi cho trợ lý" value={question} maxLength={500} onChange={(event) => setQuestion(event.target.value)} placeholder="Hỏi về đơn hàng, kho, đổi trả..." className={inputClass} />
            <Button tone="primary" type="submit" aria-label="Gửi câu hỏi" disabled={question.trim().length < 2 || busy} className="lg:min-h-11"><Send className="h-4 w-4" aria-hidden /></Button>
          </form>
        </div>
        <div ref={end} className="scroll-mb-24" />
      </div>
    </div>
  );
}
