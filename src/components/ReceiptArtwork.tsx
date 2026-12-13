import React from 'react';
import { CheckCircle2, Receipt, ShieldCheck } from 'lucide-react';

export const ThermalReceiptPreview: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div className={`bg-white border border-slate-200 rounded-xl font-mono text-slate-800 ${compact ? 'p-3 text-[11px]' : 'p-4 text-xs'}`}>
    <div className="text-center border-b border-dashed border-slate-300 pb-2 mb-2">
      <div className="flex items-center justify-center gap-1.5 font-sans font-bold text-slate-900">
        <Receipt className="w-3.5 h-3.5 text-[#5E60CE]" />
        <span>MEDAN SELERA SRI SERDANG</span>
      </div>
      <p className="text-[10px] text-slate-500 mt-0.5">Gerai No. 04 · 43400 Serdang, Selangor</p>
      <p className="text-[10px] text-slate-400">28/11/2026 19:38 · Inv #SS-9042</p>
    </div>
    <div className="space-y-1">
      <div className="flex justify-between">
        <span>1x ayam gepuk</span>
        <span className="tabular-nums">RM12.00</span>
      </div>
      <div className="flex justify-between">
        <span>1x teh ais</span>
        <span className="tabular-nums">RM3.00</span>
      </div>
      <div className="flex justify-between">
        <span>1x nasi ayam</span>
        <span className="tabular-nums">RM6.00</span>
      </div>
      <div className="flex justify-between">
        <span>1x teh o ais</span>
        <span className="tabular-nums">RM2.00</span>
      </div>
    </div>
    <div className="border-t border-dashed border-slate-300 mt-2 pt-2 flex justify-between font-bold text-slate-900">
      <span>TOTAL</span>
      <span className="tabular-nums">RM23.00</span>
    </div>
  </div>
);

export const BankTransferSlipPreview: React.FC<{
  amount: number;
  senderName?: string;
  recipientName?: string;
  dateLabel?: string;
  compact?: boolean;
}> = ({
  amount,
  senderName = 'MUHAMMAD NAUFAL',
  recipientName = 'AWANG AIZUL ZUHAIRI',
  dateLabel = '29 Nov 2026, 12:42 PM',
  compact = false,
}) => (
  <div className={`bg-slate-50 border border-slate-200 rounded-xl text-slate-800 ${compact ? 'p-3 text-[11px]' : 'p-4 text-xs'}`}>
    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200">
      <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        <span>DuitNow Transfer Successful</span>
      </div>
      <span className="font-mono text-[10px] text-slate-400">REF #DN88341</span>
    </div>
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <span className="text-slate-500">Amount</span>
        <span className="font-bold text-slate-900 tabular-nums">RM{amount.toFixed(2)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-500">From</span>
        <span className="font-medium text-slate-800">{senderName}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-500">Recipient</span>
        <span className="font-medium text-slate-800">{recipientName}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-500">Date & Time</span>
        <span className="text-slate-700 tabular-nums">{dateLabel}</span>
      </div>
    </div>
    <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center gap-1.5 text-[10px] text-slate-500">
      <ShieldCheck className="w-3.5 h-3.5 text-[#5E60CE]" />
      <span>External transfer screenshot · Stored in Cloud Storage</span>
    </div>
  </div>
);
