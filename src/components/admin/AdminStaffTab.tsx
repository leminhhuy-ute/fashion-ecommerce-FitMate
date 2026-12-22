import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Plus } from 'lucide-react';
import { api, formatDateVi } from '../../lib/api';
import type { StaffAccount } from '../../types';
import { Badge, Button, ConfirmDialog, EmptyState, Field, Loading, Modal, PageHead, errorText, inputClass, type ConfirmRequest, type Notify } from './adminUi';

const ROLES: Record<StaffAccount['role'], { label: string; can: string }> = {
  staff: { label: 'Nhân viên', can: 'Xử lý đơn hàng, kho, đổi trả và đánh giá. Không thấy doanh thu, không sửa giá.' },
  admin: { label: 'Quản trị viên', can: 'Làm được mọi việc, kể cả xem doanh thu, sửa giá và quản lý nhân viên.' },
};

function CreateStaff({ onClose, onCreated, notify }: { onClose: () => void; onCreated: (account: StaffAccount, password: string) => void; notify: Notify }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'staff' as StaffAccount['role'] });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { staff, temporaryPassword } = await api.createStaff(form);
      onCreated(staff, temporaryPassword);
    } catch (error) {
      notify(errorText(error, 'Chưa tạo được tài khoản.'), 'warning');
      setBusy(false);
    }
  };
  return (
    <Modal title="Thêm nhân viên" onClose={onClose} locked
      footer={<><Button onClick={onClose}>Quay lại</Button><Button tone="primary" type="submit" form="staff-form" busy={busy}>Tạo tài khoản</Button></>}>
      <form id="staff-form" onSubmit={submit} className="space-y-4">
        <Field label="Họ và tên">{(props) => <input {...props} required minLength={2} maxLength={60} autoComplete="off" value={form.name} onChange={set('name')} className={inputClass} />}</Field>
        <Field label="Email" hint="Nhân viên dùng email này để đăng nhập">{(props) => <input {...props} required type="email" autoComplete="off" value={form.email} onChange={set('email')} className={inputClass} />}</Field>
        <Field label="Số điện thoại">{(props) => <input {...props} required type="tel" autoComplete="off" value={form.phone} onChange={set('phone')} className={inputClass} />}</Field>
        <fieldset>
          <legend className="mb-2 text-[14px] font-semibold">Quyền</legend>
          <div className="space-y-2">
            {(Object.keys(ROLES) as StaffAccount['role'][]).map((role) => (
              <label key={role} className={`flex cursor-pointer gap-3 rounded-lg border-2 p-3 ${form.role === role ? 'border-[#2F45C5] bg-[#F4F6FE]' : 'border-[#E1E4EC]'}`}>
                <input type="radio" name="role" checked={form.role === role} onChange={() => setForm({ ...form, role })} className="mt-1 h-4 w-4 accent-[#2F45C5]" />
                <span><span className="block text-[15px] font-semibold">{ROLES[role].label}</span><span className="block text-[14px] text-[#5C6274]">{ROLES[role].can}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

function PasswordOnce({ account, password, onClose }: { account: StaffAccount; password: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Đăng nhập FitMate: ${window.location.origin}/admin\nEmail: ${account.email}\nMật khẩu tạm: ${password}`;
  return (
    <Modal title={`Gửi thông tin này cho ${account.name}`} onClose={onClose} locked footer={<Button tone="primary" onClick={onClose}>Tôi đã gửi hoặc ghi lại</Button>}>
      <dl className="space-y-2 rounded-lg bg-[#F1F3F7] p-4 text-[15px]">
        <div><dt className="text-[13.5px] text-[#5C6274]">Trang đăng nhập</dt><dd className="break-all font-semibold">{window.location.origin}/admin</dd></div>
        <div><dt className="text-[13.5px] text-[#5C6274]">Email</dt><dd className="break-all font-semibold">{account.email}</dd></div>
        <div><dt className="text-[13.5px] text-[#5C6274]">Mật khẩu tạm</dt><dd className="font-mono text-[20px] font-bold tracking-wide">{password}</dd></div>
      </dl>
      <Button className="mt-3 w-full" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true)).catch(() => setCopied(false))}>
        {copied ? <><Check className="h-4 w-4" /> Đã chép</> : <><Copy className="h-4 w-4" /> Chép để gửi</>}
      </Button>
      <p className="mt-3 text-[14.5px] text-[#414757]"><strong>Mật khẩu chỉ hiện một lần này.</strong> Lần đăng nhập đầu, máy sẽ yêu cầu đổi sang mật khẩu riêng.</p>
    </Modal>
  );
}

export function AdminStaffTab({ currentUserId, notify }: { currentUserId: string; notify: Notify }) {
  const [staff, setStaff] = useState<StaffAccount[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [handover, setHandover] = useState<{ account: StaffAccount; password: string } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const load = useCallback(async () => {
    try {
      setStaff((await api.getAdminStaff()).staff);
      setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const askLock = (account: StaffAccount) => setConfirm(account.locked ? {
    title: `Mở khóa cho ${account.name}?`, body: 'Người này đăng nhập lại được với mật khẩu cũ.', confirmLabel: 'Mở khóa',
    action: async () => { await api.updateStaff(account.id, { locked: false }); await load(); notify(`Đã mở khóa cho ${account.name}.`); },
  } : {
    title: `Khóa tài khoản ${account.name}?`, body: 'Người này bị thoát ra ngay và không đăng nhập được nữa. Những việc đã làm vẫn còn trong nhật ký. Bạn mở khóa lại được.',
    confirmLabel: 'Khóa tài khoản', danger: true,
    action: async () => { await api.updateStaff(account.id, { locked: true }); await load(); notify(`Đã khóa tài khoản ${account.name}.`); },
  });
  const askRole = (account: StaffAccount) => {
    const role = account.role === 'staff' ? 'admin' : 'staff';
    setConfirm({
      title: `Đổi ${account.name} thành ${ROLES[role].label}?`, body: ROLES[role].can, confirmLabel: `Đổi thành ${ROLES[role].label}`,
      action: async () => { await api.updateStaff(account.id, { role }); await load(); notify(`${account.name} giờ là ${ROLES[role].label}.`); },
    });
  };
  const askPassword = (account: StaffAccount) => setConfirm({
    title: `Cấp lại mật khẩu cho ${account.name}?`, body: 'Mật khẩu cũ hết dùng được và người này bị thoát ra. Bạn sẽ nhận một mật khẩu tạm để gửi lại.', confirmLabel: 'Cấp mật khẩu mới',
    action: async () => { const res = await api.resetStaffPassword(account.id); await load(); setHandover({ account: res.staff, password: res.temporaryPassword }); },
  });

  return (
    <div className="space-y-4">
      <PageHead title="Nhân viên" hint="Mỗi người nên có tài khoản riêng, để nhật ký ghi đúng ai đã làm gì.">
        <Button tone="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Thêm nhân viên</Button>
      </PageHead>
      {failed && <EmptyState title="Chưa tải được danh sách nhân viên" action={<Button onClick={load}>Thử lại</Button>} />}
      {!staff && !failed && <Loading />}
      <ul className="space-y-3">
        {(staff || []).map((account) => (
          <li key={account.id} className="rounded-xl border border-[#E1E4EC] bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 text-[14.5px]">
                <p className="flex flex-wrap items-center gap-2">
                  <strong className="font-heading text-[16px]">{account.name}</strong>
                  <Badge tone={account.role === 'admin' ? 'blue' : 'neutral'}>{ROLES[account.role].label}</Badge>
                  {account.locked && <Badge tone="red">Đã khóa</Badge>}
                  {account.mustChangePassword && !account.locked && <Badge tone="amber">Chưa đổi mật khẩu tạm</Badge>}
                  {account.id === currentUserId && <span className="text-[#5C6274]">(bạn)</span>}
                </p>
                <p className="mt-1 break-words text-[#414757]">{account.email} · {account.phone}</p>
                <p className="mt-1 text-[#5C6274]">
                  {account.lastLoginAt ? `Đăng nhập gần nhất ${formatDateVi(account.lastLoginAt)}` : 'Chưa ghi nhận lần đăng nhập nào'} · {account.actionsThisWeek} việc trong 7 ngày qua
                </p>
              </div>
              {account.id !== currentUserId && (
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => askPassword(account)}>Cấp lại mật khẩu</Button>
                  {!account.locked && <Button onClick={() => askRole(account)}>Đổi quyền</Button>}
                  <Button onClick={() => askLock(account)}>{account.locked ? 'Mở khóa' : 'Khóa'}</Button>
                </div>
              )}
            </div>
            {account.recentActions.length > 0 && (
              <details className="mt-3 border-t border-[#EEF0F4] pt-2 text-[14.5px]">
                <summary className="inline-flex min-h-9 cursor-pointer items-center font-semibold text-[#2F45C5]">Việc làm gần đây</summary>
                <ul className="mt-1 space-y-1">
                  {account.recentActions.map((log) => <li key={log.id}><span className="text-[#5C6274]">{formatDateVi(log.createdAt)}</span> · {log.action}: {log.target}</li>)}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
      {creating && <CreateStaff notify={notify} onClose={() => setCreating(false)} onCreated={(account, password) => { setCreating(false); setHandover({ account, password }); load(); }} />}
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
      {handover && <PasswordOnce {...handover} onClose={() => setHandover(null)} />}
    </div>
  );
}
