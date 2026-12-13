import React, { useState } from 'react';
import { Check, CheckCircle2 } from 'lucide-react';
import { Bill, Group, UserAccount } from '../../types/splitmate';
import { SubScreenHeader } from '../PhoneFrame';

interface UC04ClaimBillItemScreenProps {
  debtor: UserAccount;
  groups: Group[];
  bills: Bill[];
  accounts: UserAccount[];
  onSubmitClaim: (billId: string, debtorId: string, selectedItemIds: string[]) => void;
}

export const UC04ClaimBillItemScreen: React.FC<UC04ClaimBillItemScreenProps> = ({
  debtor,
  groups,
  bills,
  accounts,
  onSubmitClaim,
}) => {
  const debtorBills = bills.filter((b) => {
    const grp = groups.find((g) => g.id === b.groupId);
    return grp && grp.isActive && grp.memberIds.includes(debtor.id);
  });

  const [selectedBillId, setSelectedBillId] = useState(debtorBills[0]?.id || bills[0]?.id || '');
  const activeBill = debtorBills.find((b) => b.id === selectedBillId) || debtorBills[0];

  const [checkedIds, setCheckedIds] = useState<string[]>(() =>
    activeBill ? activeBill.items.filter((i) => i.assignedTo.includes(debtor.id)).map((i) => i.id) : []
  );
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const handleBillSwitch = (billId: string) => {
    setSelectedBillId(billId);
    const nextBill = debtorBills.find((b) => b.id === billId);
    setCheckedIds(nextBill ? nextBill.items.filter((i) => i.assignedTo.includes(debtor.id)).map((i) => i.id) : []);
    setSubmittedNotice(null);
  };

  const toggleItem = (itemId: string) => {
    setSubmittedNotice(null);
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  if (!activeBill) {
    return (
      <div className="flex-1 flex flex-col bg-white">
        <SubScreenHeader title="Claim Items" />
        <div className="p-6 text-center text-xs text-slate-500">No active bills found for {debtor.username}.</div>
      </div>
    );
  }

  // Calculate accurate 2-decimal share (NFR-QUA-03)
  const calculatedTotal = activeBill.items.reduce((sum, item) => {
    if (!checkedIds.includes(item.id)) return sum;
    const otherClaimers = item.assignedTo.filter((id) => id !== debtor.id);
    const splitCount = otherClaimers.length + 1;
    return sum + Number((item.itemPrice / splitCount).toFixed(2));
  }, 0);

  const handleClaim = () => {
    onSubmitClaim(activeBill.id, debtor.id, checkedIds);
    setSubmittedNotice(
      `Claim validated for ${debtor.username}. Total share updated to RM${calculatedTotal.toFixed(2)}.`
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      <SubScreenHeader
        title="Claim Items"
        rightAction={
          <span className="text-xs font-semibold text-emerald-700 px-2">{debtor.username}</span>
        }
      />

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          {debtorBills.length > 1 && (
            <select
              value={activeBill.id}
              onChange={(e) => handleBillSwitch(e.target.value)}
              className="w-full h-10 px-3 text-xs font-medium bg-slate-100 border border-slate-200 rounded-xl text-slate-800"
            >
              {debtorBills.map((b) => {
                const grp = groups.find((g) => g.id === b.groupId);
                return (
                  <option key={b.id} value={b.id}>
                    {b.title} · {grp?.groupName}
                  </option>
                );
              })}
            </select>
          )}

          <p className="text-xs text-slate-500">Select the items you are responsible for</p>

          {/* Item Checklist matching Figure 5 */}
          <div className="space-y-2.5">
            {activeBill.items.map((item) => {
              const isChecked = checkedIds.includes(item.id);
              const otherClaimers = item.assignedTo
                .filter((id) => id !== debtor.id)
                .map((id) => accounts.find((a) => a.id === id)?.username)
                .filter(Boolean);
              const effectiveSplit = isChecked ? otherClaimers.length + 1 : Math.max(otherClaimers.length, 1);
              const perPersonPrice = item.itemPrice / effectiveSplit;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`w-full min-h-[60px] px-3.5 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors ${
                    isChecked
                      ? 'border-[#5E60CE]/40 bg-indigo-50/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                        isChecked
                          ? 'bg-[#5E60CE] border-[#5E60CE] text-white'
                          : 'bg-white border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.itemName}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        RM{item.itemPrice.toFixed(2)}
                        {otherClaimers.length > 0 && (
                          <span className="text-slate-400">
                            {' '}
                            · Shared with {otherClaimers.join(', ')} (RM{perPersonPrice.toFixed(2)} ea)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                    {item.quantity}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary & Emerald Green Submit Claim Button matching Figure 5 */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          {submittedNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submittedNotice}</span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-600">Your total:</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums">
              RM{calculatedTotal.toFixed(2)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleClaim}
            className="w-full h-12 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold transition-colors shadow-sm"
          >
            Submit Claim
          </button>
        </div>
      </div>
    </div>
  );
};
