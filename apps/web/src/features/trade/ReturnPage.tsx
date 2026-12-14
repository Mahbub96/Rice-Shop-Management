import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { businessDate, formatBnDate } from '@amin/shared';
import { Link } from 'react-router';
import { apiFetch } from '../../api/client';
import { parseBagsInput, parseTakaInputToPaisa } from '../../components/inputParsers';

type Buyer = { id: string; name: string };
type Sale = { id: string; receiptNo: string | null; date: string };
type Item = { itemId: string; brand: string; bagKg: number; bags: number; unitPrice: number };
const decimal = new Intl.NumberFormat('bn-BD', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const currency = (paisa: number) => decimal.format(paisa / 100) + ' টাকা';

function parseReturnValue(text: string) {
  if (!text.trim()) return null;
  try {
    return parseTakaInputToPaisa(text);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function ReturnPage() {
  const cache = useQueryClient();
  const [buyerId, setBuyerId] = useState('');
  const [saleId, setSaleId] = useState('');
  const [itemId, setItemId] = useState('');
  const [bagsText, setBagsText] = useState('1');
  const [valueText, setValueText] = useState('');
  const buyers = useQuery({ queryKey: ['buyers'], queryFn: () => apiFetch<Buyer[]>('/buyers') });
  const sales = useQuery({
    queryKey: ['buyer-sales', buyerId],
    queryFn: () => apiFetch<Sale[]>('/buyers/' + buyerId + '/sales'),
    enabled: Boolean(buyerId),
  });
  const receipt = useQuery({
    queryKey: ['return-source', saleId],
    queryFn: () => apiFetch<{ lines: Item[] }>('/sales/' + saleId + '/receipt'),
    enabled: Boolean(saleId),
  });
  const items = new Map<string, Item>();
  for (const line of receipt.data?.lines ?? []) {
    const prior = items.get(line.itemId);
    // A sale can include the same item at different prices. In that case enter the return value explicitly.
    items.set(line.itemId, {
      ...line,
      bags: line.bags + (prior?.bags ?? 0),
      unitPrice: prior && prior.unitPrice !== line.unitPrice ? -1 : line.unitPrice,
    });
  }
  const item = items.get(itemId);
  const bags = parseBagsInput(bagsText);
  const unitValue = parseReturnValue(valueText);
  const quantityValid = item && bags !== null && bags >= 1 && bags <= item.bags;
  const valueValid = unitValue !== null && Number.isSafeInteger(unitValue) && unitValue >= 0;
  const total = quantityValid && valueValid ? bags * unitValue : null;
  const date = businessDate();
  const sale = sales.data?.find((entry) => entry.id === saleId);
  const receipts = sales.data?.filter((entry) => entry.receiptNo) ?? [];

  const save = useMutation({
    mutationFn: (values: { itemId: string; bags: number; unitValue: number }) =>
      apiFetch('/returns', {
        method: 'POST',
        body: JSON.stringify({
          type: 'from_buyer',
          buyerId,
          saleId,
          date,
          settlement: 'reduce_due',
          lines: [values],
          note: 'ক্রেতার ফেরত',
        }),
      }),
    onSuccess: () => {
      setItemId('');
      setBagsText('1');
      setValueText('');
      void cache.invalidateQueries({ queryKey: ['stock'] });
      void cache.invalidateQueries({ queryKey: ['dues'] });
      void cache.invalidateQueries({ queryKey: ['summary'] });
      void cache.invalidateQueries({ queryKey: ['profit'] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      buyerId &&
      saleId &&
      item &&
      bags !== null &&
      unitValue !== null &&
      total !== null &&
      Number.isSafeInteger(total) &&
      !save.isPending
    ) {
      save.mutate({ itemId, bags, unitValue });
    }
  }

  const error = buyers.error ?? sales.error ?? receipt.error ?? save.error;
  return (
    <section className="return-workspace">
      <div className="page-heading">
        <h1>মাল ফেরত</h1>
        <p>ক্রেতার মূল বিক্রি থেকে চাল বেছে ফেরত নথিভুক্ত করুন।</p>
      </div>

      <form className="return-grid" onSubmit={submit}>
        <div className="return-form">
          <fieldset disabled={save.isPending}>
            <legend>মূল বিক্রি</legend>
            <div className="return-fields">
              <label>
                ক্রেতা
                <select
                  value={buyerId}
                  disabled={buyers.isPending || buyers.isError}
                  onChange={(event) => {
                    setBuyerId(event.target.value);
                    setSaleId('');
                    setItemId('');
                    setValueText('');
                    save.reset();
                  }}
                >
                  <option value="">
                    {buyers.isPending ? 'ক্রেতার তালিকা আসছে…' : 'ক্রেতা নির্বাচন করুন'}
                  </option>
                  {buyers.data?.map((buyer) => (
                    <option key={buyer.id} value={buyer.id}>
                      {buyer.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                রশিদ
                <select
                  value={saleId}
                  disabled={!buyerId || !receipts.length}
                  onChange={(event) => {
                    setSaleId(event.target.value);
                    setItemId('');
                    setValueText('');
                    save.reset();
                  }}
                >
                  <option value="">
                    {sales.isFetching ? 'রশিদ খোঁজা হচ্ছে…' : 'মূল রশিদ নির্বাচন করুন'}
                  </option>
                  {receipts.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.receiptNo} · {formatBnDate(entry.date.slice(0, 10))}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {buyerId && sales.isSuccess && receipts.length === 0 && (
              <p className="field-help">এই ক্রেতার কোনো বিক্রির রশিদ পাওয়া যায়নি।</p>
            )}
            {sale && (
              <Link className="return-receipt-link" to={'/sales/' + sale.id + '/receipt'}>
                মূল রশিদ দেখুন
              </Link>
            )}
          </fieldset>

          <fieldset disabled={save.isPending}>
            <legend>ফেরতের বিবরণ</legend>
            <label>
              চালের ধরন
              <select
                value={itemId}
                disabled={!receipt.data || !items.size}
                onChange={(event) => {
                  const selected = items.get(event.target.value);
                  setItemId(event.target.value);
                  setBagsText('1');
                  save.reset();
                  setValueText(
                    selected && selected.unitPrice >= 0
                      ? (selected.unitPrice / 100).toFixed(2)
                      : '',
                  );
                }}
              >
                <option value="">
                  {receipt.isFetching ? 'চালের তালিকা আসছে…' : 'চাল নির্বাচন করুন'}
                </option>
                {[...items.values()].map((entry) => (
                  <option key={entry.itemId} value={entry.itemId}>
                    {entry.brand} · {entry.bagKg} কেজি
                  </option>
                ))}
              </select>
            </label>
            <div className="return-fields">
              <label>
                বস্তার সংখ্যা
                <input
                  inputMode="numeric"
                  value={bagsText}
                  disabled={!item}
                  onChange={(event) => setBagsText(event.target.value)}
                  aria-invalid={Boolean(item && !quantityValid)}
                />
              </label>
              <label>
                ফেরত মূল্য (প্রতি বস্তা, টাকা)
                <input
                  inputMode="decimal"
                  value={valueText}
                  disabled={!item}
                  onChange={(event) => setValueText(event.target.value)}
                  aria-invalid={Boolean(item && valueText && !valueValid)}
                />
              </label>
            </div>
            {item && (
              <p className="field-help">
                মূল বিক্রিতে {new Intl.NumberFormat('bn-BD').format(item.bags)} বস্তা ছিল।
              </p>
            )}
            {item && !quantityValid && (
              <p className="return-error">মূল বিক্রির মধ্যে পূর্ণ বস্তার সংখ্যা লিখুন।</p>
            )}
            {item && valueText && !valueValid && (
              <p className="return-error">টাকায় সঠিক মূল্য লিখুন।</p>
            )}
          </fieldset>
          {error && (
            <p role="alert" className="return-error">
              {error.message}
              {buyers.isError && (
                <button type="button" onClick={() => void buyers.refetch()}>
                  আবার চেষ্টা করুন
                </button>
              )}
              {sales.isError && (
                <button type="button" onClick={() => void sales.refetch()}>
                  আবার চেষ্টা করুন
                </button>
              )}
              {receipt.isError && (
                <button type="button" onClick={() => void receipt.refetch()}>
                  আবার চেষ্টা করুন
                </button>
              )}
            </p>
          )}
          {save.isSuccess && (
            <p role="status" className="return-success">
              ফেরত সেভ হয়েছে।
            </p>
          )}
        </div>

        <aside className="return-review">
          <h2>ফেরতের সারাংশ</h2>
          <dl>
            <div>
              <dt>তারিখ</dt>
              <dd>{formatBnDate(date)}</dd>
            </div>
            <div>
              <dt>সমন্বয়</dt>
              <dd>ক্রেতার বাকি থেকে বাদ</dd>
            </div>
            <div className="return-total">
              <dt>মোট ফেরত মূল্য</dt>
              <dd>{total === null ? '—' : currency(total)}</dd>
            </div>
          </dl>
          <button
            className="shop-primary"
            type="submit"
            disabled={total === null || !Number.isSafeInteger(total) || save.isPending}
          >
            {save.isPending ? 'সেভ হচ্ছে…' : 'ফেরত সেভ করুন'}
          </button>
        </aside>
      </form>
    </section>
  );
}
