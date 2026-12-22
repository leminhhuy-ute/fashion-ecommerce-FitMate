import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { plainText } from '../../lib/deliveryAreas';

export interface SearchOption {
  value: string;
  label: string;
  hint?: string;
  badge?: string;
}

interface Props {
  id: string;
  label: string;
  value: string;
  options: SearchOption[];
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: string) => void;
}

/** Text field that filters a long list; accents are optional and the hint is searchable too. */
export function SearchSelect({ id, label, value, options, placeholder, disabled, invalid, onChange }: Props) {
  const listId = useId();
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const open = query !== null;
  const selected = options.find((option) => option.value === value);

  const matches = useMemo(() => {
    const words = plainText(query || '').split(' ').filter(Boolean);
    if (!words.length) return options;
    return options.filter((option) => {
      const text = ` ${plainText(`${option.label} ${option.hint || ''}`)}`;
      // Numbers must match whole, otherwise "quận 1" would also list Quận 10, 11 and 12
      return words.every((word) => (/^\d+$/.test(word) ? `${text} `.includes(` ${word} `) : text.includes(` ${word}`)));
    });
  }, [options, query]);

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const start = () => {
    if (open || disabled) return;
    setQuery('');
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
  };
  const choose = (option?: SearchOption) => {
    if (!option) return;
    setQuery(null);
    if (option.value !== value) onChange(option.value);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return start();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((index) => Math.min(matches.length - 1, Math.max(0, index + step)));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (open) choose(matches[active]);
      else start();
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setQuery(null);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="block text-sm font-bold">{label}</label>
      <div className="relative mt-1">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && matches[active] ? `${listId}-${active}` : undefined}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          disabled={disabled}
          value={query ?? selected?.label ?? ''}
          placeholder={open && selected ? selected.label : placeholder}
          onFocus={start}
          onClick={start}
          onBlur={() => setQuery(null)}
          onChange={(event) => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          className={`h-12 w-full rounded-xl border bg-white pl-3 pr-9 text-base disabled:bg-[#F4F5F7] ${
            invalid ? 'border-red-500' : 'border-[#D1D5DB]'
          }`}
        />
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#596070]" />
      </div>
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          // Keeps focus in the field, so a tap selects before the blur closes the list
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-[#D1D5DB] bg-white py-1 shadow-lg"
        >
          {matches.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={option.value === value}
              onClick={() => choose(option)}
              onMouseMove={() => setActive(index)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-sm ${
                index === active ? 'bg-[#EEF3FF]' : ''
              }`}
            >
              <span>
                <span className={option.value === value ? 'font-bold' : ''}>{option.label}</span>
                {option.hint && <span className="block text-xs text-[#596070]">{option.hint}</span>}
              </span>
              {option.badge && <span className="shrink-0 text-xs font-semibold text-[#15803D]">{option.badge}</span>}
            </li>
          ))}
          {!matches.length && <li className="px-3 py-3 text-sm text-[#596070]">Không tìm thấy. Thử gõ tên khác.</li>}
        </ul>
      )}
    </div>
  );
}
