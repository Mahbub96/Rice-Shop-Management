import { useEffect, useState } from 'react';
import { formatTaka, paisaToTaka, toBnDigits, type Paisa } from '@amin/shared';
import { bn } from '../i18n/bn';
import { parseTakaInputToPaisa } from './inputParsers';

interface MoneyInputProps {
  label: string;
  value: Paisa;
  onChange: (paisa: Paisa) => void;
  disabled?: boolean;
  error?: string;
}

export function MoneyInput({ label, value, onChange, disabled, error }: MoneyInputProps) {
  const [text, setText] = useState(() => (value ? String(Math.round(paisaToTaka(value))) : ''));

  useEffect(() => {
    const parsed = parseTakaInputToPaisa(text);
    if (parsed !== value) {
      setText(value ? String(Math.round(paisaToTaka(value))) : '');
    }
  }, [value]);

  function handleChange(next: string) {
    setText(next);
    const paisa = parseTakaInputToPaisa(next);
    if (paisa !== null) {
      onChange(paisa);
    }
  }

  return (
    <label className="block space-y-1">
      <span className="block text-sm font-semibold text-stone-700">{label}</span>
      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          value={text}
          disabled={disabled}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={toBnDigits('0')}
          className="w-full min-h-12 px-3.5 py-2.5 pr-16 rounded-xl border border-stone-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-stone-100"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-stone-500">
          {bn.common.taka}
        </span>
      </div>
      {value > 0 && <p className="text-xs text-stone-500">{formatTaka(value)}</p>}
      {error && <p className="text-xs text-rose-700">{error}</p>}
    </label>
  );
}
