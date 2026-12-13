import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface UC03PageHeaderProps {
  title: string;
  onBack?: () => void;
}

export const UC03PageHeader: React.FC<UC03PageHeaderProps> = ({ title, onBack }) => (
  <div className="bg-white px-3 py-2.5 border-b border-slate-100 grid grid-cols-[44px_1fr_44px] items-center shrink-0 min-h-[52px]">
    <div>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      )}
    </div>
    <h2 className="text-base font-bold text-slate-900 text-center truncate">{title}</h2>
    <div />
  </div>
);
