import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useNavigate } from 'react-router';
import { BigButton } from '../../components/BigButton';
import { MoneyInput } from '../../components/MoneyInput';
import { bn } from '../../i18n/bn';
import { businessDate, formatTaka, type BuyerDto, type ItemDto, type PartyDto } from '@amin/shared';

type Props = { kind: 'sale' | 'purchase' | 'payment' };
export function TradePage({ kind }: Props) {
  useAuth(); const qc = useQueryClient(); const navigate=useNavigate();
  const items = useQuery({ queryKey:['items'], queryFn:()=>apiFetch<ItemDto[]>('/items') });
  const buyers = useQuery({ queryKey:['buyers'], queryFn:()=>apiFetch<BuyerDto[]>('/buyers') });
  const parties = useQuery({ queryKey:['parties'], queryFn:()=>apiFetch<PartyDto[]>('/parties') });
  const [counterparty,setCounterparty]=useState(''); const [paymentParty,setPaymentParty]=useState<'buyer'|'party'>('buyer'); const [itemId,setItemId]=useState(''); const [bags,setBags]=useState(1); const [price,setPrice]=useState(0); const [amount,setAmount]=useState(0); const [paid,setPaid]=useState(0); const [message,setMessage]=useState<string|null>(null);
  const mutation=useMutation({mutationFn:async()=>{
    const date=businessDate();
    if(kind==='sale') return apiFetch('/sales',{method:'POST',body:JSON.stringify({buyerId:counterparty&&counterparty!=='walk_in'?counterparty:null,date,lines:[{itemId,bags,unitPrice:price}],discount:0,delivery:false,deliveryCharge:0,paid,paymentMethod:'cash',advanceUsed:0})});
    if(kind==='purchase') return apiFetch('/purchases',{method:'POST',body:JSON.stringify({partyId:counterparty,date,lines:[{itemId,bags,unitPrice:price}],transport:0,labour:0,transportMethod:'cash',labourMethod:'cash',paid,advanceUsed:0,paymentMethod:'cash'})});
    return apiFetch('/payments',{method:'POST',body:JSON.stringify({counterparty:paymentParty,...(paymentParty==='buyer'?{buyerId:counterparty,direction:'in'}:{partyId:counterparty,direction:'out'}),date,amount,method:'cash'})});
  },onSuccess:(data:unknown)=>{const result=data as {id?:string;due?:number};const due=result.due;setMessage(`সফল হয়েছে। ${due!==undefined?`বাকি: ${formatTaka(due)}`:''}`);qc.invalidateQueries();if(kind==='sale'&&result.id) navigate(`/sales/${result.id}/receipt`);},onError:(e:unknown)=>setMessage(e instanceof Error?e.message:'সেভ করা যায়নি।')});
  const title=kind==='sale'?bn.nav.newSale:kind==='purchase'?bn.nav.newPurchase:bn.nav.payment;
  const list=kind==='purchase'||(kind==='payment'&&paymentParty==='party')?parties.data??[]:buyers.data??[];
  return <div className="space-y-4"><h1 className="text-xl font-bold">{title}</h1>{message&&<div className="rounded-xl bg-emerald-50 p-3">{message}</div>}
    <div className="bg-white rounded-2xl border p-4 space-y-3">
      {kind==='payment'&&<div className="grid grid-cols-2 gap-2"><button type="button" className={`min-h-10 rounded-xl ${paymentParty==='buyer'?'bg-emerald-700 text-white':'border'}`} onClick={()=>{setPaymentParty('buyer');setCounterparty('')}}>ক্রেতার কাছ থেকে</button><button type="button" className={`min-h-10 rounded-xl ${paymentParty==='party'?'bg-sky-700 text-white':'border'}`} onClick={()=>{setPaymentParty('party');setCounterparty('')}}>পার্টিকে</button></div>}
      <select className="w-full min-h-12 rounded-xl border px-3" value={counterparty} onChange={e=>setCounterparty(e.target.value)}><option value="">{kind==='purchase'||(kind==='payment'&&paymentParty==='party')?'পার্টি নির্বাচন করুন':'ক্রেতা নির্বাচন করুন'}</option>{kind==='sale'&&<option value="walk_in">ওয়াক-ইন</option>}{list.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
      {kind!=='payment'&&<><select className="w-full min-h-12 rounded-xl border px-3" value={itemId} onChange={e=>{setItemId(e.target.value);setPrice(items.data?.find(x=>x.id===e.target.value)?.sellPrice??0)}}><option value="">চাল নির্বাচন করুন</option>{(items.data??[]).map(x=><option key={x.id} value={x.id}>{x.brand} ({x.bagKg} কেজি)</option>)}</select><input className="w-full min-h-12 rounded-xl border px-3" type="number" min="1" value={bags} onChange={e=>setBags(Number(e.target.value))}/><MoneyInput label="প্রতি বস্তার দাম" value={price} onChange={setPrice}/><MoneyInput label={kind==='sale'?'এখন পরিশোধ':'পার্টিকে পরিশোধ'} value={paid} onChange={setPaid}/></>}
      {kind==='payment'&&<MoneyInput label="পরিশোধের পরিমাণ" value={amount} onChange={setAmount}/>}<BigButton className="w-full" disabled={mutation.isPending||(!counterparty&&kind!=='sale')||(kind!=='payment'&&!itemId)} onClick={()=>mutation.mutate()}>{mutation.isPending?bn.common.saving:bn.common.save}</BigButton>
    </div></div>;
}
