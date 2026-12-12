export function FeedbackBanner({
  kind,
  message,
}: {
  kind: 'success' | 'error';
  message: string | null;
}) {
  if (!message) return null;
  const styles =
    kind === 'success'
      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
      : 'bg-rose-50 border-rose-300 text-rose-900';

  return (
    <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${styles}`} role="alert">
      {message}
    </div>
  );
}
