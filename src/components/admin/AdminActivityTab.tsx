import React, { useState } from 'react';
import { api, formatDateVi, formatVnd } from '../../lib/api';
import { Button, ConfirmDialog, EmptyState, PageHead, Pager, Panel, errorText, inputClass, usePaged, type ConfirmRequest } from './adminUi';
import type { AdminData } from './adminData';

interface AuditLog { id: string; actorName: string; actorRole: string; action: string; target: string; detail: string; createdAt: string }

export function AdminActivityTab({ data }: { data: AdminData }) {
  const { analytics, notify, reload } = data;
  const logs = (analytics.auditLogs || []) as AuditLog[];
  const people = [...new Set(logs.map((log) => log.actorName))];
  const [person, setPerson] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const list = person ? logs.filter((log) => log.actorName === person) : logs;
  const { page, pages, setPage, visible } = usePaged(list, 30, person);
  const budget = analytics.aiBudgetStatus;
  return (
    <div className="space-y-5">
      <PageHead title="Nhật ký" hint="Ai đã làm gì, lúc nào. Mọi thay đổi về đơn, kho, giá và tài khoản đều được ghi lại." />
      <label className="block sm:max-w-[320px]"><span className="mb-1 block text-[14px] font-semibold">Người làm</span>
        <select value={person} onChange={(event) => setPerson(event.target.value)} className={inputClass}><option value="">Tất cả</option>{people.map((name) => <option key={name}>{name}</option>)}</select></label>
      {!list.length && <EmptyState title="Chưa có việc nào được ghi lại" />}
      {list.length > 0 && (
        <ul className="divide-y divide-[#EEF0F4] rounded-xl border border-[#E1E4EC] bg-white">
          {visible.map((log) => (
            <li key={log.id} className="grid gap-x-5 gap-y-0.5 px-4 py-3 text-[14.5px] sm:grid-cols-[180px_minmax(0,1fr)]">
              <div><p className="font-semibold">{log.actorName}</p><p className="text-[13.5px] text-[#5C6274]">{formatDateVi(log.createdAt)}</p></div>
              <div className="min-w-0"><p className="font-medium">{log.action}: {log.target}</p>{log.detail && <p className="break-words text-[#5C6274]">{log.detail}</p>}</div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} onChange={setPage} />
      {budget && (
        <Panel title="Chi phí trợ lý AI tháng này" hint="Tiền cho tư vấn, phối đồ và thử đồ bằng AI. Gần hết ngân sách, máy tự chuyển sang chế độ tiết kiệm.">
          <p className="price-num text-[15px]"><strong className="font-heading text-[20px]">{formatVnd(budget.spentVnd)}</strong> trên {formatVnd(budget.monthlyCapVnd)} ({budget.budgetPct}%)</p>
          <div className="mt-2 h-2 max-w-[460px] overflow-hidden rounded-full bg-[#E1E4EC]" aria-hidden><div className={`h-full rounded-full ${budget.budgetPct >= 80 ? 'bg-[#B42318]' : 'bg-[#2F45C5]'}`} style={{ width: `${budget.budgetPct}%` }} /></div>
          <details className="mt-4 text-[14.5px]">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-[#2F45C5]">Thử các mức ngân sách khi trình bày</summary>
            <p className="max-w-[65ch] text-[#5C6274]">Các nút này đổi số đã chi để xem trang phản ứng ra sao. Chỉ dùng khi thử nghiệm.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[200400, 820000, 920000, 1000000].map((spentVnd) => <Button key={spentVnd} onClick={async () => {
                try { await api.simulateQuota({ spentVnd }); await reload(); notify(`Đã đặt số đã chi thành ${formatVnd(spentVnd)}.`, 'info'); }
                catch (error) { notify(errorText(error, 'Chưa đổi được.'), 'warning'); }
              }}>{Math.round(spentVnd / 10000)}%</Button>)}
            </div>
          </details>
        </Panel>
      )}
      <Panel title="Đưa dữ liệu về ban đầu" hint="Dùng trước buổi trình bày để có lại dữ liệu mẫu sạch.">
        <Button tone="danger" onClick={() => setConfirm({
          title: 'Xóa hết và nạp lại dữ liệu mẫu?', danger: true, confirmLabel: 'Xóa và nạp lại',
          body: <>Mọi đơn hàng, tài khoản khách tự đăng ký, đánh giá, mã giảm giá và số tồn kho đã sửa sẽ bị xóa. Các tài khoản mẫu trở lại như ban đầu. <strong>Bước này không quay lại được.</strong></>,
          action: async () => { await api.resetDemoData(); await reload(); notify('Đã đưa cửa hàng về dữ liệu ban đầu.'); },
        })}>Xóa và nạp lại dữ liệu mẫu</Button>
      </Panel>
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </div>
  );
}
