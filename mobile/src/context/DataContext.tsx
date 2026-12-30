import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { splitmateApi } from '../services/api';
import type {
  ActivityLogEntry,
  Bill,
  DebtRecord,
  DebtSummaryResponse,
  Group,
  NotificationRecord,
  UserAccount,
} from '../types/splitmate';
import { useAuth } from './AuthContext';

export type MemberSummary = Pick<
  UserAccount,
  'id' | 'username' | 'name' | 'email' | 'role' | 'status'
>;

interface DataContextValue {
  groups: Group[];
  members: Record<string, MemberSummary>;
  bills: Bill[];
  debts: DebtRecord[];
  debtSummary: DebtSummaryResponse;
  notifications: NotificationRecord[];
  activityLogs: ActivityLogEntry[];
  loading: boolean;
  error: string | null;
  selectedGroupId: string | null;
  setSelectedGroupId: (id: string | null) => void;
  refreshAll: () => Promise<void>;
}

const EMPTY_SUMMARY: DebtSummaryResponse = {
  totalOutstanding: 0,
  totalSettled: 0,
  groupBreakdown: [],
};

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { account } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [members, setMembers] = useState<Record<string, MemberSummary>>({});
  const [bills, setBills] = useState<Bill[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [debtSummary, setDebtSummary] = useState<DebtSummaryResponse>(EMPTY_SUMMARY);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    if (!account || account.role === 'admin') return;
    setLoading(true);
    setError(null);
    try {
      const [grpRes, billRes, debtRes, sumRes, notifRes, logRes] = await Promise.all([
        splitmateApi.getGroups(),
        splitmateApi.getBills(),
        splitmateApi.getDebts(),
        splitmateApi.getDebtSummary(),
        splitmateApi.getNotifications(),
        splitmateApi.getActivityLogs(),
      ]);

      setGroups(grpRes.groups);
      setMembers(grpRes.members);
      setBills(billRes.bills);
      setDebts(debtRes.debts);
      setDebtSummary(sumRes);
      setNotifications(notifRes.notifications);
      setActivityLogs(logRes.logs);

      setSelectedGroupId((prev) => {
        if (prev && grpRes.groups.some((g) => g.id === prev)) return prev;
        return grpRes.groups.find((g) => g.isActive)?.id || grpRes.groups[0]?.id || null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync SplitMate data.');
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => {
    if (account && account.role !== 'admin') {
      refreshAll();
    } else {
      setGroups([]);
      setMembers({});
      setBills([]);
      setDebts([]);
      setDebtSummary(EMPTY_SUMMARY);
      setNotifications([]);
      setActivityLogs([]);
      setSelectedGroupId(null);
    }
  }, [account, refreshAll]);

  return (
    <DataContext.Provider
      value={{
        groups,
        members,
        bills,
        debts,
        debtSummary,
        notifications,
        activityLogs,
        loading,
        error,
        selectedGroupId,
        setSelectedGroupId,
        refreshAll,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useSplitMateData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useSplitMateData must be used inside DataProvider');
  }
  return ctx;
}
