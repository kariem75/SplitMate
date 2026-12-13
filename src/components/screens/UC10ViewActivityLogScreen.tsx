import React, { useState } from 'react';
import { Eye, FileCheck2 } from 'lucide-react';
import { ActivityCategory, ActivityLogEntry, Group } from '../../types/splitmate';
import { SubScreenHeader } from '../PhoneFrame';
import { BankTransferSlipPreview } from '../ReceiptArtwork';

interface UC10ViewActivityLogScreenProps {
  logs: ActivityLogEntry[];
  groups: Group[];
}

export const UC10ViewActivityLogScreen: React.FC<UC10ViewActivityLogScreenProps> = ({
  logs,
  groups,
}) => {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ActivityCategory>('all');
  const [expandedProofLogId, setExpandedProofLogId] = useState<string | null>(null);

  const filteredLogs = logs.filter((entry) => {
    const matchesGroup = groupFilter === 'all' || entry.groupId === groupFilter;
    const matchesCategory = categoryFilter === 'all' || entry.category === categoryFilter;
    return matchesGroup && matchesCategory;
  });

  return (
    <div className="flex-1 flex flex-col bg-[#F8FAFC]">
      <SubScreenHeader
        title="Activity Log"
        rightAction={
          <span className="text-xs font-medium text-slate-500 px-2 tabular-nums">
            {filteredLogs.length} records
          </span>
        }
      />

      <div className="p-4 space-y-3.5 flex-1">
        {/* Filters (SR-10 & OTH-DB-02 selective queries) */}
        <div className="space-y-2">
          <select
            aria-label="Filter by group"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="w-full h-10 px-3 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-800"
          >
            <option value="all">All Groups &amp; System Events</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.groupName} ({g.code})
              </option>
            ))}
          </select>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'bill', label: 'Bills' },
                { id: 'claim', label: 'Claims' },
                { id: 'proof', label: 'Proofs' },
                { id: 'settlement', label: 'Settled' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  categoryFilter === tab.id
                    ? 'bg-[#5E60CE] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chronological Timeline Stream (SR-10) */}
        <div className="space-y-2.5">
          {filteredLogs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
              No activity log entries match this filter.
            </div>
          ) : (
            filteredLogs.map((entry) => {
              const isShowingProof = expandedProofLogId === entry.id;
              const statusColor =
                entry.statusLabel.toLowerCase().includes('settled') ||
                entry.statusLabel.toLowerCase().includes('completed')
                  ? 'text-emerald-700'
                  : entry.statusLabel.toLowerCase().includes('pending')
                  ? 'text-amber-600'
                  : entry.statusLabel.toLowerCase().includes('rejected')
                  ? 'text-red-600'
                  : 'text-[#5E60CE]';

              return (
                <div
                  key={entry.id}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">{entry.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {entry.actorName} · <span className="font-mono tabular-nums">{entry.timestamp}</span>
                      </p>
                    </div>
                    {entry.amount !== undefined && (
                      <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                        RM{entry.amount.toFixed(2)}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{entry.description}</p>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                    <span className={`font-semibold ${statusColor}`}>{entry.statusLabel}</span>

                    {/* NFR-SAFE-02: Preserved Approved Proof Paper Trail */}
                    {entry.preservedProofId && (
                      <button
                        type="button"
                        onClick={() => setExpandedProofLogId(isShowingProof ? null : entry.id)}
                        className="font-semibold text-[#5E60CE] flex items-center gap-1 hover:underline"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>{isShowingProof ? 'Hide Preserved Proof' : 'View Preserved Proof'}</span>
                      </button>
                    )}
                  </div>

                  {isShowingProof && (
                    <div className="pt-2">
                      <BankTransferSlipPreview
                        compact
                        amount={entry.amount || 32.0}
                        senderName="MUHAMMAD NAUFAL"
                        dateLabel="23 Nov 2026, 09:10 AM"
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
          <Eye className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          <span>Approved transaction proofs are permanently preserved in the audit trail (NFR-SAFE-02).</span>
        </div>
      </div>
    </div>
  );
};
