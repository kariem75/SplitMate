import React, { useRef, useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, Plus, Trash2, Upload } from 'lucide-react';
import { Group } from '../../types/splitmate';
import { SubScreenHeader } from '../PhoneFrame';
import { ThermalReceiptPreview } from '../ReceiptArtwork';

interface ParsedItemDraft {
  id: string;
  itemName: string;
  itemPrice: string;
}

interface UC06ScanFullBillScreenProps {
  groups: Group[];
  selectedGroupId: string;
  onSelectGroup: (groupId: string) => void;
  onCreateBill: (
    groupId: string,
    title: string,
    items: { itemName: string; itemPrice: number }[],
    receiptLabel: string
  ) => void;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB constraint

export const UC06ScanFullBillScreen: React.FC<UC06ScanFullBillScreenProps> = ({
  groups,
  selectedGroupId,
  onSelectGroup,
  onCreateBill,
}) => {
  const activeGroups = groups.filter((g) => g.isActive);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [billTitle, setBillTitle] = useState('Bill #2 · Dinner');
  const [scanMode, setScanMode] = useState<'idle' | 'sample' | 'uploaded'>('idle');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [items, setItems] = useState<ParsedItemDraft[]>([
    { id: 'draft-1', itemName: 'nasi goreng kampung', itemPrice: '8.50' },
    { id: 'draft-2', itemName: 'milo ais', itemPrice: '3.50' },
    { id: 'draft-3', itemName: 'roti canai (2x)', itemPrice: '4.00' },
  ]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setErrorMsg('Unsupported format. Please upload a JPEG or PNG receipt image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg(
        `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 5 MB cloud storage limit.`
      );
      return;
    }

    setUploadedFileName(file.name);
    setScanMode('uploaded');
  };

  const handleSimulateScan = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadedFileName('receipt_sri_serdang.jpg (1.2 MB)');
    setScanMode('sample');
  };

  const handleAddRow = () => {
    setItems((prev) => [...prev, { id: `draft-${Date.now()}`, itemName: '', itemPrice: '0.00' }]);
  };

  const handleRemoveRow = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const parsedTotal = items.reduce((sum, item) => {
    const val = parseFloat(item.itemPrice);
    return sum + (Number.isFinite(val) ? val : 0);
  }, 0);

  const handlePublish = () => {
    setErrorMsg(null);
    const validItems = items
      .map((i) => ({ itemName: i.itemName.trim(), itemPrice: Number(parseFloat(i.itemPrice).toFixed(2)) }))
      .filter((i) => i.itemName && i.itemPrice > 0);

    if (validItems.length === 0) {
      setErrorMsg('Please include at least one itemized food/expense entry.');
      return;
    }

    onCreateBill(
      selectedGroupId || activeGroups[0]?.id,
      billTitle.trim() || 'Scanned Bill',
      validItems,
      uploadedFileName || 'receipt_scan.jpg'
    );
    setSuccessMsg(
      `Bill saved (RM${parsedTotal.toFixed(2)}) and published to group. Debtors can now claim items.`
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      <SubScreenHeader title="Scan / Upload Bill" />

      <div className="p-5 space-y-4 flex-1">
        <div>
          <label htmlFor="scan-group" className="block text-[11px] font-semibold text-slate-500 mb-1">
            Target Group
          </label>
          <select
            id="scan-group"
            value={selectedGroupId}
            onChange={(e) => onSelectGroup(e.target.value)}
            className="w-full h-10 px-3 text-xs font-medium bg-slate-100 border border-slate-200 rounded-xl text-slate-900"
          >
            {activeGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.groupName} ({g.code})
              </option>
            ))}
          </select>
        </div>

        <p className="text-xs text-slate-500">
          Scan a receipt or upload an image (JPEG/PNG, max 5 MB)
        </p>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Camera / Upload Dropzone matching Figure 4 */}
        <button
          type="button"
          onClick={handleSimulateScan}
          className="w-full py-7 px-4 border-2 border-dashed border-slate-300 hover:border-[#5E60CE] rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-[#5E60CE] transition-colors bg-slate-50/50"
        >
          <Camera className="w-8 h-8 text-slate-400" />
          <span className="text-xs font-medium">Open Camera to Scan Receipt</span>
        </button>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-3 text-xs font-semibold text-[#5E60CE] hover:underline flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Or upload from gallery
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Scanned Receipt & Parsed Line Items */}
        {scanMode !== 'idle' && (
          <div className="pt-2 space-y-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">Optical Receipt Parse</span>
              <span className="text-slate-500 truncate max-w-[170px]">{uploadedFileName}</span>
            </div>

            {scanMode === 'sample' && <ThermalReceiptPreview compact />}

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Bill Title</label>
              <input
                type="text"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                className="w-full h-10 px-3 text-xs bg-slate-100 border border-slate-200 rounded-xl text-slate-900"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Itemized Entries</span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="text-xs font-semibold text-[#5E60CE] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Item
                </button>
              </div>

              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.itemName}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, itemName: e.target.value } : x))
                      )
                    }
                    placeholder="Item name"
                    className="flex-1 h-9 px-2.5 text-xs bg-slate-100 border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={item.itemPrice}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, itemPrice: e.target.value } : x))
                      )
                    }
                    className="w-20 h-9 px-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-right tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(item.id)}
                    aria-label="Remove item"
                    className="h-9 w-9 flex items-center justify-center text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-sm font-bold">
              <span className="text-slate-700">Parsed Total</span>
              <span className="text-slate-900 tabular-nums">RM{parsedTotal.toFixed(2)}</span>
            </div>

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handlePublish}
              className="w-full h-11 rounded-xl bg-[#5E60CE] hover:bg-[#4E50B8] text-white text-xs font-semibold transition-colors"
            >
              Save &amp; Publish Bill
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
