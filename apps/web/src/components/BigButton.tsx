import type { ButtonHTMLAttributes } from 'react';

interface BigButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'primary' | 'secondary' | 'danger' | 'neutral';
}

const TONES = {
  primary: 'bg-emerald-700 hover:bg-emerald-800 text-white',
  secondary: 'bg-sky-700 hover:bg-sky-800 text-white',
  danger: 'bg-rose-700 hover:bg-rose-800 text-white',
  neutral: 'bg-stone-200 hover:bg-stone-300 text-stone-900',
};

export function BigButton({ tone = 'primary', className = '', children, ...rest }: BigButtonProps) {
  return (
    <button
      {...rest}
      className={`min-h-12 px-5 py-3 rounded-xl font-bold text-base transition disabled:opacity-50 disabled:cursor-not-allowed ${TONES[tone]} ${className}`}
    >
      {children}
    </button>
  );
}
