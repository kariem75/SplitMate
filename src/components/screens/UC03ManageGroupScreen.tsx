import React from 'react';
import { Group, UserAccount } from '../../types/splitmate';
import { ManageGroupPage } from './uc03/ManageGroupPage';
import { AddMemberPage } from './uc03/AddMemberPage';
import { RemoveMemberPage } from './uc03/RemoveMemberPage';
import { SelectGroupPage } from './uc03/SelectGroupPage';

export type UC03PageRoute = 'main' | 'add' | 'remove' | 'groups';

interface UC03ManageGroupScreenProps {
  groups: Group[];
  selectedGroupId: string;
  accounts: UserAccount[];
  activePage: UC03PageRoute;
  memberToRemoveId: string | null;
  updatedBanner: boolean;
  onNavigatePage: (page: UC03PageRoute, removeMemberId?: string | null, showBanner?: boolean) => void;
  onSelectGroup: (groupId: string) => void;
  onAddMemberByEmail: (groupId: string, email: string) => { ok: boolean; error?: string };
  onRemoveMember: (groupId: string, userId: string) => void;
}

export const UC03ManageGroupScreen: React.FC<UC03ManageGroupScreenProps> = ({
  groups,
  selectedGroupId,
  accounts,
  activePage,
  memberToRemoveId,
  updatedBanner,
  onNavigatePage,
  onSelectGroup,
  onAddMemberByEmail,
  onRemoveMember,
}) => {
  const activeGroups = groups.filter((g) => g.isActive || g.id === selectedGroupId);
  const group = activeGroups.find((g) => g.id === selectedGroupId) || activeGroups[0];

  if (!group) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500 bg-white">
        No groups available. Create a group in UC 02 first.
      </div>
    );
  }

  const members = group.memberIds
    .filter((id) => id !== group.payerId)
    .map((id) => accounts.find((a) => a.id === id))
    .filter((acc): acc is UserAccount => Boolean(acc));

  const targetRemoveMember =
    members.find((m) => m.id === memberToRemoveId) || members[0] || null;

  const suggestedEmail =
    accounts.find(
      (a) => a.role !== 'admin' && a.status === 'active' && !group.memberIds.includes(a.id)
    )?.email || 'aina@student.upm.edu.my';

  if (activePage === 'groups') {
    return (
      <SelectGroupPage
        groups={activeGroups}
        onSelectGroup={(groupId) => {
          onSelectGroup(groupId);
          onNavigatePage('main', null, false);
        }}
      />
    );
  }

  if (activePage === 'add') {
    return (
      <AddMemberPage
        group={group}
        defaultEmail={suggestedEmail}
        onAddMemberByEmail={onAddMemberByEmail}
        onComplete={() => onNavigatePage('main', null, true)}
        onCancel={() => onNavigatePage('main', null, false)}
      />
    );
  }

  if (activePage === 'remove' && targetRemoveMember) {
    return (
      <RemoveMemberPage
        group={group}
        member={targetRemoveMember}
        onConfirmRemove={(groupId, userId) => {
          onRemoveMember(groupId, userId);
          onNavigatePage('main', null, true);
        }}
        onCancel={() => onNavigatePage('main', null, false)}
      />
    );
  }

  return (
    <ManageGroupPage
      group={group}
      members={members}
      updatedBanner={updatedBanner}
      onBackToGroups={() => onNavigatePage('groups', null, false)}
      onNavigateAddMember={() => onNavigatePage('add', null, false)}
      onNavigateRemoveMember={(member) => onNavigatePage('remove', member.id, false)}
    />
  );
};
