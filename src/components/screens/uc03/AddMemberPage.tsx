import React, { useState } from 'react';
import { Group } from '../../../types/splitmate';
import { UC03PageHeader } from './PageHeader';

interface AddMemberPageProps {
  group: Group;
  defaultEmail?: string;
  onAddMemberByEmail: (groupId: string, email: string) => { ok: boolean; error?: string };
  onComplete: () => void;
  onCancel: () => void;
}

export const AddMemberPage: React.FC<AddMemberPageProps> = ({
  group,
  defaultEmail = 'aina@student.upm.edu.my',
  onAddMemberByEmail,
  onComplete,
  onCancel,
}) => {
  const [emailInput, setEmailInput] = useState(defaultEmail);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const result = onAddMemberByEmail(group.id, emailInput);
    if (!result.ok) {
      setFormError(result.error || 'Could not add member.');
      return;
    }
    onComplete();
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      <UC03PageHeader title="Add Member" onBack={onCancel} />
      <form onSubmit={handleSubmit} className="p-4 space-y-4 flex-1">
        <div>
          <label htmlFor="member-email-input" className="block text-xs font-semibold text-slate-800 mb-2">
            Member email
          </label>
          <input
            id="member-email-input"
            type="email"
            value={emailInput}
            onChange={(e) => {
              setEmailInput(e.target.value);
              setFormError(null);
            }}
            placeholder="aina@student.upm.edu.my"
            className="w-full h-12 px-3.5 text-sm bg-slate-100/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5E60CE]/25 focus:border-[#5E60CE]"
          />
          {formError && <p className="text-xs text-red-600 mt-2">{formError}</p>}
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-sm font-semibold transition-colors"
          >
            Add
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full h-12 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-800 text-sm font-semibold transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};
