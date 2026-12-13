import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Group, UserAccount } from '../../../types/splitmate';
import { UC03PageHeader } from './PageHeader';

interface ManageGroupPageProps {
  group: Group;
  members: UserAccount[];
  updatedBanner: boolean;
  onBackToGroups: () => void;
  onNavigateAddMember: () => void;
  onNavigateRemoveMember: (member: UserAccount) => void;
}

export const ManageGroupPage: React.FC<ManageGroupPageProps> = ({
  group,
  members,
  updatedBanner,
  onBackToGroups,
  onNavigateAddMember,
  onNavigateRemoveMember,
}) => {
  return (
    <div className="flex-1 flex flex-col bg-white">
      <UC03PageHeader title={group.groupName} onBack={onBackToGroups} />

      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-5">
          {/* Group Name & Member Count Card */}
          <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-900 truncate">{group.groupName}</span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-[#5E60CE] text-xs font-semibold shrink-0 tabular-nums">
              {members.length} {members.length === 1 ? 'member' : 'members'}
            </span>
          </div>

          {/* Members Section */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Members</h3>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {members.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">
                  No members added yet. Tap Add Member below to invite participants.
                </div>
              ) : (
                members.map((member) => (
                  <div
                    key={member.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{member.username}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{member.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateRemoveMember(member)}
                      className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition-colors shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={onNavigateAddMember}
              className="w-full h-12 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-sm font-semibold transition-colors mt-1"
            >
              Add Member
            </button>
          </div>
        </div>

        {/* Success Toast Banner */}
        {updatedBanner && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Group updated successfully</span>
          </div>
        )}
      </div>
    </div>
  );
};
