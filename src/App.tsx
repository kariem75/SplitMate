import React, { useEffect, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import {
  INITIAL_ACCOUNTS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_BILLS,
  INITIAL_DEBTS,
  INITIAL_GROUPS,
  INITIAL_NOTIFICATIONS,
  USE_CASES,
} from './data/initialData';
import {
  AccountStatus,
  ActivityLogEntry,
  Bill,
  DebtRecord,
  Group,
  NotificationRecord,
  UseCaseId,
  UserAccount,
  UserRole,
} from './types/splitmate';
import { PhoneFrame } from './components/PhoneFrame';
import { UC01LoginScreen } from './components/screens/UC01LoginScreen';
import { UC02CreateGroupScreen } from './components/screens/UC02CreateGroupScreen';
import { UC03ManageGroupScreen, UC03PageRoute } from './components/screens/UC03ManageGroupScreen';
import { UC04ClaimBillItemScreen } from './components/screens/UC04ClaimBillItemScreen';
import { UC05ViewTotalDebtScreen } from './components/screens/UC05ViewTotalDebtScreen';
import { UC06ScanFullBillScreen } from './components/screens/UC06ScanFullBillScreen';
import { UC07ConfirmPaymentScreen } from './components/screens/UC07ConfirmPaymentScreen';
import { UC08SendProofScreen } from './components/screens/UC08SendProofScreen';
import { UC09SendNotificationScreen } from './components/screens/UC09SendNotificationScreen';
import { UC10ViewActivityLogScreen } from './components/screens/UC10ViewActivityLogScreen';
import { UC11ManageAccountsScreen } from './components/screens/UC11ManageAccountsScreen';

type WorkspaceView = 'studio' | 'gallery';
type ActorFilter = 'all' | UserRole;

function formatTimestampNow(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export default function App() {
  const [viewMode, setViewMode] = useState<WorkspaceView>('studio');
  const [actorFilter, setActorFilter] = useState<ActorFilter>('all');
  const [activeUseCaseId, setActiveUseCaseId] = useState<UseCaseId>('UC01');
  const [uc03Page, setUc03Page] = useState<UC03PageRoute>('main');
  const [uc03RemoveMemberId, setUc03RemoveMemberId] = useState<string | null>(null);
  const [uc03UpdatedBanner, setUc03UpdatedBanner] = useState(false);

  // Shared SplitMate System State across all 11 Use Cases
  const [accounts, setAccounts] = useState<UserAccount[]>(INITIAL_ACCOUNTS);
  const [currentUserId, setCurrentUserId] = useState<string>('u-awang');
  const [groups, setGroups] = useState<Group[]>(INITIAL_GROUPS);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('g-fc01');
  const [bills, setBills] = useState<Bill[]>(INITIAL_BILLS);
  const [debts, setDebts] = useState<DebtRecord[]>(INITIAL_DEBTS);
  const [notifications, setNotifications] = useState<NotificationRecord[]>(INITIAL_NOTIFICATIONS);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(INITIAL_ACTIVITY_LOGS);

  const navigateUC03Page = (
    page: UC03PageRoute,
    removeMemberId: string | null = null,
    showBanner = false
  ) => {
    setUc03Page(page);
    setUc03RemoveMemberId(removeMemberId);
    setUc03UpdatedBanner(showBanner);
    const hashMap: Record<UC03PageRoute, string> = {
      main: '#/manage-group',
      add: '#/manage-group/add-member',
      remove: '#/manage-group/remove-member',
      groups: '#/manage-group/groups',
    };
    if (window.location.hash !== hashMap[page]) {
      window.history.pushState(null, '', hashMap[page]);
    }
  };

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === '#/manage-group/add-member') {
        setActiveUseCaseId('UC03');
        setUc03Page('add');
      } else if (hash === '#/manage-group/remove-member') {
        setActiveUseCaseId('UC03');
        setUc03Page('remove');
      } else if (hash === '#/manage-group/groups') {
        setActiveUseCaseId('UC03');
        setUc03Page('groups');
      } else if (hash === '#/manage-group') {
        setActiveUseCaseId('UC03');
        setUc03Page('main');
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const selectUseCase = (ucId: UseCaseId) => {
    setActiveUseCaseId(ucId);
    if (ucId === 'UC03') {
      navigateUC03Page('main', null, false);
    }
  };

  const currentUser = accounts.find((a) => a.id === currentUserId) || accounts[0];
  const payerActor = accounts.find((a) => a.role === 'payer') || accounts[0];
  const debtorActor =
    (currentUser.role === 'debtor' ? currentUser : accounts.find((a) => a.username === 'nopal')) ||
    accounts[1];
  const adminActor = accounts.find((a) => a.role === 'admin') || accounts[4];

  const appendLog = (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => {
    setActivityLogs((prev) => [
      {
        ...entry,
        id: `log-${Date.now()}`,
        timestamp: formatTimestampNow(),
      },
      ...prev,
    ]);
  };

  const handleResetDemo = () => {
    setAccounts(INITIAL_ACCOUNTS);
    setCurrentUserId('u-awang');
    setGroups(INITIAL_GROUPS);
    setSelectedGroupId('g-fc01');
    setBills(INITIAL_BILLS);
    setDebts(INITIAL_DEBTS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setActivityLogs(INITIAL_ACTIVITY_LOGS);
    setUc03Page('main');
    setUc03RemoveMemberId(null);
    setUc03UpdatedBanner(false);
  };

  // UC 01: Log in
  const handleLoginSuccess = (user: UserAccount) => {
    setCurrentUserId(user.id);
    if (viewMode === 'studio') {
      setTimeout(() => {
        if (user.role === 'payer') setActiveUseCaseId('UC02');
        else if (user.role === 'debtor') setActiveUseCaseId('UC05');
        else setActiveUseCaseId('UC11');
      }, 350);
    }
  };

  const handleLogout = () => {
    setActiveUseCaseId('UC01');
  };

  // UC 02: Create Group
  const handleCreateGroup = (groupName: string): Group => {
    const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    const code = groupName
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('')
      .slice(0, 3) + String(groups.length + 1);
    const newGroup: Group = {
      id: `g-${Date.now()}`,
      groupName,
      code,
      inviteCode: suffix,
      inviteLink: `https://splitmate.app/join/${suffix}`,
      payerId: payerActor.id,
      memberIds: [payerActor.id],
      isActive: true,
      createdAt: formatTimestampNow(),
    };
    setGroups((prev) => [newGroup, ...prev]);
    setSelectedGroupId(newGroup.id);
    appendLog({
      groupId: newGroup.id,
      actorId: payerActor.id,
      actorName: payerActor.username,
      category: 'group',
      title: 'Created bill-splitting group',
      description: `Group "${groupName}" initialized with invite code ${suffix}`,
      statusLabel: 'Active',
    });
    return newGroup;
  };

  // UC 03: Manage Group
  const handleAddMemberByEmail = (
    groupId: string,
    emailInput: string
  ): { ok: boolean; error?: string } => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid student email address.' };
    }

    const group = groups.find((g) => g.id === groupId);
    if (!group) return { ok: false, error: 'Group not found.' };

    let targetUser = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

    if (!targetUser) {
      const derivedUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9._-]/gi, '') || 'student';
      targetUser = {
        id: `u-${Date.now()}`,
        username: derivedUsername,
        name: derivedUsername.charAt(0).toUpperCase() + derivedUsername.slice(1),
        email: cleanEmail,
        role: 'debtor',
        status: 'active',
        pdpaConsented: true,
        lastActive: 'Just now',
      };
      setAccounts((prev) => [...prev, targetUser!]);
    }

    if (group.memberIds.includes(targetUser.id)) {
      return { ok: false, error: `${targetUser.username} is already a member of this group.` };
    }

    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId ? { ...g, memberIds: [...g.memberIds, targetUser!.id] } : g
      )
    );
    appendLog({
      groupId,
      actorId: payerActor.id,
      actorName: payerActor.username,
      category: 'group',
      title: 'Added group member',
      description: `${targetUser.username} (${targetUser.email}) added to ${group.groupName}`,
      statusLabel: 'Notified',
    });
    return { ok: true };
  };

  const handleRemoveMember = (groupId: string, userId: string) => {
    const user = accounts.find((a) => a.id === userId);
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId ? { ...g, memberIds: g.memberIds.filter((id) => id !== userId) } : g
      )
    );
    appendLog({
      groupId,
      actorId: payerActor.id,
      actorName: payerActor.username,
      category: 'group',
      title: 'Removed group member',
      description: `${user?.username || 'Member'} removed from group`,
      statusLabel: 'Notified',
    });
  };

  // UC 04: Claim Bill Item
  const handleSubmitClaim = (billId: string, debtorId: string, selectedItemIds: string[]) => {
    let targetBill: Bill | undefined;
    const updatedBills = bills.map((b) => {
      if (b.id !== billId) return b;
      const nextItems = b.items.map((item) => {
        const withoutDebtor = item.assignedTo.filter((id) => id !== debtorId);
        const nextAssigned = selectedItemIds.includes(item.id)
          ? [...withoutDebtor, debtorId]
          : withoutDebtor;
        return { ...item, assignedTo: nextAssigned };
      });
      targetBill = { ...b, items: nextItems };
      return targetBill;
    });
    setBills(updatedBills);

    if (targetBill) {
      const grp = groups.find((g) => g.id === targetBill!.groupId);
      const debtor = accounts.find((a) => a.id === debtorId);
      const memberIds = grp?.memberIds.filter((id) => id !== targetBill!.createdBy) || [debtorId];

      // Recompute each debtor's total for this bill to 2 decimal places (NFR-QUA-03)
      setDebts((prevDebts) => {
        const others = prevDebts.filter((d) => d.billId !== billId);
        const recomputed: DebtRecord[] = [];

        memberIds.forEach((mId) => {
          const sum = targetBill!.items.reduce((acc, item) => {
            if (!item.assignedTo.includes(mId)) return acc;
            return acc + Number((item.itemPrice / item.assignedTo.length).toFixed(2));
          }, 0);

          const existing = prevDebts.find((d) => d.billId === billId && d.debtorId === mId);
          if (sum > 0 || existing) {
            recomputed.push({
              id: existing?.id || `d-${billId}-${mId}`,
              groupId: targetBill!.groupId,
              billId,
              debtorId: mId,
              payerId: targetBill!.createdBy,
              debtAmount: Number(sum.toFixed(2)),
              status: existing?.status === 'settled' ? 'settled' : existing?.status || 'unsettled',
              proofMethod: existing?.proofMethod,
              proofImageUrl: existing?.proofImageUrl,
              proofNote: existing?.proofNote,
              submittedAt: existing?.submittedAt,
            });
          }
        });

        return [...others, ...recomputed];
      });

      const debtorShare = targetBill.items.reduce((acc, item) => {
        if (!item.assignedTo.includes(debtorId)) return acc;
        return acc + Number((item.itemPrice / item.assignedTo.length).toFixed(2));
      }, 0);

      appendLog({
        groupId: targetBill.groupId,
        actorId: debtorId,
        actorName: debtor?.username || 'debtor',
        category: 'claim',
        title: `Claimed ${selectedItemIds.length} bill items`,
        description: `Updated item claim on ${targetBill.title} (${grp?.groupName})`,
        amount: Number(debtorShare.toFixed(2)),
        statusLabel: 'Assigned',
      });
    }
  };

  // UC 06: Scan Full Bill Payment
  const handleCreateBill = (
    groupId: string,
    title: string,
    items: { itemName: string; itemPrice: number }[],
    receiptLabel: string
  ) => {
    const total = Number(items.reduce((s, i) => s + i.itemPrice, 0).toFixed(2));
    const newBill: Bill = {
      id: `b-${Date.now()}`,
      groupId,
      title,
      totalAmount: total,
      isSettled: false,
      isActive: true,
      state: 'Billed',
      receiptImageUrl: receiptLabel,
      createdBy: payerActor.id,
      createdAt: formatTimestampNow(),
      items: items.map((i, idx) => ({
        id: `item-${Date.now()}-${idx}`,
        itemName: i.itemName,
        itemPrice: i.itemPrice,
        quantity: 1,
        assignedTo: [],
      })),
    };
    setBills((prev) => [newBill, ...prev]);
    const grp = groups.find((g) => g.id === groupId);
    appendLog({
      groupId,
      actorId: payerActor.id,
      actorName: payerActor.username,
      category: 'bill',
      title: `Scanned & uploaded ${title}`,
      description: `${items.length} items parsed from ${receiptLabel} in ${grp?.groupName || 'group'}`,
      amount: total,
      statusLabel: 'Billed',
    });
  };

  // UC 07: Confirm Debtor Payment
  const handleApproveDebt = (debtId: string) => {
    const target = debts.find((d) => d.id === debtId);
    setDebts((prev) =>
      prev.map((d) =>
        d.id === debtId ? { ...d, status: 'settled', reviewedAt: formatTimestampNow() } : d
      )
    );
    if (target) {
      const debtor = accounts.find((a) => a.id === target.debtorId);
      const grp = groups.find((g) => g.id === target.groupId);
      appendLog({
        groupId: target.groupId,
        actorId: payerActor.id,
        actorName: payerActor.username,
        category: 'settlement',
        title: 'Approved debtor settlement',
        description: `Confirmed ${debtor?.username}'s payment in ${grp?.groupName}`,
        amount: target.debtAmount,
        statusLabel: 'Settled',
        preservedProofId: target.id,
      });
    }
  };

  const handleRejectDebt = (debtId: string, reason: string) => {
    const target = debts.find((d) => d.id === debtId);
    setDebts((prev) =>
      prev.map((d) =>
        d.id === debtId
          ? { ...d, status: 'unsettled', rejectionReason: reason, reviewedAt: formatTimestampNow() }
          : d
      )
    );
    if (target) {
      const debtor = accounts.find((a) => a.id === target.debtorId);
      appendLog({
        groupId: target.groupId,
        actorId: payerActor.id,
        actorName: payerActor.username,
        category: 'settlement',
        title: 'Rejected debtor proof',
        description: `Reverted ${debtor?.username}'s debt to unsettled: ${reason}`,
        amount: target.debtAmount,
        statusLabel: 'Rejected',
      });
    }
  };

  // UC 08: Send Transaction Proof
  const handleSubmitProof = (debtId: string, method: 'bank_transfer' | 'cash', note: string) => {
    const target = debts.find((d) => d.id === debtId);
    setDebts((prev) =>
      prev.map((d) =>
        d.id === debtId
          ? {
              ...d,
              status: 'pending',
              proofMethod: method,
              proofNote: note,
              proofImageUrl: method === 'bank_transfer' ? 'uploaded-bank-proof' : undefined,
              submittedAt: formatTimestampNow(),
            }
          : d
      )
    );
    if (target) {
      const debtor = accounts.find((a) => a.id === target.debtorId);
      const grp = groups.find((g) => g.id === target.groupId);
      appendLog({
        groupId: target.groupId,
        actorId: target.debtorId,
        actorName: debtor?.username || 'debtor',
        category: 'proof',
        title: 'Transaction proof submitted',
        description: `${note} (${grp?.groupName})`,
        amount: target.debtAmount,
        statusLabel: 'Pending Confirmation',
      });
    }
  };

  // UC 09: Send Notifications Manually
  const handleSendNotification = (
    groupId: string,
    recipientId: string,
    sentence: string
  ) => {
    const record: NotificationRecord = {
      id: `n-${Date.now()}`,
      groupId,
      senderId: currentUser.id,
      recipientId,
      sentence,
      channel: 'In-App',
      createdAt: formatTimestampNow(),
      isRead: false,
    };
    setNotifications((prev) => [record, ...prev]);
    const targetName =
      recipientId === 'all'
        ? 'all group members'
        : accounts.find((a) => a.id === recipientId)?.username || 'member';
    appendLog({
      groupId,
      actorId: currentUser.id,
      actorName: currentUser.username,
      category: 'notification',
      title: 'Sent manual reminder',
      description: `To ${targetName}: "${sentence}"`,
      statusLabel: 'Delivered',
    });
  };

  // UC 11: Manage Student Accounts (Role-Boundary Enforced)
  const handleCreateStudentAccount = (data: {
    name: string;
    username: string;
    email: string;
  }) => {
    const created: UserAccount = {
      id: `u-${Date.now()}`,
      username: data.username,
      name: data.name,
      email: data.email,
      role: 'debtor', // Student participant; payer/debtor roles are determined per bill group
      status: 'active',
      pdpaConsented: true,
      lastActive: 'Just now',
    };
    setAccounts((prev) => [...prev, created]);
    appendLog({
      actorId: adminActor.id,
      actorName: adminActor.username,
      category: 'system',
      title: 'Created student account',
      description: `Created student profile for ${data.name} (${data.email})`,
      statusLabel: 'Completed',
    });
  };

  const handleUpdateStudentProfile = (
    id: string,
    data: { name: string; email: string; status: AccountStatus }
  ) => {
    const target = accounts.find((a) => a.id === id);
    if (!target || target.role === 'admin') return;
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, name: data.name, email: data.email, status: data.status } : a
      )
    );
    appendLog({
      actorId: adminActor.id,
      actorName: adminActor.username,
      category: 'system',
      title: 'Updated student profile',
      description: `Modified profile for ${data.email} (Status: ${data.status})`,
      statusLabel: 'Completed',
    });
  };

  const handleToggleAccountStatus = (id: string, nextStatus: AccountStatus) => {
    const target = accounts.find((a) => a.id === id);
    if (!target) return;
    if (target.id === adminActor.id) return;
    if (
      target.role === 'admin' &&
      accounts.filter((a) => a.role === 'admin' && a.status === 'active').length <= 1
    ) {
      return;
    }

    setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)));
    appendLog({
      actorId: adminActor.id,
      actorName: adminActor.username,
      category: 'system',
      title: `${nextStatus === 'suspended' ? 'Suspended' : 'Activated'} student account`,
      description: `Account "${target.username}" set to ${nextStatus}`,
      statusLabel: 'Completed',
    });
  };

  const renderUseCaseScreen = (ucId: UseCaseId) => {
    switch (ucId) {
      case 'UC01':
        return (
          <UC01LoginScreen
            accounts={accounts}
            currentUser={currentUser}
            onLoginSuccess={handleLoginSuccess}
          />
        );
      case 'UC02':
        return (
          <UC02CreateGroupScreen
            payer={payerActor}
            groups={groups}
            debts={debts}
            onCreateGroup={handleCreateGroup}
            onSelectGroup={setSelectedGroupId}
            onLogout={handleLogout}
          />
        );
      case 'UC03':
        return (
          <UC03ManageGroupScreen
            groups={groups}
            selectedGroupId={selectedGroupId}
            accounts={accounts}
            activePage={uc03Page}
            memberToRemoveId={uc03RemoveMemberId}
            updatedBanner={uc03UpdatedBanner}
            onNavigatePage={navigateUC03Page}
            onSelectGroup={setSelectedGroupId}
            onAddMemberByEmail={handleAddMemberByEmail}
            onRemoveMember={handleRemoveMember}
          />
        );
      case 'UC04':
        return (
          <UC04ClaimBillItemScreen
            debtor={debtorActor}
            groups={groups}
            bills={bills}
            accounts={accounts}
            onSubmitClaim={handleSubmitClaim}
          />
        );
      case 'UC05':
        return (
          <UC05ViewTotalDebtScreen
            debtor={debtorActor}
            groups={groups}
            bills={bills}
            debts={debts}
            onNavigateUseCase={setActiveUseCaseId}
            onLogout={handleLogout}
          />
        );
      case 'UC06':
        return (
          <UC06ScanFullBillScreen
            groups={groups}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
            onCreateBill={handleCreateBill}
          />
        );
      case 'UC07':
        return (
          <UC07ConfirmPaymentScreen
            groups={groups}
            bills={bills}
            debts={debts}
            accounts={accounts}
            selectedGroupId={selectedGroupId}
            onApproveDebt={handleApproveDebt}
            onRejectDebt={handleRejectDebt}
          />
        );
      case 'UC08':
        return (
          <UC08SendProofScreen
            debtor={debtorActor}
            groups={groups}
            debts={debts}
            onSubmitProof={handleSubmitProof}
          />
        );
      case 'UC09':
        return (
          <UC09SendNotificationScreen
            currentUser={currentUser.role === 'admin' ? payerActor : currentUser}
            groups={groups}
            accounts={accounts}
            debts={debts}
            notifications={notifications}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
            onSendNotification={handleSendNotification}
          />
        );
      case 'UC10':
        return <UC10ViewActivityLogScreen logs={activityLogs} groups={groups} />;
      case 'UC11':
        return (
          <UC11ManageAccountsScreen
            admin={adminActor}
            accounts={accounts}
            groups={groups}
            debts={debts}
            onCreateStudentAccount={handleCreateStudentAccount}
            onUpdateStudentProfile={handleUpdateStudentProfile}
            onToggleStatus={handleToggleAccountStatus}
            onLogout={handleLogout}
          />
        );
    }
  };

  const filteredUseCases = USE_CASES.filter(
    (uc) => actorFilter === 'all' || uc.actors.includes(actorFilter)
  );
  const activeUseCase = USE_CASES.find((uc) => uc.id === activeUseCaseId) || USE_CASES[0];

  const handleNavClick = (targetView: WorkspaceView, filter: ActorFilter) => {
    setViewMode(targetView);
    setActorFilter(filter);
    if (filter !== 'all') {
      const firstMatch = USE_CASES.find((uc) => uc.actors.includes(filter));
      if (firstMatch && !activeUseCase.actors.includes(filter)) {
        setActiveUseCaseId(firstMatch.id);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('studio', 'all');
          }}
          className="text-xl font-bold tracking-tight text-[#5E60CE] whitespace-nowrap shrink-0"
        >
          SplitMate
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleNavClick('studio', 'all')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              viewMode === 'studio' && actorFilter === 'all'
                ? 'border-[#5E60CE] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Interactive Studio
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('gallery', 'all')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              viewMode === 'gallery' && actorFilter === 'all'
                ? 'border-[#5E60CE] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            All 11 Screens
          </button>
          <button
            type="button"
            onClick={() => handleNavClick(viewMode, 'payer')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              actorFilter === 'payer'
                ? 'border-[#5E60CE] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Payer Flow
          </button>
          <button
            type="button"
            onClick={() => handleNavClick(viewMode, 'debtor')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              actorFilter === 'debtor'
                ? 'border-[#5E60CE] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Debtor Flow
          </button>
          <button
            type="button"
            onClick={() => handleNavClick(viewMode, 'admin')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              actorFilter === 'admin'
                ? 'border-[#5E60CE] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            System Admin
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleResetDemo}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#5E60CE] hover:bg-[#4E50B8] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
          </button>
        </div>
      </header>

      {/* Mobile Navigation Switcher */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setViewMode('studio')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
            viewMode === 'studio' ? 'bg-[#5E60CE] text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          Interactive Studio
        </button>
        <button
          type="button"
          onClick={() => setViewMode('gallery')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
            viewMode === 'gallery' ? 'bg-[#5E60CE] text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          All 11 Screens
        </button>
      </div>

      {/* Main Content Area */}
      {viewMode === 'studio' ? (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Rail: All 11 Use Cases Directory */}
            <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div>
                  <h1 className="text-sm font-bold text-slate-900">11 Use Case Screens</h1>
                  <p className="text-xs text-slate-500 mt-0.5">SRS v1.2 Functional Suite</p>
                </div>
                <span className="text-xs font-mono font-semibold text-[#5E60CE] tabular-nums">
                  {filteredUseCases.length}/11
                </span>
              </div>

              <div className="space-y-1">
                {filteredUseCases.map((uc) => {
                  const isActive = uc.id === activeUseCase.id;
                  return (
                    <button
                      key={uc.id}
                      type="button"
                      onClick={() => selectUseCase(uc.id)}
                      className={`w-full min-h-[48px] px-3 py-2.5 rounded-xl text-left transition-colors flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-indigo-50 text-[#5E60CE]'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {uc.number}. {uc.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {uc.actorLabel} · {uc.priority}
                        </div>
                      </div>
                      {isActive && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Center Stage: Active Mobile UI Preview */}
            <section className="lg:col-span-5 flex flex-col items-center">
              <div className="mb-3 text-center">
                <p className="text-xs font-semibold text-[#5E60CE]">
                  {activeUseCase.number} · {activeUseCase.screenTitle}
                </p>
                <h2 className="text-lg font-bold text-slate-900">{activeUseCase.name}</h2>
              </div>

              {activeUseCase.id === 'UC03' && (
                <div className="mb-3 w-full max-w-[390px] p-1 bg-slate-200/70 rounded-xl grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'main', label: 'Manage Group' },
                      { id: 'add', label: 'Add Member' },
                      { id: 'remove', label: 'Remove Member' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => navigateUC03Page(tab.id, null, false)}
                      className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                        uc03Page === tab.id || (uc03Page === 'groups' && tab.id === 'main')
                          ? 'bg-white text-[#5E60CE] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              <PhoneFrame>{renderUseCaseScreen(activeUseCase.id)}</PhoneFrame>
            </section>

            {/* Right Panel: SRS Specification & Traceability */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {activeUseCase.number} · Priority: {activeUseCase.priority} · Actors: {activeUseCase.actorLabel}
                  </p>
                  <h3 className="text-xl font-bold text-slate-900 mt-1 text-balance">
                    {activeUseCase.name}
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {activeUseCase.objective}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">Preconditions</p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">{activeUseCase.preconditions}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">User Requirement</p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">{activeUseCase.urRef}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">System Requirement</p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">{activeUseCase.srRef}</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-semibold text-slate-900">SRS Constraints &amp; Business Rules</p>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {activeUseCase.nfrNotes.map((note, idx) => (
                      <li key={idx} className="leading-relaxed">
                        • {note}
                      </li>
                    ))}
                  </ul>
                </div>

                {activeUseCase.relatedNext && activeUseCase.relatedNext.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-900">Connected Use Cases</p>
                    <div className="flex flex-wrap gap-2">
                      {activeUseCase.relatedNext.map((nextId) => {
                        const target = USE_CASES.find((u) => u.id === nextId);
                        if (!target) return null;
                        return (
                          <button
                            key={nextId}
                            type="button"
                            onClick={() => setActiveUseCaseId(nextId)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-xs font-semibold text-slate-800 hover:text-[#5E60CE] transition-colors flex items-center gap-1.5"
                          >
                            <span>
                              {target.number}: {target.name}
                            </span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Active Session Snapshot */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 text-xs">
                <p className="font-bold text-slate-900">Live Shared State</p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <p className="text-slate-500">Signed-in User</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {currentUser.username} ({currentUser.role})
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Active Groups</p>
                    <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {groups.filter((g) => g.isActive).length} groups · {bills.length} bills
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Pending Proofs</p>
                    <p className="font-semibold text-amber-600 mt-0.5 tabular-nums">
                      {debts.filter((d) => d.status === 'pending').length} awaiting review
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Activity Records</p>
                    <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {activityLogs.length} entries
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </main>
      ) : (
        /* All 11 Screens Side-by-Side Gallery View */
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 text-balance">
                SplitMate Complete 11-Use-Case Interface Suite
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Consistent design tokens, typography, and shared live state across all 11 functional screens from the SRS.
              </p>
            </div>
            <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              Showing {filteredUseCases.length} of 11 use case screens
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            {filteredUseCases.map((uc) => (
              <div key={uc.id} className="flex flex-col space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {uc.number}. {uc.name}
                    </h2>
                    <p className="text-xs text-slate-500 truncate">
                      {uc.actorLabel} · {uc.screenTitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectUseCase(uc.id);
                      setViewMode('studio');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-white border border-slate-200 hover:border-[#5E60CE] text-xs font-semibold text-slate-700 hover:text-[#5E60CE] transition-colors shrink-0"
                  >
                    Focus
                  </button>
                </div>

                {uc.id === 'UC03' && (
                  <div className="p-1 bg-slate-200/70 rounded-xl grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'main', label: 'Manage Group' },
                        { id: 'add', label: 'Add Member' },
                        { id: 'remove', label: 'Remove Member' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => navigateUC03Page(tab.id, null, false)}
                        className={`min-h-[32px] px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                          uc03Page === tab.id || (uc03Page === 'groups' && tab.id === 'main')
                            ? 'bg-white text-[#5E60CE] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                <PhoneFrame compact>{renderUseCaseScreen(uc.id)}</PhoneFrame>
              </div>
            ))}
          </div>
        </main>
      )}
    </div>
  );
}
