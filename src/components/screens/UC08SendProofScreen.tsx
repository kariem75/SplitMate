import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, Upload, WifiOff } from 'lucide-react';
import { DebtRecord, Group, UserAccount } from '../../types/splitmate';
import { SubScreenHeader } from '../PhoneFrame';
import { BankTransferSlipPreview } from '../ReceiptArtwork';

interface UC08SendProofScreenProps {
  debtor: UserAccount;
  groups: Group[];
  debts: DebtRecord[];
  onSubmitProof: (debtId: string, method: 'bank_transfer' | 'cash', note: string) => void;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const UC08SendProofScreen: React.FC<UC08SendProofScreenProps> = ({
  debtor,
  groups,
  debts,
  onSubmitProof,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const unsettledDebts = debts.filter(
    (d) => d.debtorId === debtor.id && d.status !== 'settled'
  );
  const [selectedDebtId, setSelectedDebtId] = useState(unsettledDebts[0]?.id || debts[0]?.id || '');
  const activeDebt = unsettledDebts.find((d) => d.id === selectedDebtId) || unsettledDebts[0];

  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [offlineQueued, setOfflineQueued] = useState(false);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setErrorMsg('Only JPEG or PNG screenshots are supported.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('File exceeds 5 MB limit. Please upload a compressed screenshot.');
      return;
    }
    setUploadedPreview(file.name);
  };

  const handleSelectSampleSlip = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadedPreview('duitnow_transfer_slip.png (420 KB)');
  };

  const handleSubmit = (method: 'bank_transfer' | 'cash') => {
    if (!activeDebt) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (method === 'bank_transfer' && !uploadedPreview) {
      setErrorMsg('Please upload a bank transfer receipt screenshot first, or choose Acknowledge Cash.');
      return;
    }

    // NFR-QUA-05: Graceful offline save & retry prompt
    if (simulateOffline) {
      setOfflineQueued(true);
      setErrorMsg('Connection lost during upload. Proof saved locally—tap Retry Upload when back online (NFR-QUA-05).');
      return;
    }

    setOfflineQueued(false);
    onSubmitProof(
      activeDebt.id,
      method,
      method === 'cash'
        ? 'Cash payment handed directly to Payer'
        : `Bank transfer receipt (${uploadedPreview})`
    );
    setSuccessMsg(
      method === 'cash'
        ? `Cash acknowledgement sent to Payer for RM${activeDebt.debtAmount.toFixed(2)}. Awaiting Payer approval.`
        : `Receipt proof uploaded for RM${activeDebt.debtAmount.toFixed(2)}. Payer notified for verification.`
    );
  };

  const activeGroup = groups.find((g) => g.id === activeDebt?.groupId);

  return (
    <div className="flex-1 flex flex-col bg-white">
      <SubScreenHeader
        title="Send Transaction Proof"
        rightAction={
          <button
            type="button"
            onClick={() => setSimulateOffline((prev) => !prev)}
            title="Test NFR-QUA-05 offline retry"
            className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1 ${
              simulateOffline
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <WifiOff className="w-3 h-3" />
            <span>{simulateOffline ? 'Offline' : 'Online'}</span>
          </button>
        }
      />

      <div className="p-5 space-y-4 flex-1">
        {activeDebt ? (
          <div>
            <label htmlFor="debt-select" className="block text-[11px] font-semibold text-slate-500 mb-1">
              Select Debt to Settle
            </label>
            <select
              id="debt-select"
              value={activeDebt.id}
              onChange={(e) => {
                setSelectedDebtId(e.target.value);
                setSuccessMsg(null);
              }}
              className="w-full h-11 px-3 text-xs font-medium bg-slate-100 border border-slate-200 rounded-xl text-slate-900"
            >
              {unsettledDebts.map((d) => {
                const grp = groups.find((g) => g.id === d.groupId);
                return (
                  <option key={d.id} value={d.id}>
                    {grp?.groupName} · RM{d.debtAmount.toFixed(2)} ({d.status})
                  </option>
                );
              })}
            </select>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Transfers occur externally via cash or direct bank transfer ({activeGroup?.groupName}).
            </p>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
            All your debts are settled. No pending proof required.
          </div>
        )}

        <p className="text-xs text-slate-500">
          Upload a screenshot of your bank transfer or acknowledge cash payment
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Upload Dropzone matching Figure 7 */}
        <button
          type="button"
          onClick={handleSelectSampleSlip}
          className="w-full py-7 px-4 border-2 border-dashed border-slate-300 hover:border-[#5E60CE] rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-[#5E60CE] transition-colors bg-slate-50/50"
        >
          <Upload className="w-7 h-7 text-slate-400" />
          <span className="text-xs font-medium">
            {uploadedPreview ? uploadedPreview : 'Tap to upload receipt screenshot'}
          </span>
          <span className="text-[10px] text-slate-400">JPEG/PNG · Max 5 MB</span>
        </button>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-xs font-semibold text-[#5E60CE] hover:underline"
          >
            Choose file from device
          </button>
        </div>

        {uploadedPreview && activeDebt && (
          <BankTransferSlipPreview
            compact
            amount={activeDebt.debtAmount}
            senderName={debtor.name.toUpperCase()}
          />
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-2 text-xs text-red-700">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            {offlineQueued && (
              <button
                type="button"
                onClick={() => {
                  setSimulateOffline(false);
                  setErrorMsg(null);
                  setOfflineQueued(false);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-amber-800 bg-amber-100 px-3 py-1.5 rounded-lg"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reconnect &amp; Retry Upload
              </button>
            )}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-700">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Dual Action Buttons matching Figure 7 */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={!activeDebt}
            onClick={() => handleSubmit('bank_transfer')}
            className="h-12 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
          >
            Submit Proof
          </button>
          <button
            type="button"
            disabled={!activeDebt}
            onClick={() => handleSubmit('cash')}
            className="h-12 rounded-xl bg-slate-100 hover:bg-slate-200/70 disabled:opacity-40 text-slate-800 text-xs font-semibold transition-colors leading-tight px-2"
          >
            Acknowledge Cash
          </button>
        </div>
      </div>
    </div>
  );
};
