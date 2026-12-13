import React, { useState } from 'react';
import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import { Bill, DebtRecord, Group, UserAccount } from '../../types/splitmate';
import { SubScreenHeader } from '../PhoneFrame';
import { BankTransferSlipPreview } from '../ReceiptArtwork';

interface UC07ConfirmPaymentScreenProps {
  groups: Group[];
  bills: Bill[];
  debts: DebtRecord[];
  accounts: UserAccount[];
  selectedGroupId: string;
  onApproveDebt: (debtId: string) => void;
  onRejectDebt: (debtId: string, reason: string) => void;
}

export const UC07ConfirmPaymentScreen: React.FC<UC07ConfirmPaymentScreenProps> = ({
  groups,
  bills,
  debts,
  accounts,
  selectedGroupId,
  onApproveDebt,
  onRejectDebt,
}) => {
  const [inspectProofDebtId, setInspectProofDebtId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const activeGroup = groups.find((g) => g.id === selectedGroupId) || groups[0];
  const groupBills = bills.filter((b) => b.groupId === activeGroup?.id);
  const primaryBill = groupBills[0];

  const groupDebts = debts.filter((d) => d.groupId === activeGroup?.id);
  const pendingDebts = debts.filter((d) => d.status === 'pending');

  const handleApprove = (debt: DebtRecord) => {
    const debtor = accounts.find((a) => a.id === debt.debtorId);
    onApproveDebt(debt.id);
    setActionNotice(
      `Approved ${debtor?.username}'s RM${debt.debtAmount.toFixed(2)} settlement. Status updated to "settled" (SR-7).`
    );
  };

  const handleReject = (debt: DebtRecord) => {
    const debtor = accounts.find((a) => a.id === debt.debtorId);
    onRejectDebt(debt.id, 'Amount or transaction reference could not be verified');
    setActionNotice(
      `Rejected ${debtor?.username}'s proof. Status reverted to "unsettled" and Debtor notified (SR-7).`
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F8FAFC]">
      <SubScreenHeader
        title="Confirm Debtor Payment"
        rightAction={
          <span className="text-xs font-medium text-slate-500 px-2">{activeGroup?.code}</span>
        }
      />

      <div className="p-4 space-y-4 flex-1">
        {/* Bill Card matching Figure 8 */}
        {primaryBill && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{primaryBill.title}</h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  Total: RM{primaryBill.totalAmount.toFixed(2)}
                </p>
              </div>
              <span
                className={`text-xs font-semibold ${
                  primaryBill.isSettled ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                {primaryBill.isSettled ? 'settled' : 'pending'}
              </span>
            </div>

            <div className="border-t border-slate-100 pt-2.5 space-y-1.5 text-xs">
              {primaryBill.items.map((item) => {
                const claimers = item.assignedTo
                  .map((id) => accounts.find((a) => a.id === id)?.username)
                  .filter(Boolean);
                return (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span className="text-slate-700 truncate">{item.itemName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-medium text-slate-900 tabular-nums">
                        RM{item.itemPrice.toFixed(2)}
                      </span>
                      {claimers.length > 0 && (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          {claimers.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Members Breakdown matching Figure 8 */}
        <div className="space-y-1.5">
          <h4 className="text-xs font-bold text-slate-800">Members</h4>
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {groupDebts.map((debt) => {
              const debtor = accounts.find((a) => a.id === debt.debtorId);
              return (
                <div key={debt.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{debtor?.username}</span>{' '}
                    <span
                      className={`font-medium ${
                        debt.status === 'settled'
                          ? 'text-emerald-600'
                          : debt.status === 'pending'
                          ? 'text-amber-600'
                          : 'text-red-600'
                      }`}
                    >
                      ({debt.status})
                    </span>
                  </div>
                  <span className="font-bold text-slate-900 tabular-nums">
                    RM{debt.debtAmount.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {actionNotice && (
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-[#5E60CE] font-medium">
            {actionNotice}
          </div>
        )}

        {/* Pending Confirmations matching Figure 8 */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-800">
            Pending Confirmations ({pendingDebts.length})
          </h4>

          {pendingDebts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center text-xs text-slate-500">
              All submitted payment proofs have been reviewed.
            </div>
          ) : (
            pendingDebts.map((debt) => {
              const debtor = accounts.find((a) => a.id === debt.debtorId);
              const grp = groups.find((g) => g.id === debt.groupId);
              const isInspecting = inspectProofDebtId === debt.id;

              return (
                <div
                  key={debt.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{debtor?.username}</p>
                      <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                        Amount: <span className="font-semibold text-slate-900">RM{debt.debtAmount.toFixed(2)}</span> ·{' '}
                        {grp?.groupName}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {debt.proofMethod === 'cash'
                          ? debt.proofNote || 'Cash payment acknowledged'
                          : 'Bank transfer screenshot uploaded'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-amber-600 shrink-0">Pending</span>
                  </div>

                  {debt.proofMethod === 'bank_transfer' && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setInspectProofDebtId(isInspecting ? null : debt.id)}
                        className="text-xs font-semibold text-[#5E60CE] flex items-center gap-1 hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {isInspecting ? 'Hide Receipt Screenshot' : 'Inspect Uploaded Proof'}
                      </button>

                      {isInspecting && (
                        <div className="mt-2.5">
                          <BankTransferSlipPreview
                            compact
                            amount={debt.debtAmount}
                            senderName={debtor?.name.toUpperCase()}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Approve / Reject buttons matching Figure 8 */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleApprove(debt)}
                      className="min-h-[42px] rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(debt)}
                      className="min-h-[42px] rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
