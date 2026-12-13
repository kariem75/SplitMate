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
  lastActive: string;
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
  retentionImagesCount?: number;
}

export interface BillItem {
  id: string;
  itemName: string;
  itemPrice: number;
  quantity: number;
  assignedTo: string[]; // array of userIds sharing or claiming this item
}

export type BillState = 'Billed' | 'Transaction Viewed' | 'Bill Still Active' | 'Paid' | 'Billed Settled';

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
}

export interface NotificationRecord {
  id: string;
  groupId: string;
  senderId: string;
  recipientId: string; // 'all' or specific userId
  sentence: string;
  channel: 'FCM' | 'APNs' | 'In-App';
  createdAt: string;
  isRead: boolean;
}

export type ActivityCategory = 'bill' | 'claim' | 'proof' | 'settlement' | 'group' | 'notification' | 'system';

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
  preservedProofId?: string; // NFR-SAFE-02: approved proofs preserved in log
}

export type UseCaseId =
  | 'UC01'
  | 'UC02'
  | 'UC03'
  | 'UC04'
  | 'UC05'
  | 'UC06'
  | 'UC07'
  | 'UC08'
  | 'UC09'
  | 'UC10'
  | 'UC11';

export interface UseCaseMetadata {
  id: UseCaseId;
  number: string;
  name: string;
  screenTitle: string;
  actors: UserRole[];
  actorLabel: string;
  priority: 'High' | 'Medium' | 'Low';
  objective: string;
  preconditions: string;
  urRef: string;
  srRef: string;
  nfrNotes: string[];
  relatedNext?: UseCaseId[];
}
