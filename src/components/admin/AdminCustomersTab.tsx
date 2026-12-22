import React, { useCallback, useEffect, useState } from 'react';
import { api, formatDateVi, formatVnd } from '../../lib/api';
import { Button, EmptyState, Field, Loading, Modal, PageHead, Pager, Panel, SearchBox, errorText, matchesSearch, searchWords, inputClass, usePaged, type Notify } from './adminUi';

interface Customer { id: string; name: string; email: string; phone: string; role: string; tier: string; orderCount: number; totalSpent: number; points: number }
interface Lead { id: string; contact: string; source: string; createdAt: string }

function GrantPoints({ customer, onClose, onDone, notify }: { customer: Customer; onClose: () => void; onDone: () => Promise<void>; notify: Notify }) {
  const [points, setPoints] = useState('50');
  const [reason, setReason] = useState('Quà cảm ơn khách hàng');
  const [busy, setBusy] = useState(false);
  const amount = Number(points);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.grantCustomerPoints(customer.id, amount, reason.trim());
      await onDone();
      notify(`Đã tặng ${amount} điểm cho ${customer.name}.`);
      onClose();
    } catch (error) {
      notify(errorText(error, 'Chưa tặng được điểm.'), 'warning');
      setBusy(false);
    }
  };
  return (
    <Modal title={`Tặng điểm cho ${customer.name}`} subtitle={`Đang có ${customer.points} điểm`} onClose={onClose}
      footer={<><Button onClick={onClose}>Quay lại</Button><Button tone="primary" type="submit" form="points-form" busy={busy} disabled={amount < 10 || amount > 2000 || reason.trim().length < 3}>Tặng {amount > 0 ? amount : ''} điểm</Button></>}>
      <form id="points-form" onSubmit={submit} className="space-y-4">
        <Field label="Số điểm" hint="Từ 10 đến 2.000 điểm mỗi lần">{(props) => <input {...props} inputMode="numeric" value={points} onChange={(event) => setPoints(event.target.value.replace(/\D/g, '').slice(0, 4))} className={`${inputClass} price-num`} />}</Field>
        <Field label="Lý do" hint="Khách thấy dòng này trong thông báo">{(props) => <input {...props} maxLength={120} value={reason} onChange={(event) => setReason(event.target.value)} className={inputClass} />}</Field>
      </form>
    </Modal>
  );
}

export function AdminCustomersTab({ notify }: { notify: Notify }) {
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [granting, setGranting] = useState<Customer | null>(null);
  const load = useCallback(async () => {
    try {
      const res = await api.getAdminCustomers();
      setCustomers(res.customers.filter((entry: Customer) => entry.role === 'member'));
      setLeads(res.newsletterLeads || []);
      setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const words = searchWords(search);
  const list = (customers || [])
    .filter((entry) => matchesSearch(`${entry.name} ${entry.email} ${entry.phone}`, words))
    .sort((a, b) => b.totalSpent - a.totalSpent);
  const { page, pages, setPage, visible } = usePaged(list, 20, search);

  return (
    <div className="space-y-4">
      <PageHead title="Khách hàng" hint="Những khách đã tạo tài khoản, người mua nhiều đứng trước. Khách mua không cần tài khoản nằm trong Đơn hàng." />
      <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên, email hoặc số điện thoại" />
      {failed && <EmptyState title="Chưa tải được danh sách khách" action={<Button onClick={load}>Thử lại</Button>} />}
      {!customers && !failed && <Loading />}
      {customers && !list.length && <EmptyState title={search ? 'Không tìm thấy khách nào' : 'Chưa có khách nào tạo tài khoản'} />}
      {list.length > 0 && (
        <ul className="divide-y divide-[#E6E8EF] rounded-xl border border-[#E1E4EC] bg-white">
          {visible.map((customer) => (
            <li key={customer.id} className="flex flex-col gap-3 p-4 text-[14.5px] sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p><strong>{customer.name}</strong> <span className="text-[#5C6274]">· {customer.tier}</span></p>
                <p className="break-words text-[#5C6274]">{customer.phone} · {customer.email}</p>
              </div>
              <p className="price-num sm:w-[230px]"><strong>{formatVnd(customer.totalSpent)}</strong> · {customer.orderCount} đơn · {customer.points} điểm</p>
              <Button onClick={() => setGranting(customer)}>Tặng điểm</Button>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} onChange={setPage} />
      {leads.length > 0 && (
        <Panel title={`Đăng ký nhận ưu đãi (${leads.length})`} hint="Khách để lại email hoặc số điện thoại để nhận mã giảm giá đầu tiên.">
          <ul className="max-h-[320px] divide-y divide-[#EEF0F4] overflow-y-auto text-[14.5px]">
            {leads.map((lead) => <li key={lead.id} className="flex flex-wrap justify-between gap-2 py-2"><span className="font-medium">{lead.contact}</span><span className="text-[#5C6274]">{formatDateVi(lead.createdAt)}</span></li>)}
          </ul>
        </Panel>
      )}
      {granting && <GrantPoints customer={granting} onClose={() => setGranting(null)} onDone={load} notify={notify} />}
    </div>
  );
}
