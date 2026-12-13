import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { UserAccount } from '../../types/splitmate';

interface UC01LoginScreenProps {
  accounts: UserAccount[];
  currentUser: UserAccount;
  onLoginSuccess: (user: UserAccount) => void;
}

export const UC01LoginScreen: React.FC<UC01LoginScreenProps> = ({
  accounts,
  currentUser,
  onLoginSuccess,
}) => {
  const [identifier, setIdentifier] = useState(currentUser.username);
  const [password, setPassword] = useState('splitmate123');
  const [showPassword, setShowPassword] = useState(false);
  const [pdpaAccepted, setPdpaAccepted] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!identifier.trim()) {
      setErrorMsg('Please enter your registered username or student email.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters (NFR-SEC-01).');
      return;
    }
    if (!pdpaAccepted) {
      setErrorMsg('PDPA 2010 consent & Terms of Service acknowledgement is required.');
      return;
    }

    const found = accounts.find(
      (acc) =>
        acc.username.toLowerCase() === identifier.trim().toLowerCase() ||
        acc.email.toLowerCase() === identifier.trim().toLowerCase()
    );

    if (!found) {
      setErrorMsg('Invalid credentials. No matching account found in UserDatabase.');
      return;
    }
    if (found.status !== 'active') {
      setErrorMsg(`Account "${found.username}" has been suspended by System Admin.`);
      return;
    }

    setSuccessMsg(`Authenticated as ${found.username} (${found.role.toUpperCase()}). Redirecting to dashboard...`);
    onLoginSuccess(found);
  };

  const handleQuickFill = (acc: UserAccount) => {
    setIdentifier(acc.username);
    setPassword('splitmate123');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  return (
    <div className="flex-1 bg-white flex flex-col justify-between p-6">
      <div className="pt-4">
        {/* Brand Identity matching Figure 1 */}
        <div className="text-center mb-7">
          <h1 className="text-2xl font-bold tracking-tight text-[#5E60CE]">SplitMate</h1>
          <p className="text-xs text-slate-500 mt-1">Split bills, not friendships</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-id" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Username or Student Email
            </label>
            <input
              id="login-id"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter username or student email"
              className="w-full h-11 px-3.5 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5E60CE]/30 focus:border-[#5E60CE]"
            />
          </div>

          <div>
            <label htmlFor="login-pw" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-pw"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (min. 8 characters)"
                className="w-full h-11 pl-3.5 pr-11 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5E60CE]/30 focus:border-[#5E60CE]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-slate-500 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* OTH-LEG-01 & OTH-LEG-02 PDPA Consent */}
          <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={pdpaAccepted}
              onChange={(e) => setPdpaAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#5E60CE] focus:ring-[#5E60CE]"
            />
            <span className="text-[11px] leading-relaxed text-slate-600">
              I consent to personal data processing (Name &amp; Student Email) under{' '}
              <span className="font-semibold text-slate-800">Malaysia PDPA 2010</span> and accept that SplitMate holds no liability for external cash or bank transfers.
            </span>
          </label>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-sm font-semibold transition-colors shadow-sm active:scale-[0.99]"
          >
            Login
          </button>
        </form>

        {/* Quick Actor Switcher for Testing */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <p className="text-[11px] font-semibold text-slate-500 mb-2.5">Quick Fill Registered Accounts</p>
          <div className="grid grid-cols-2 gap-2">
            {accounts.slice(0, 4).map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => handleQuickFill(acc)}
                className={`min-h-[42px] px-3 py-1.5 text-left rounded-xl border text-xs transition-colors ${
                  identifier.toLowerCase() === acc.username.toLowerCase()
                    ? 'border-[#5E60CE] bg-indigo-50/70 text-[#5E60CE]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold truncate">{acc.username}</div>
                <div className="text-[10px] text-slate-500 capitalize">
                  {acc.role} {acc.status !== 'active' ? '· Suspended' : ''}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Security Footer */}
      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          <Lock className="w-3 h-3" />
          TLS/SSL · bcrypt
        </span>
        <span className="flex items-center gap-1">
          <ShieldCheck className="w-3 h-3" />
          No payment gateway
        </span>
      </div>
    </div>
  );
};
