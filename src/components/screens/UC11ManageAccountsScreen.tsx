import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lock,
  Plus,
  Search,
  Shield,
  X,
} from 'lucide-react';
import {
  AccountStatus,
  DebtRecord,
  Group,
  UserAccount,
} from '../../types/splitmate';
import { AdminHeader } from './AdminHeader';

interface UC11ManageAccountsScreenProps {
  admin: UserAccount;
  accounts: UserAccount[];
  groups: Group[];
  debts: DebtRecord[];
  onCreateStudentAccount: (data: {
    name: string;
    username: string;
    email: string;
  }) => void;
  onUpdateStudentProfile: (
    id: string,
    data: { name: string; email: string; status: AccountStatus }
  ) => void;
  onToggleStatus: (id: string, nextStatus: AccountStatus) => void;
  onLogout: () => void;
}

interface ObligationCheck {
  blocked: boolean;
  reasons: string[];
}

export const UC11ManageAccountsScreen: React.FC<UC11ManageAccountsScreenProps> = ({
  admin,
  accounts,
  groups,
  debts,
  onCreateStudentAccount,
  onUpdateStudentProfile,
  onToggleStatus,
  onLogout,
}) => {
  // Separate student accounts from restricted System Admin operators (Role Boundary)
  const studentAccounts = useMemo(
    () => accounts.filter((a) => a.role !== 'admin'),
    [accounts]
  );
  const adminAccounts = useMemo(
    () => accounts.filter((a) => a.role === 'admin'),
    [accounts]
  );
  const activeAdminCount = adminAccounts.filter((a) => a.status === 'active').length;

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');

  // Form state (Create or Edit Profile)
  const [formMode, setFormMode] = useState<'none' | 'create' | 'edit'>('none');
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [statusInput, setStatusInput] = useState<AccountStatus>('active');
  const [formError, setFormError] = useState<string | null>(null);

  // Suspend confirmation & obligation guard state
  const [pendingSuspendAccount, setPendingSuspendAccount] = useState<UserAccount | null>(null);
  const [suspendCheck, setSuspendCheck] = useState<ObligationCheck | null>(null);

  // Feedback toast
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentAccounts.filter((acc) => {
      const matchesStatus = statusFilter === 'all' || acc.status === statusFilter;
      const matchesQuery =
        !q ||
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [studentAccounts, searchQuery, statusFilter]);

  /**
   * Safety Check: Before suspending a student account, verify no active unsettled
   * debts or open group payer obligations exist.
   * // API: GET /api/admin/students/:id/obligations
   */
  const evaluateAccountObligations = (target: UserAccount): ObligationCheck => {
    const reasons: string[] = [];

    // 1. Check unsettled or pending debtor balances owed by this student
    const openDebts = debts.filter(
      (d) => d.debtorId === target.id && d.status !== 'settled'
    );
    if (openDebts.length > 0) {
      const totalOwed = openDebts.reduce((sum, d) => sum + d.debtAmount, 0);
      const groupNames = Array.from(
        new Set(
          openDebts
            .map((d) => groups.find((g) => g.id === d.groupId)?.groupName)
            .filter(Boolean)
        )
      );
      reasons.push(
        `Unsettled debt balance of RM${totalOwed.toFixed(2)} across ${groupNames.join(', ')}.`
      );
    }

    // 2. Check active groups where this student is the group Payer with open debts
    const openPayerGroups = groups.filter(
      (g) =>
        g.isActive &&
        g.payerId === target.id &&
        debts.some((d) => d.groupId === g.id && d.status !== 'settled')
    );
    if (openPayerGroups.length > 0) {
      reasons.push(
        `Active group Payer with unresolved bills in: ${openPayerGroups
          .map((g) => g.groupName)
          .join(', ')}.`
      );
    }

    return {
      blocked: reasons.length > 0,
      reasons,
    };
  };

  const openCreateForm = () => {
    setFormMode('create');
    setEditingAccount(null);
    setNameInput('');
    setUsernameInput('');
    setEmailInput('');
    setStatusInput('active');
    setFormError(null);
    setPendingSuspendAccount(null);
    setNotice(null);
  };

  const openEditForm = (acc: UserAccount) => {
    setFormMode('edit');
    setEditingAccount(acc);
    setNameInput(acc.name);
    setUsernameInput(acc.username);
    setEmailInput(acc.email);
    setStatusInput(acc.status);
    setFormError(null);
    setPendingSuspendAccount(null);
    setNotice(null);
  };

  const requestSuspendFlow = (acc: UserAccount) => {
    // Lockout guard: System Admin cannot suspend self or last active admin
    if (acc.id === admin.id) {
      setNotice({
        type: 'error',
        text: 'Self-deactivation is blocked to prevent System Admin lockout.',
      });
      return;
    }
    if (acc.role === 'admin' && activeAdminCount <= 1) {
      setNotice({
        type: 'error',
        text: 'Cannot suspend the last active System Administrator.',
      });
      return;
    }

    const check = evaluateAccountObligations(acc);
    setPendingSuspendAccount(acc);
    setSuspendCheck(check);
    setFormMode('none');
    setNotice(null);
  };

  const handleConfirmSuspend = () => {
    if (!pendingSuspendAccount || suspendCheck?.blocked) return;
    // API: PATCH /api/admin/students/:id/status { status: 'suspended' }
    onToggleStatus(pendingSuspendAccount.id, 'suspended');
    setNotice({
      type: 'success',
      text: `Account "${pendingSuspendAccount.username}" has been suspended.`,
    });
    setPendingSuspendAccount(null);
    setSuspendCheck(null);
  };

  const handleActivateAccount = (acc: UserAccount) => {
    // API: PATCH /api/admin/students/:id/status { status: 'active' }
    onToggleStatus(acc.id, 'active');
    setNotice({
      type: 'success',
      text: `Account "${acc.username}" reactivated.`,
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim().toLowerCase();

    if (cleanName.length < 2) {
      setFormError('Full Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid student email address.');
      return;
    }

    const duplicateEmail = accounts.find(
      (a) => a.email.toLowerCase() === cleanEmail && a.id !== editingAccount?.id
    );
    if (duplicateEmail) {
      setFormError('This student email is already registered to another account.');
      return;
    }

    if (formMode === 'create') {
      const derivedUsername =
        (usernameInput.trim() || cleanEmail.split('@')[0]).replace(/[^a-z0-9._-]/gi, '');
      if (!derivedUsername) {
        setFormError('Please enter a valid username.');
        return;
      }
      if (accounts.some((a) => a.username.toLowerCase() === derivedUsername.toLowerCase())) {
        setFormError(`Username "${derivedUsername}" is already taken.`);
        return;
      }

      // API: POST /api/admin/students { name, username, email }
      onCreateStudentAccount({
        name: cleanName,
        username: derivedUsername,
        email: cleanEmail,
      });
      setNotice({
        type: 'success',
        text: `Student profile "${cleanName}" created (SR-11).`,
      });
      setFormMode('none');
      return;
    }

    if (formMode === 'edit' && editingAccount) {
      // Role boundary: never allow changing student role to/from admin here
      if (editingAccount.status === 'active' && statusInput === 'suspended') {
        const check = evaluateAccountObligations(editingAccount);
        if (check.blocked) {
          setFormError(
            `Cannot change status to Suspended: ${check.reasons.join(' ')}`
          );
          return;
        }
      }

      // API: PATCH /api/admin/students/:id { name, email, status }
      onUpdateStudentProfile(editingAccount.id, {
        name: cleanName,
        email: cleanEmail,
        status: statusInput,
      });
      setNotice({
        type: 'success',
        text: `Updated profile for "${editingAccount.username}".`,
      });
      setFormMode('none');
      setEditingAccount(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F8FAFC]">
      <AdminHeader onLogout={onLogout} />

      <div className="p-4 space-y-4 flex-1">
        {/* Section Title + Create Student Account CTA matching Stitch UI */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Student Accounts</h3>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {studentAccounts.length} registered student profiles
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Student Account</span>
          </button>
        </div>

        {/* Search & Status Filter Bar */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name or email..."
              className="w-full h-10 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#5E60CE]"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/60 rounded-xl">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'suspended', label: 'Suspended' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[34px] text-[11px] font-semibold rounded-lg transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Notice Feedback Banner */}
        {notice && (
          <div
            className={`p-3 rounded-xl border flex items-start gap-2 text-xs ${
              notice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            {notice.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Suspend Confirmation & Unsettled Debt / Obligation Guard Card */}
        {pendingSuspendAccount && suspendCheck && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    suspendCheck.blocked ? 'text-red-600' : 'text-amber-600'
                  }`}
                />
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    {suspendCheck.blocked
                      ? `Cannot Suspend ${pendingSuspendAccount.name}`
                      : `Confirm Suspend Account (${pendingSuspendAccount.username})`}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {pendingSuspendAccount.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingSuspendAccount(null);
                  setSuspendCheck(null);
                }}
                aria-label="Close confirmation"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {suspendCheck.blocked ? (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-1.5 text-xs text-red-700">
                <p className="font-semibold">
                  Resolve active obligations before suspending this account:
                </p>
                {suspendCheck.reasons.map((reason, idx) => (
                  <p key={idx} className="text-[11px] leading-relaxed">
                    • {reason}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed">
                No unsettled debts or open group obligations found. Suspending this account will prevent sign-in until reactivated by an administrator.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPendingSuspendAccount(null);
                  setSuspendCheck(null);
                }}
                className="h-10 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-800 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={suspendCheck.blocked}
                onClick={handleConfirmSuspend}
                className="h-10 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors"
              >
                Confirm Suspend
              </button>
            </div>
          </div>
        )}

        {/* Create / Edit Student Account Card matching Stitch UI */}
        {formMode !== 'none' && (
          <form
            onSubmit={handleFormSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900">
                {formMode === 'create'
                  ? 'Create Student Account'
                  : `Edit Student Account (${editingAccount?.username})`}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setFormMode('none');
                  setEditingAccount(null);
                }}
                aria-label="Close form"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="student-fullname" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Full Name
              </label>
              <input
                id="student-fullname"
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g., Siti Nurhaliza"
                className="w-full h-11 px-3 text-xs bg-indigo-50/40 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#5E60CE]"
              />
            </div>

            {formMode === 'create' && (
              <div>
                <label htmlFor="student-username" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Username
                </label>
                <input
                  id="student-username"
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="Optional (auto-derived from email)"
                  className="w-full h-11 px-3 text-xs bg-indigo-50/40 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#5E60CE]"
                />
              </div>
            )}

            <div>
              <label htmlFor="student-email" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Student Email
              </label>
              <input
                id="student-email"
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="name@student.upm.edu.my"
                className="w-full h-11 px-3 text-xs bg-indigo-50/40 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#5E60CE]"
              />
            </div>

            {formMode === 'edit' && (
              <div>
                <label htmlFor="student-status" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Account Status
                </label>
                <select
                  id="student-status"
                  value={statusInput}
                  onChange={(e) => setStatusInput(e.target.value as AccountStatus)}
                  className="w-full h-11 px-3 text-xs bg-indigo-50/40 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#5E60CE]"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            )}

            {/* Group Role Boundary Notice matching Stitch UI */}
            <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 flex items-start gap-2 text-[11px] text-slate-600">
              <Info className="w-4 h-4 shrink-0 text-[#5E60CE] mt-0.5" />
              <span>
                Group payer and debtor roles are managed within bill groups rather than forced globally.
              </span>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-xs font-semibold transition-colors"
            >
              {formMode === 'create' ? 'Create Student Account' : 'Apply Changes'}
            </button>
          </form>
        )}

        {/* Student Account Cards List matching Stitch UI */}
        <div className="space-y-2.5">
          {filteredStudents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center text-xs text-slate-500">
              No student profiles match your search filter.
            </div>
          ) : (
            filteredStudents.map((acc) => {
              const isActive = acc.status === 'active';
              return (
                <div
                  key={acc.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{acc.name}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{acc.email}</p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {isActive ? 'Active' : 'Suspended'}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(acc)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                    >
                      Edit Profile
                    </button>
                    {isActive ? (
                      <button
                        type="button"
                        onClick={() => requestSuspendFlow(acc)}
                        className="min-h-[34px] px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition-colors"
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleActivateAccount(acc)}
                        className="min-h-[34px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
                      >
                        Activate
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* System Administrators Lockout Guard Card matching Stitch UI */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[#5E60CE]" />
              <span>System Administrators</span>
            </h4>
            <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-[#5E60CE] text-[11px] font-semibold tabular-nums">
              {activeAdminCount} Active
            </span>
          </div>

          <p className="text-xs text-slate-600">
            Signed in as <span className="font-bold text-slate-900">{admin.username}</span> (Restricted Operator).
          </p>

          <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#5E60CE] shrink-0" />
              <span>Self-deactivation disabled to prevent admin lockout</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
