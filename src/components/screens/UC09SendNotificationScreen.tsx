import React, { useState } from 'react';
import { Bell, CheckCircle2, Send } from 'lucide-react';
import { DebtRecord, Group, NotificationRecord, UserAccount } from '../../types/splitmate';
import { SubScreenHeader } from '../PhoneFrame';

interface UC09SendNotificationScreenProps {
  currentUser: UserAccount;
  groups: Group[];
  accounts: UserAccount[];
  debts: DebtRecord[];
  notifications: NotificationRecord[];
  selectedGroupId: string;
  onSelectGroup: (groupId: string) => void;
  onSendNotification: (groupId: string, recipientId: string, message: string) => void;
}

const QUICK_TEMPLATES = [
  'Reminder: Please settle your pending bill share when convenient.',
  'I have uploaded my transaction proof—please review and approve.',
  'New bill uploaded! Please claim your consumed items.',
];

export const UC09SendNotificationScreen: React.FC<UC09SendNotificationScreenProps> = ({
  currentUser,
  groups,
  accounts,
  debts,
  notifications,
  selectedGroupId,
  onSelectGroup,
  onSendNotification,
}) => {
  const activeGroups = groups.filter((g) => g.isActive);
  const activeGroup = activeGroups.find((g) => g.id === selectedGroupId) || activeGroups[0];

  const recipients = activeGroup
    ? activeGroup.memberIds
        .filter((id) => id !== currentUser.id)
        .map((id) => accounts.find((a) => a.id === id))
        .filter((a): a is UserAccount => Boolean(a))
    : [];

  const [recipientId, setRecipientId] = useState<string>(recipients[0]?.id || 'all');
  const [message, setMessage] = useState(
    `Reminder: Please settle your share for ${activeGroup?.groupName || 'foodcourt sri serdang'} (${
      activeGroup?.code || 'FC01'
    }).`
  );
  const [sentConfirm, setSentConfirm] = useState<string | null>(null);

  const getRecipientDueAmount = (userId: string) => {
    if (!activeGroup) return 0;
    return debts
      .filter((d) => d.groupId === activeGroup.id && d.debtorId === userId && d.status !== 'settled')
      .reduce((sum, d) => sum + d.debtAmount, 0);
  };

  const handleGroupChange = (groupId: string) => {
    onSelectGroup(groupId);
    const nextGroup = activeGroups.find((g) => g.id === groupId);
    if (nextGroup) {
      const nextRecipients = nextGroup.memberIds.filter((id) => id !== currentUser.id);
      setRecipientId(nextRecipients[0] || 'all');
      setMessage(`Reminder: Please settle your share for ${nextGroup.groupName} (${nextGroup.code}).`);
    }
    setSentConfirm(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !message.trim()) return;
    onSendNotification(activeGroup.id, recipientId, message.trim());
    const targetName =
      recipientId === 'all'
        ? 'all group members'
        : accounts.find((a) => a.id === recipientId)?.username || 'member';
    setSentConfirm(`Notification saved and sent to ${targetName}.`);
    setMessage('');
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F8FAFC]">
      <SubScreenHeader
        title="Send Notification"
        rightAction={
          activeGroup && (
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-[#5E60CE] font-mono text-xs font-semibold">
              {activeGroup.code}
            </span>
          )
        }
      />

      <div className="p-4 space-y-4 flex-1">
        {/* Active Group Card */}
        {activeGroup && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-400">Active Group</p>
              <h3 className="text-sm font-bold text-slate-900 truncate mt-0.5">{activeGroup.groupName}</h3>
              <p className="text-xs font-mono text-slate-500 mt-0.5">Code: {activeGroup.code}</p>
            </div>
            <select
              aria-label="Select group"
              value={activeGroup.id}
              onChange={(e) => handleGroupChange(e.target.value)}
              className="h-9 px-2.5 text-xs font-mono font-semibold bg-slate-100 border border-slate-200 rounded-xl text-slate-700 shrink-0"
            >
              {activeGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Composer Form (No Push Service Selector) */}
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
          <div>
            <label htmlFor="notif-recipient" className="block text-xs font-semibold text-slate-600 mb-1.5">
              Recipient
            </label>
            <select
              id="notif-recipient"
              value={recipientId}
              onChange={(e) => {
                setRecipientId(e.target.value);
                setSentConfirm(null);
              }}
              className="w-full h-11 px-3 text-xs font-medium bg-slate-100/80 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#5E60CE]"
            >
              {recipients.map((r) => {
                const due = getRecipientDueAmount(r.id);
                return (
                  <option key={r.id} value={r.id}>
                    {r.username} ({r.role}){due > 0 ? ` · RM ${due.toFixed(2)} due` : ''}
                  </option>
                );
              })}
              <option value="all">All Group Members</option>
            </select>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Quick Templates</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_TEMPLATES.map((tpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setMessage(tpl);
                    setSentConfirm(null);
                  }}
                  className="px-3 py-1.5 rounded-full bg-slate-100/80 border border-slate-200 hover:bg-indigo-50 hover:border-[#5E60CE]/40 text-xs font-medium text-slate-700 hover:text-[#5E60CE] transition-colors"
                >
                  {idx === 0 ? 'Payment Reminder' : idx === 1 ? 'Proof Uploaded' : 'Claim New Bill'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="notif-message" className="block text-xs font-semibold text-slate-600 mb-1.5">
              Message
            </label>
            <textarea
              id="notif-message"
              rows={3}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setSentConfirm(null);
              }}
              placeholder="Write a custom payment reminder..."
              className="w-full p-3 text-xs bg-indigo-50/40 border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5E60CE]/25 focus:border-[#5E60CE] leading-relaxed"
            />
          </div>

          {sentConfirm && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{sentConfirm}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!message.trim()}
            className="w-full h-12 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>Send Notification</span>
          </button>
        </form>

        {/* Notification History Repository */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-[#5E60CE]" />
            <span>Recent Delivered Reminders ({notifications.length})</span>
          </h4>
          <div className="space-y-2.5">
            {notifications.slice(0, 4).map((n) => {
              const sender = accounts.find((a) => a.id === n.senderId)?.username || 'user';
              const target =
                n.recipientId === 'all'
                  ? 'All Members'
                  : accounts.find((a) => a.id === n.recipientId)?.username || 'member';
              return (
                <div key={n.id} className="bg-white border border-slate-200 rounded-2xl p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {sender} <span className="text-slate-400 font-normal">→</span> {target}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {n.createdAt}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{n.sentence}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
