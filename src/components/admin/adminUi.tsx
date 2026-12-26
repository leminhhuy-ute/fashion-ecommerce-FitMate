import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';
import { useDismiss } from '../../lib/useDismiss';

export type Notify = (msg: string, tone?: 'success' | 'info' | 'warning') => void;

export const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/** Matches "ao so mi" with "Áo Sơ Mi", so staff can search without typing accents. */
export const foldText = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

/** Each typed word must start a word of the text; codes and phone numbers match anywhere, so the last digits are enough. */
export function matchesSearch(text: string, words: string[]) {
  const hay = ` ${foldText(text).replace(/[-_/,.]+/g, ' ')} ${foldText(text)}`;
  return words.every((word) => hay.includes(/\d/.test(word) ? word : ` ${word}`));
}
export const searchWords = (query: string) => foldText(query).split(/\s+/).filter(Boolean);

export const inputClass =
  'h-11 w-full rounded-lg border border-[#CDD2DD] bg-white px-3 text-[15px] text-[#141722] placeholder:text-[#7A8194] focus:border-[#2F45C5] focus:outline-none focus:ring-2 focus:ring-[#2F45C5]/20 disabled:bg-[#F3F4F6] disabled:text-[#7A8194]';

const buttonTones = {
  primary: 'bg-[#2F45C5] text-white hover:bg-[#2336A3]',
  secondary: 'border border-[#CDD2DD] bg-white text-[#141722] hover:border-[#141722]',
  quiet: 'text-[#2F45C5] hover:bg-[#EEF1FC]',
  danger: 'bg-[#B42318] text-white hover:bg-[#912018]',
};

export function buttonClass(tone: keyof typeof buttonTones = 'secondary', extra = '') {
  return `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-[14.5px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-10 ${buttonTones[tone]} ${extra}`;
}

