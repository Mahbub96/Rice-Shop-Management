import { useEffect, useState } from 'react';
import { toBnDigits } from '@amin/shared';
import { bn } from '../i18n/bn';
import { parseBagsInput } from './inputParsers';

interface BagInputProps {
  label: string;
  value: number;
  onChange: (bags: number) => void;
  disabled?: boolean;
  error?: string;
}

export function BagInput({ label, value, onChange, disabled, error }: BagInputProps) {
  const [text, setText] = useState(() => (value ? String(value) : ''));

  useEffect(() => {
    const parsed = parseBagsInput(text);
    if (parsed !== value) {
      setText(value ? String(value) : '');
    }
  }, [value]);

  function handleChange(next: string) {
    setText(next);
    const bags = parseBagsInput(next);
    if (bags !== null) {
      onChange(bags);
    }
  }

  return (
    <label className="block space-y-1">
      <span className="block text-sm font-semibold text-stone-700">{label}</span>
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          value={text}
          disabled={disabled}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={toBnDigits('0')}
          className="w-full min-h-12 px-3.5 py-2.5 pr-16 rounded-xl border border-stone-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-stone-100"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-stone-500">
          {bn.common.bag}
        </span>
      </div>
      {error && <p className="text-xs text-rose-700">{error}</p>}
    </label>
  );
}
