export type UserRole = 'payer' | 'debtor' | 'admin';

export type AccountStatus = 'active' | 'suspended';

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  pdpaConsented: boolean;
  pdpaConsentedAt?: string;
  lastActive: string;
  photoUrl?: string;
}

export interface Group {
  id: string;
  groupName: string;
  code: string;
  inviteCode: string;
  inviteLink: string;
  payerId: string;
  memberIds: string[];
  isActive: boolean;
  createdAt: string;
  closedAt?: string;
}

export interface BillItem {
  id: string;
  itemName: string;
  itemPrice: number;
  quantity: number;
  assignedTo: string[];
}

export type BillState =
  | 'Billed'
  | 'Transaction Viewed'
  | 'Bill Still Active'
  | 'Paid'
  | 'Billed Settled';

export interface Bill {
  id: string;
  groupId: string;
  title: string;
  totalAmount: number;
  isSettled: boolean;
  isActive: boolean;
  state: BillState;
  receiptImageUrl: string;
  createdBy: string;
  createdAt: string;
  items: BillItem[];
}

export type DebtStatus = 'unsettled' | 'pending' | 'settled' | 'rejected';

export type ProofMethod = 'bank_transfer' | 'cash';

export interface DebtRecord {
  id: string;
  groupId: string;
  billId: string;
  debtorId: string;
  payerId: string;
  debtAmount: number;
  status: DebtStatus;
  proofMethod?: ProofMethod;
  proofImageUrl?: string;
  proofNote?: string;
  submittedAt?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  preservedInLog?: boolean;
}

export interface NotificationRecord {
  id: string;
  groupId: string;
  senderId: string;
  recipientId: string;
  sentence: string;
  channel: 'FCM' | 'APNs' | 'In-App';
  createdAt: string;
  isRead: boolean;
}

export type ActivityCategory =
  | 'bill'
  | 'claim'
  | 'proof'
  | 'settlement'
  | 'group'
  | 'notification'
  | 'system';

export interface ActivityLogEntry {
  id: string;
  groupId?: string;
  actorId: string;
  actorName: string;
  category: ActivityCategory;
  title: string;
  description: string;
  amount?: number;
  statusLabel: string;
  timestamp: string;
  preservedProofId?: string;
}

export interface GroupDebtBreakdown {
  groupId: string;
  groupName: string;
  code: string;
  outstanding: number;
  settled: number;
}

export interface DebtSummaryResponse {
  totalOutstanding: number;
  totalSettled: number;
  groupBreakdown: GroupDebtBreakdown[];
}
