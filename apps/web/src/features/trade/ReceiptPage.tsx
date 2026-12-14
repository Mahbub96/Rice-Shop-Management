import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router';
import { apiFetch } from '../../api/client';
import { formatTaka, formatBnDate } from '@amin/shared';
type ReceiptLine={brand:string;bags:number;amount:number};
type Receipt={receiptNo:string;date:string;buyer:{name:string}|null;lines:ReceiptLine[];total:number;paid:number;due:number;previousDue:number};
export function ReceiptPage() {
  const { id } = useParams();
  const q=useQuery({queryKey:['receipt',id],queryFn:()=>apiFetch<Receipt>(`/sales/${id}/receipt`),enabled:Boolean(id)});
  if(q.isLoading) return <p>লোড হচ্ছে...</p>;
  if(!q.data) return <p>রশিদ পাওয়া যায়নি।</p>;
  const r=q.data;
  return <div className="receipt bg-white p-4 max-w-md mx-auto text-sm"><div className="text-center font-bold text-lg">আমিন ট্রেডার্স</div><div className="text-center">রশিদ নং {r.receiptNo}</div><div className="text-center mb-3">{formatBnDate(r.date)}</div><div>ক্রেতা: {r.buyer?.name??'ওয়াক-ইন'}</div><div className="border-t border-b my-2 py-2 space-y-1">{r.lines.map(l=><div key={l.brand} className="flex justify-between"><span>{l.brand} × {l.bags}</span><span>{formatTaka(l.amount)}</span></div>)}</div><div className="flex justify-between">আগের বাকি <b>{formatTaka(r.previousDue)}</b></div><div className="flex justify-between">এই বিক্রি <b>{formatTaka(r.total)}</b></div><div className="flex justify-between">পরিশোধ <b>{formatTaka(r.paid)}</b></div><div className="flex justify-between">এই বিক্রির বাকি <b>{formatTaka(r.due)}</b></div><button className="print:hidden mt-4 w-full rounded-xl bg-emerald-700 text-white p-3" onClick={()=>window.print()}>রশিদ প্রিন্ট করুন</button><Link className="print:hidden block text-center mt-3 underline" to="/">মূল পাতায় যান</Link></div>;
}