export function Button({
  tone = 'secondary',
  busy,
  className = '',
  children,
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof buttonTones; busy?: boolean }) {
  return (
    <button type="button" disabled={disabled || busy} className={buttonClass(tone, className)} {...rest}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function PageHead({ title, hint, children }: { title: string; hint?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 sm:flex-1">
        <h1 className="font-heading text-[24px] font-bold leading-tight text-[#141722]">{title}</h1>
        {hint && <p className="mt-1 max-w-[65ch] text-[14.5px] text-[#5C6274]">{hint}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Panel({ title, hint, action, children, className = '' }: {
  title?: string;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-[#E1E4EC] bg-white p-4 sm:p-5 ${className}`}>
      {title && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-[17px] font-bold text-[#141722]">{title}</h2>
            {hint && <p className="mt-0.5 max-w-[70ch] text-[13.5px] text-[#5C6274]">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const badgeTones = {
  neutral: 'bg-[#EEF0F4] text-[#414757]',
  blue: 'bg-[#E8ECFB] text-[#2336A3]',
  amber: 'bg-[#FEF0C7] text-[#7A3E06]',
  green: 'bg-[#DDF5E6] text-[#0B5B33]',
  red: 'bg-[#FDE4E1] text-[#912018]',
};
export type BadgeTone = keyof typeof badgeTones;

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-semibold ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#CDD2DD] bg-white px-5 py-10 text-center">
      <p className="font-heading text-[16px] font-bold text-[#141722]">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[52ch] text-[14.5px] text-[#5C6274]">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, hint, error, children }: {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}) {
  const id = useId();
  const note = error || hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[14px] font-semibold text-[#141722]">{label}</label>
      {children({ id, 'aria-describedby': note ? `${id}-note` : undefined, 'aria-invalid': error ? true : undefined })}
      {note && (
        <p id={`${id}-note`} className={`mt-1 text-[13px] ${error ? 'font-semibold text-[#B42318]' : 'text-[#5C6274]'}`}>{note}</p>
      )}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:max-w-[360px]">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#5C6274]" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${inputClass} pl-10`}
      />
    </div>
  );
}

/** Filter row. Each option shows how many items it holds, so nobody has to open it to find out. */
export function FilterTabs<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: Array<{ key: T; label: string; count?: number }>;
  onChange: (key: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((option) => {
        const active = option.key === value;
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.key)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[14px] font-semibold transition-colors cursor-pointer lg:min-h-9 ${
              active ? 'border-[#141722] bg-[#141722] text-white' : 'border-[#D9DDE6] bg-white text-[#414757] hover:border-[#141722]'
            }`}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={`price-num text-[13px] ${active ? 'text-white/80' : 'text-[#5C6274]'}`}>{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-center gap-3 text-[14px] font-semibold text-[#414757]">
      <Button aria-label="Trang trước" disabled={page <= 1} onClick={() => onChange(page - 1)} className="px-3">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      Trang {page} / {pages}
      <Button aria-label="Trang sau" disabled={page >= pages} onClick={() => onChange(page + 1)} className="px-3">
        <ChevronRight className="h-4 w-4" />
      </Button>
    </nav>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, wide, locked }: {
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
  /** Clicking outside does not close it: for forms where a stray click would lose typed text. */
  locked?: boolean;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useDismiss(true, onClose);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const node = panel.current;
    if (node && !node.contains(document.activeElement)) node.focus();
    return () => before?.focus?.();
  }, []);

  const keepFocusInside = (event: React.KeyboardEvent) => {
    if (event.key !== 'Tab' || !panel.current) return;
    const stops = Array.from(
      panel.current.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')
    ).filter((node) => node.offsetParent !== null);
    if (!stops.length) return;
    const last = stops[stops.length - 1];
    if (event.shiftKey && (document.activeElement === stops[0] || document.activeElement === panel.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      stops[0].focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" onKeyDown={keepFocusInside}>
      <div className="absolute inset-0 bg-[#141722]/55" onClick={locked ? undefined : onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl outline-none sm:rounded-2xl ${wide ? 'sm:max-w-[760px]' : 'sm:max-w-[520px]'}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E8EF] px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-heading text-[18px] font-bold leading-snug text-[#141722]">{title}</h2>
            {subtitle && <div className="mt-0.5 text-[14px] text-[#5C6274]">{subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#5C6274] hover:bg-[#F1F3F7] hover:text-[#141722] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-[#E6E8EF] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export interface ConfirmRequest {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Asks for a short written reason; the action receives it. */
  reasonLabel?: string;
  /** Fills the reason in advance; the person can still change it. */
  reasonDraft?: string;
  action: (reason: string) => Promise<void>;
}

/** One dialog for every step that is hard to take back. It says what will happen before it happens. */
export function ConfirmDialog({ request, onClose, notify }: { request: ConfirmRequest; onClose: () => void; notify: Notify }) {
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState(request.reasonDraft || '');
  const missingReason = Boolean(request.reasonLabel) && reason.trim().length < 5;
  const run = async () => {
    setBusy(true);
    try {
      await request.action(reason.trim());
      onClose();
    } catch (error) {
      notify(errorText(error, 'Chưa thực hiện được. Vui lòng thử lại.'), 'warning');
      setBusy(false);
    }
  };
  return (
    <Modal
      title={request.title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Quay lại</Button>
          <Button tone={request.danger ? 'danger' : 'primary'} busy={busy} disabled={missingReason} onClick={run}>
            {request.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3 text-[15px] leading-relaxed text-[#2B3040]">
        {request.danger && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B42318]" aria-hidden />}
        <div>{request.body}</div>
      </div>
      {request.reasonLabel && (
        <div className="mt-4">
          <Field label={request.reasonLabel}>
            {(props) => (
              <textarea
                {...props}
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={`${inputClass} h-auto py-2`}
              />
            )}
          </Field>
        </div>
      )}
    </Modal>
  );
}

export function Loading({ label = 'Đang tải...' }: { label?: string }) {
  return (
    <p role="status" className="flex items-center justify-center gap-2 py-16 text-[15px] text-[#5C6274]">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> {label}
    </p>
  );
}

export const usePaged = <T,>(items: T[], size: number, resetKey: string) => {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages);
  return { page: current, pages, setPage, visible: items.slice((current - 1) * size, current * size) };
};
