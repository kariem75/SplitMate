import type {
  AccountStatus,
  ActivityLogEntry,
  Bill,
  DebtRecord,
  DebtSummaryResponse,
  Group,
  NotificationRecord,
  ProofMethod,
  UserAccount,
  UserRole,
} from '../types/splitmate';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:4000').replace(/\/$/, '');

export type TokenProvider = () => Promise<string | null>;

let getIdTokenFn: TokenProvider = async () => null;

export function setApiTokenProvider(provider: TokenProvider): void {
  getIdTokenFn = provider;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getIdTokenFn();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const splitmateApi = {
  // Health check
  health: () =>
    request<{ ok: boolean; firebaseReady: boolean; geminiConfigured: boolean }>('/health'),

  // UC01: Auth sync & FCM token
  syncAccount: (payload: {
    pdpaConsented?: boolean;
    requestedRole?: UserRole;
    name?: string;
  }) =>
    request<{ account: UserAccount }>('/api/auth/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  registerPushToken: (token: string) =>
    request<{ ok: boolean }>('/api/auth/fcm-token', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  // UC02 & UC03: Groups
  getGroups: () =>
    request<{
      groups: Group[];
      members: Record<string, Pick<UserAccount, 'id' | 'username' | 'name' | 'email' | 'role' | 'status'>>;
    }>('/api/groups'),

  createGroup: (groupName: string) =>
    request<{ group: Group }>('/api/groups', {
      method: 'POST',
      body: JSON.stringify({ groupName }),
    }),

  joinGroupByCode: (inviteCode: string) =>
    request<{ group: Group }>('/api/groups/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    }),

  addGroupMember: (groupId: string, email: string) =>
    request<{ group: Group }>(`/api/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  removeGroupMember: (groupId: string, memberId: string) =>
    request<{ group: Group }>(`/api/groups/${groupId}/members/${memberId}`, {
      method: 'DELETE',
    }),

  closeGroup: (groupId: string) =>
    request<{ group: Group }>(`/api/groups/${groupId}/close`, {
      method: 'POST',
    }),

  // UC06 & UC04: Bills & Receipt Scanning
  getBills: (groupId?: string) =>
    request<{ bills: Bill[] }>(groupId ? `/api/bills?groupId=${encodeURIComponent(groupId)}` : '/api/bills'),

  scanReceipt: (imageBase64: string, mimeType: string) =>
    request<{
      title: string;
      items: Array<{ itemName: string; itemPrice: number; quantity: number }>;
      totalAmount: number;
    }>('/api/bills/scan', {
      method: 'POST',
      body: JSON.stringify({ imageBase64, mimeType }),
    }),

  createBill: (payload: {
    groupId: string;
    title: string;
    items: Array<{ itemName: string; itemPrice: number; quantity?: number }>;
    receiptImageUrl: string;
  }) =>
    request<{ bill: Bill }>('/api/bills', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimBillItems: (billId: string, selectedItemIds: string[]) =>
    request<{ bill: Bill; debts: DebtRecord[] }>(`/api/bills/${billId}/claim`, {
      method: 'POST',
      body: JSON.stringify({ selectedItemIds }),
    }),

  // UC05, UC07, UC08: Debts & Transaction Proofs
  getDebts: () => request<{ debts: DebtRecord[] }>('/api/debts'),

  getDebtSummary: () => request<DebtSummaryResponse>('/api/debts/summary'),

  submitProof: (
    debtId: string,
    payload: { method: ProofMethod; proofImageUrl?: string; note?: string }
  ) =>
    request<{ debt: DebtRecord }>(`/api/debts/${debtId}/proof`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewProof: (debtId: string, decision: 'approve' | 'reject', reason?: string) =>
    request<{ debt: DebtRecord }>(`/api/debts/${debtId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    }),

  // UC09: Notifications
  getNotifications: () => request<{ notifications: NotificationRecord[] }>('/api/notifications'),

  sendManualNotification: (payload: {
    groupId: string;
    recipientId: string;
    message: string;
  }) =>
    request<{ notification: NotificationRecord }>('/api/notifications/manual', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // UC10: Activity Log
  getActivityLogs: (groupId?: string) =>
    request<{ logs: ActivityLogEntry[] }>(
      groupId ? `/api/activity-logs?groupId=${encodeURIComponent(groupId)}` : '/api/activity-logs'
    ),

  // UC11: Admin Account Management (UC12 excluded)
  getStudents: () => request<{ students: UserAccount[] }>('/api/admin/students'),

  checkStudentObligations: (id: string) =>
    request<{ blocked: boolean; reasons: string[] }>(`/api/admin/students/${id}/obligations`),

  createStudent: (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    role: UserRole;
  }) =>
    request<{ student: UserAccount }>('/api/admin/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStudent: (
    id: string,
    payload: { name?: string; email?: string; status?: AccountStatus; role?: UserRole }
  ) =>
    request<{ student: UserAccount }>(`/api/admin/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
