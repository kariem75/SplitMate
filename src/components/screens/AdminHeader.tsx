import React from 'react';
import { LogOut } from 'lucide-react';

interface AdminHeaderProps {
  onLogout: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({ onLogout }) => {
  return (
    <div className="bg-white border-b border-slate-100 shrink-0">
      <div className="px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#5E60CE] text-white flex items-center justify-center text-sm font-bold shrink-0">
            A
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">System Administration</h2>
            <p className="text-[11px] text-slate-500 truncate">
              System Admin · Student Account Operations
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors shrink-0"
        >
          <LogOut className="w-3.5 h-3.5 text-slate-500" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};
