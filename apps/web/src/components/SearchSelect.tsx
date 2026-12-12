import { useMemo, useState } from 'react';
import { bn } from '../i18n/bn';

export interface SearchOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface SearchSelectProps {
  label: string;
  options: SearchOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
}

export function SearchSelect({
  label,
  options,
  value,
  onChange,
  placeholder = bn.common.search,
}: SearchSelectProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selected = options.find((o) => o.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 20);
    return options
      .filter(
        (o) =>
          o.label.toLowerCase().includes(q) || (o.sublabel?.toLowerCase().includes(q) ?? false),
      )
      .slice(0, 20);
  }, [options, query]);

  return (
    <div className="relative space-y-1">
      <span className="block text-sm font-semibold text-stone-700">{label}</span>
      <input
        type="text"
        value={open ? query : (selected?.label ?? query)}
        onFocus={() => {
          setOpen(true);
          setQuery('');
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-emerald-600"
      />
      {open && (
        <div className="absolute z-30 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-stone-200 rounded-xl shadow-lg">
          {filtered.length === 0 ? (
            <div className="px-4 py-3 text-sm text-stone-500">{bn.common.noData}</div>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onMouseDown={() => {
                  onChange(opt.id);
                  setQuery(opt.label);
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-3 hover:bg-emerald-50 border-b border-stone-100 last:border-b-0 flex items-center justify-between"
              >
                <span className="font-medium text-stone-900">{opt.label}</span>
                {opt.sublabel && <span className="text-xs text-stone-500">{opt.sublabel}</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
