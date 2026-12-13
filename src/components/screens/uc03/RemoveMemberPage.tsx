import React from 'react';
import { Group, UserAccount } from '../../../types/splitmate';
import { UC03PageHeader } from './PageHeader';

interface RemoveMemberPageProps {
  group: Group;
  member: UserAccount;
  onConfirmRemove: (groupId: string, userId: string) => void;
  onCancel: () => void;
}

export const RemoveMemberPage: React.FC<RemoveMemberPageProps> = ({
  group,
  member,
  onConfirmRemove,
  onCancel,
}) => {
  return (
    <div className="flex-1 flex flex-col bg-white">
      <UC03PageHeader title="Remove Member" onBack={onCancel} />
      <div className="p-4 space-y-4 flex-1">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-sm font-bold text-slate-900">{member.username}</p>
          <p className="text-xs text-slate-500 mt-1">{member.email}</p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onConfirmRemove(group.id, member.id)}
            className="w-full h-12 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-sm font-semibold transition-colors"
          >
            Remove Member
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full h-12 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-800 text-sm font-semibold transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
