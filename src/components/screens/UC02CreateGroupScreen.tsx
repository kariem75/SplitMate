import React, { useState } from 'react';
import { Check, Copy, Plus, Share2, Users } from 'lucide-react';
import { DebtRecord, Group, UserAccount } from '../../types/splitmate';
import { DashboardTopBar, SubScreenHeader } from '../PhoneFrame';

interface UC02CreateGroupScreenProps {
  payer: UserAccount;
  groups: Group[];
  debts: DebtRecord[];
  onCreateGroup: (groupName: string) => Group;
  onSelectGroup: (groupId: string) => void;
  onLogout: () => void;
}

export const UC02CreateGroupScreen: React.FC<UC02CreateGroupScreenProps> = ({
  payer,
  groups,
  debts,
  onCreateGroup,
  onSelectGroup,
  onLogout,
}) => {
  const [viewMode, setViewMode] = useState<'create' | 'dashboard'>('create');
  const [groupName, setGroupName] = useState('foodcourt sri serdang');
  const [createdGroup, setCreatedGroup] = useState<Group | null>(groups[0] || null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeGroups = groups.filter((g) => g.isActive);
  const totalOwedToPayer = debts
    .filter((d) => d.payerId === payer.id && d.status !== 'settled')
    .reduce((sum, d) => sum + d.debtAmount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) {
      setErrorMsg('Please enter a group name.');
      return;
    }
    setErrorMsg(null);
    const created = onCreateGroup(groupName.trim());
    setCreatedGroup(created);
    setGroupName('');
  };

  const handleCopy = (text: string, kind: 'code' | 'link') => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedType(kind);
    setTimeout(() => setCopiedType(null), 1800);
  };

  if (viewMode === 'dashboard') {
    return (
      <div className="flex-1 flex flex-col bg-[#F8FAFC]">
        <DashboardTopBar user={payer} subtitle="Payer Dashboard" onLogout={onLogout} />
        <div className="p-4 space-y-5 flex-1">
          {/* Payer Hero Gradient Card matching Figure 2 */}
          <div className="rounded-2xl bg-gradient-to-br from-[#5E60CE] to-[#7C63F6] p-5 text-white shadow-sm">
            <p className="text-xs font-medium text-indigo-100">Total Owed to You</p>
            <p className="text-3xl font-bold mt-1 tabular-nums">RM{totalOwedToPayer.toFixed(2)}</p>
            <p className="text-xs text-indigo-100 mt-2">{activeGroups.length} active groups</p>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Your Groups</h3>
            <button
              type="button"
              onClick={() => setViewMode('create')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Group
            </button>
          </div>

          <div className="space-y-2.5">
            {activeGroups.map((grp) => {
              const groupOwed = debts
                .filter((d) => d.groupId === grp.id && d.status !== 'settled')
                .reduce((acc, d) => acc + d.debtAmount, 0);
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => {
                    onSelectGroup(grp.id);
                    setCreatedGroup(grp);
                    setViewMode('create');
                  }}
                  className="w-full text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-[#5E60CE]/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 truncate">{grp.groupName}</span>
                    <span className="text-xs font-medium text-[#5E60CE] flex items-center gap-1 shrink-0">
                      <Users className="w-3.5 h-3.5" />
                      {grp.memberIds.length} members
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs">
                    <span className="font-mono text-slate-500">Code: {grp.code}</span>
                    <span className="font-bold text-slate-900 tabular-nums">RM{groupOwed.toFixed(2)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white">
      <SubScreenHeader
        title="Create Group"
        onBack={() => setViewMode('dashboard')}
        rightAction={
          <button
            type="button"
            onClick={() => setViewMode('dashboard')}
            className="text-xs font-semibold text-[#5E60CE] px-2 py-1 rounded-lg hover:bg-indigo-50"
          >
            Dashboard
          </button>
        }
      />

      <div className="p-5 space-y-6 flex-1">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="group-name-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Group Name
            </label>
            <input
              id="group-name-input"
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g., foodcourt sri serdang"
              className="w-full h-11 px-3.5 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5E60CE]/30 focus:border-[#5E60CE]"
            />
          </div>

          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-sm font-semibold transition-colors"
          >
            Create Group
          </button>
        </form>

        {/* Invite Members Section matching Figure 3 */}
        {createdGroup && (
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Invite Members</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Share this code or link with debtors for <span className="font-semibold text-slate-700">{createdGroup.groupName}</span>:
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleCopy(createdGroup.inviteCode, 'code')}
              className="w-full py-3.5 px-4 bg-slate-100 hover:bg-slate-200/70 rounded-xl flex items-center justify-between transition-colors"
            >
              <span className="font-mono text-base font-bold tracking-[0.25em] text-slate-900 mx-auto">
                {createdGroup.inviteCode}
              </span>
              {copiedType === 'code' ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>

            <div className="px-3.5 py-2.5 bg-indigo-50/70 border border-indigo-100 rounded-xl flex items-center justify-between gap-2">
              <span className="text-xs text-[#5E60CE] font-medium truncate">{createdGroup.inviteLink}</span>
              <Share2 className="w-3.5 h-3.5 text-[#5E60CE] shrink-0" />
            </div>

            <button
              type="button"
              onClick={() => handleCopy(createdGroup.inviteLink, 'link')}
              className="w-full h-11 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Invite Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Invite Link</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
