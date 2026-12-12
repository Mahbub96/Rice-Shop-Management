import { bn } from '../i18n/bn';
import { BigButton } from './BigButton';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  summary: string;
  confirmLabel?: string;
  busy?: boolean;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  summary,
  confirmLabel = bn.common.confirm,
  busy = false,
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <h2 className="text-lg font-bold text-stone-900">{title}</h2>
        <p className="text-base text-stone-700 bg-stone-50 border border-stone-200 rounded-xl p-3">
          {summary}
        </p>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <BigButton type="button" tone="neutral" onClick={onCancel} disabled={busy}>
            {bn.common.cancel}
          </BigButton>
          <BigButton type="button" tone={tone} onClick={onConfirm} disabled={busy}>
            {busy ? bn.common.saving : confirmLabel}
          </BigButton>
        </div>
      </div>
    </div>
  );
}
