import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PRINT_SIZES,
  updateSettingsSchema,
  type PrintSize,
  type SettingsDto,
} from '@amin/shared';
import { apiFetch, ApiClientError } from '../../api/client';
import { BigButton } from '../../components/BigButton';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FeedbackBanner } from '../../components/FeedbackBanner';
import { MoneyInput } from '../../components/MoneyInput';
import { bn } from '../../i18n/bn';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiFetch<SettingsDto>('/settings'),
  });

  const [shopName, setShopName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [staffDiscountLimit, setStaffDiscountLimit] = useState(0);
  const [defaultPrint, setDefaultPrint] = useState<PrintSize>('receipt80');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (settingsQuery.data) {
      setShopName(settingsQuery.data.shopName);
      setAddress(settingsQuery.data.address ?? '');
      setPhone(settingsQuery.data.phone ?? '');
      setStaffDiscountLimit(settingsQuery.data.staffDiscountLimit);
      setDefaultPrint(settingsQuery.data.defaultPrint);
    }
  }, [settingsQuery.data]);

  const mutation = useMutation({
    mutationFn: (payload: unknown) =>
      apiFetch<SettingsDto>('/settings', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings'], updated);
      setConfirmOpen(false);
      setSuccess(bn.common.saved);
      setError(null);
    },
    onError: (err) => {
      setConfirmOpen(false);
      setError(err instanceof ApiClientError ? err.message : 'সেটিংস সেভ করা যায়নি।');
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = updateSettingsSchema.safeParse({
      shopName,
      address,
      phone,
      staffDiscountLimit,
      defaultPrint,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'তথ্য ঠিকভাবে লিখুন।');
      return;
    }
    setConfirmOpen(true);
  }

  function confirmSave() {
    const parsed = updateSettingsSchema.parse({
      shopName,
      address,
      phone,
      staffDiscountLimit,
      defaultPrint,
    });
    mutation.mutate(parsed);
  }

  if (settingsQuery.isLoading) {
    return <p className="text-stone-600">{bn.common.loading}</p>;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{bn.settings.title}</h1>

      <FeedbackBanner kind="error" message={error} />
      <FeedbackBanner kind="success" message={success} />

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-sm"
      >
        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">{bn.settings.shopName}</span>
          <input
            type="text"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
          />
        </label>

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">{bn.settings.phone}</span>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="০১৭XXXXXXXX"
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
          />
        </label>

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">{bn.settings.address}</span>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
          />
        </label>

        <MoneyInput
          label={bn.settings.staffDiscountLimit}
          value={staffDiscountLimit}
          onChange={setStaffDiscountLimit}
        />

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">
            {bn.settings.defaultPrint}
          </span>
          <select
            value={defaultPrint}
            onChange={(e) => setDefaultPrint(e.target.value as PrintSize)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base"
          >
            {PRINT_SIZES.map((size) => (
              <option key={size} value={size}>
                {bn.settings.printOptions[size]}
              </option>
            ))}
          </select>
        </label>

        <BigButton type="submit" className="w-full">
          {bn.common.save}
        </BigButton>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title={bn.settings.title}
        summary={bn.settings.confirmSave}
        busy={mutation.isPending}
        onConfirm={confirmSave}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
