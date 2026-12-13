import React from 'react';
import { ArrowLeft, Wifi, Battery, Signal } from 'lucide-react';
import { UserAccount } from '../types/splitmate';

interface PhoneFrameProps {
  children: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export const PhoneFrame: React.FC<PhoneFrameProps> = ({ children, compact = false, className = '' }) => {
  return (
    <div
      className={`bg-white border border-slate-200 shadow-sm flex flex-col overflow-hidden ${
        compact ? 'rounded-2xl w-full h-[640px]' : 'rounded-[32px] w-full max-w-[390px] h-[740px] shadow-xl shadow-slate-900/5 border-slate-200/90'
      } ${className}`}
    >
      {/* Mobile OS Status Bar */}
      <div className="h-9 px-5 bg-white flex items-center justify-between text-[11px] font-semibold text-slate-800 shrink-0 select-none border-b border-slate-100">
        <span className="tabular-nums">12:46</span>
        <div className="flex items-center gap-1.5 text-slate-700">
          <Signal className="w-3.5 h-3.5" />
          <Wifi className="w-3.5 h-3.5" />
          <Battery className="w-4 h-4" />
        </div>
      </div>

      {/* Screen Viewport */}
      <div className="flex-1 overflow-y-auto mobile-scroll bg-[#F8FAFC] flex flex-col">
        {children}
      </div>
    </div>
  );
};

export const RoleAvatar: React.FC<{ role: UserAccount['role']; size?: 'sm' | 'md' }> = ({
  role,
  size = 'md',
}) => {
  const styles =
    role === 'payer'
      ? 'bg-[#5E60CE] text-white'
      : role === 'debtor'
      ? 'bg-[#10B981] text-white'
      : 'bg-[#F59E0B] text-white';
  const letter = role === 'payer' ? 'P' : role === 'debtor' ? 'D' : 'A';
  const dim = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm';

  return (
    <div className={`${dim} ${styles} rounded-full flex items-center justify-center font-bold shrink-0`}>
      {letter}
    </div>
  );
};

export const DashboardTopBar: React.FC<{
  user: UserAccount;
  subtitle: string;
  onLogout: () => void;
}> = ({ user, subtitle, onLogout }) => (
  <div className="bg-white px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
    <div className="flex items-center gap-2.5 min-w-0">
      <RoleAvatar role={user.role} />
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-900 truncate">{user.username}</p>
        <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
      </div>
    </div>
    <button
      type="button"
      onClick={onLogout}
      className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
    >
      Logout
    </button>
  </div>
);

export const SubScreenHeader: React.FC<{
  title: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}> = ({ title, onBack, rightAction }) => (
  <div className="bg-white px-3 py-2.5 border-b border-slate-100 flex items-center justify-between shrink-0 min-h-[52px]">
    <div className="flex items-center gap-1 min-w-0">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      )}
      <h2 className="text-base font-bold text-slate-900 truncate px-1">{title}</h2>
    </div>
    {rightAction && <div className="shrink-0">{rightAction}</div>}
  </div>
);
