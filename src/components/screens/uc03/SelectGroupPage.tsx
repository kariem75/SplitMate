import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Group } from '../../../types/splitmate';
import { UC03PageHeader } from './PageHeader';

interface SelectGroupPageProps {
  groups: Group[];
  onSelectGroup: (groupId: string) => void;
}

export const SelectGroupPage: React.FC<SelectGroupPageProps> = ({ groups, onSelectGroup }) => {
  return (
    <div className="flex-1 flex flex-col bg-white">
      <UC03PageHeader title="Manage Group" />
      <div className="p-4 space-y-3 flex-1">
        <p className="text-xs text-slate-500">Select a group to manage its members</p>
        <div className="space-y-2.5">
          {groups.map((g) => {
            const count = g.memberIds.filter((id) => id !== g.payerId).length;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGroup(g.id)}
                className="w-full min-h-[56px] px-4 py-3 bg-white border border-slate-200 hover:border-[#5E60CE]/50 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{g.groupName}</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {count} {count === 1 ? 'member' : 'members'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
