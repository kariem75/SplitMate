import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Bill, DebtRecord, Group, UseCaseId, UserAccount } from '../../types/splitmate';
import { DashboardTopBar } from '../PhoneFrame';

interface UC05ViewTotalDebtScreenProps {
  debtor: UserAccount;
  groups: Group[];
  bills: Bill[];
  debts: DebtRecord[];
  onNavigateUseCase: (uc: UseCaseId) => void;
  onLogout: () => void;
}

export const UC05ViewTotalDebtScreen: React.FC<UC05ViewTotalDebtScreenProps> = ({
  debtor,
  groups,
  bills,
  debts,
  onNavigateUseCase,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'debt' | 'groups'>('debt');
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>('g-fc01');

  const debtorGroups = groups.filter((g) => g.memberIds.includes(debtor.id) && g.isActive);
  const myDebts = debts.filter((d) => d.debtorId === debtor.id);

  const totalOutstanding = myDebts
    .filter((d) => d.status !== 'settled')
    .reduce((sum, d) => sum + d.debtAmount, 0);

  const totalSettled = myDebts
    .filter((d) => d.status === 'settled')
    .reduce((sum, d) => sum + d.debtAmount, 0);

  return (
    <div className="flex-1 flex flex-col bg-[#F8FAFC]">
      <DashboardTopBar user={debtor} subtitle="Debtor Dashboard" onLogout={onLogout} />

      <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
        <div className="space-y-4">
          {/* Hero Gradient Card matching Figure 6 */}
          <div className="rounded-2xl bg-gradient-to-br from-[#5E60CE] to-[#7C63F6] p-5 text-white shadow-sm">
            <p className="text-xs font-medium text-indigo-100">Total Outstanding</p>
            <p className="text-3xl font-bold mt-1 tabular-nums">RM{totalOutstanding.toFixed(2)}</p>
            <p className="text-xs text-indigo-100 mt-2 tabular-nums">
              Settled: RM{totalSettled.toFixed(2)}
            </p>
          </div>

          {/* Segmented Control: Groups | Total Debt matching Figure 6 */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('groups')}
              className={`min-h-[40px] text-xs font-semibold rounded-lg transition-colors ${
                activeTab === 'groups'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Groups
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('debt')}
              className={`min-h-[40px] text-xs font-semibold rounded-lg transition-colors ${
                activeTab === 'debt'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Total Debt
            </button>
          </div>

          {/* Group Debt Breakdown List */}
          <div className="space-y-2.5">
            {debtorGroups.map((grp) => {
              const grpBills = bills.filter((b) => b.groupId === grp.id);
              const grpDebts = myDebts.filter((d) => d.groupId === grp.id);
              const grpOutstanding = grpDebts
                .filter((d) => d.status !== 'settled')
                .reduce((sum, d) => sum + d.debtAmount, 0);
              const grpSettled = grpDebts
                .filter((d) => d.status === 'settled')
                .reduce((sum, d) => sum + d.debtAmount, 0);
              const isPending = grpDebts.some((d) => d.status === 'pending');
              const isExpanded = expandedGroupId === grp.id;

              return (
                <div key={grp.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedGroupId(isExpanded ? null : grp.id)}
                    className="w-full p-4 text-left hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">{grp.groupName}</span>
                      <span className="text-xs font-medium text-[#5E60CE] shrink-0">
                        {grpBills.length} {grpBills.length === 1 ? 'bill' : 'bills'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="text-slate-500 tabular-nums">
                        {activeTab === 'debt'
                          ? `Your share: RM${(grpOutstanding + grpSettled).toFixed(2)}`
                          : `Code: ${grp.code} · ${grp.memberIds.length} members`}
                      </span>
                      <span className="font-semibold text-slate-900 flex items-center gap-1 shrink-0">
                        <span>{isExpanded ? 'Hide' : 'Tap to view'}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Outstanding balance</span>
                        <span className="font-bold text-slate-900 tabular-nums">RM{grpOutstanding.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Settled balance</span>
                        <span className="font-semibold text-emerald-700 tabular-nums">RM{grpSettled.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Verification status</span>
                        <span
                          className={`font-semibold ${
                            grpOutstanding === 0
                              ? 'text-emerald-600'
                              : isPending
                              ? 'text-amber-600'
                              : 'text-red-600'
                          }`}
                        >
                          {grpOutstanding === 0 ? 'Settled' : isPending ? 'Pending Payer Approval' : 'Unsettled'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* NFR-QUA-01: Maximum 3 primary action buttons on Debtor dashboard */}
        <div className="pt-3 border-t border-slate-200 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onNavigateUseCase('UC04')}
            className="min-h-[44px] px-2 rounded-xl bg-white border border-slate-200 hover:border-[#5E60CE] text-xs font-semibold text-slate-800 transition-colors"
          >
            Claim Items
          </button>
          <button
            type="button"
            onClick={() => onNavigateUseCase('UC08')}
            className="min-h-[44px] px-2 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-xs font-semibold text-white transition-colors"
          >
            Send Proof
          </button>
          <button
            type="button"
            onClick={() => onNavigateUseCase('UC09')}
            className="min-h-[44px] px-2 rounded-xl bg-white border border-slate-200 hover:border-[#5E60CE] text-xs font-semibold text-slate-800 transition-colors"
          >
            Notify
          </button>
        </div>
      </div>
    </div>
  );
};
