import { Router } from 'express';
import multer from 'multer';
import { getDb } from '../config/firebase.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { appendActivityLog } from '../services/activityLog.js';
import { dispatchNotification } from '../services/notifications.js';
import { parseReceiptImage } from '../services/receiptScanner.js';
import { roundCurrency, type Bill, type DebtRecord, type Group } from '../types/splitmate.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB constraint (Section 2.4)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
});

export const billsRouter = Router();

billsRouter.use(requireAuth, requireRole('payer', 'debtor', 'admin'));

/**
 * Lists bills across groups the user belongs to (or for a specific groupId).
 */
billsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const groupId = typeof req.query.groupId === 'string' ? req.query.groupId : undefined;
    const db = getDb();

    if (groupId) {
      const groupSnap = await db.collection('groups').doc(groupId).get();
      if (!groupSnap.exists) {
        res.status(404).json({ error: 'Group not found.' });
        return;
      }
      const group = groupSnap.data() as Group;
      if (!group.memberIds.includes(account.id)) {
        res.status(403).json({ error: 'You are not a member of this group.' });
        return;
      }

      const billsSnap = await db.collection('bills').where('groupId', '==', groupId).get();
      const bills = billsSnap.docs
        .map((d) => d.data() as Bill)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      res.json({ bills });
      return;
    }

    const groupsSnap = await db
      .collection('groups')
      .where('memberIds', 'array-contains', account.id)
      .get();
    const groupIds = groupsSnap.docs.map((d) => d.id);
    if (groupIds.length === 0) {
      res.json({ bills: [] });
      return;
    }

    const billSnaps = await Promise.all(
      groupIds.map((gid) => db.collection('bills').where('groupId', '==', gid).get())
    );
    const bills = billSnaps
      .flatMap((s) => s.docs.map((d) => d.data() as Bill))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({ bills });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load bills.',
    });
  }
});

/**
 * UC06: Scans a receipt image (JPEG/PNG <= 5 MB) via Gemini Vision and returns itemized lines.
 */
billsRouter.post('/scan', upload.single('receipt'), async (req: AuthenticatedRequest, res) => {
  try {
    let buffer: Buffer | undefined;
    let mimeType = 'image/jpeg';

    if (req.file) {
      if (!['image/jpeg', 'image/png'].includes(req.file.mimetype)) {
        res.status(400).json({ error: 'Unsupported format. Please upload JPEG or PNG.' });
        return;
      }
      buffer = req.file.buffer;
      mimeType = req.file.mimetype;
    } else if (req.body?.imageBase64) {
      const raw = String(req.body.imageBase64);
      const match = raw.match(/^data:(image\/(?:jpeg|png));base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        buffer = Buffer.from(match[2], 'base64');
      } else {
        mimeType = req.body.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
        buffer = Buffer.from(raw, 'base64');
      }
      if (buffer.byteLength > MAX_FILE_BYTES) {
        res.status(400).json({ error: 'Receipt image exceeds the 5 MB limit.' });
        return;
      }
    }

    if (!buffer || buffer.byteLength === 0) {
      res.status(400).json({ error: 'No receipt image provided.' });
      return;
    }

    const result = await parseReceiptImage(buffer, mimeType);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to scan receipt image.',
    });
  }
});

/**
 * UC06: Saves a new itemized bill record in Firestore (storing only Storage URL per OTH-DB-01).
 */
billsRouter.post('/', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { groupId, title, items, receiptImageUrl } = (req.body || {}) as {
      groupId?: string;
      title?: string;
      items?: Array<{ itemName: string; itemPrice: number; quantity?: number }>;
      receiptImageUrl?: string;
    };

    if (!groupId) {
      res.status(400).json({ error: 'groupId is required.' });
      return;
    }

    const db = getDb();
    const groupSnap = await db.collection('groups').doc(groupId).get();
    if (!groupSnap.exists) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const group = groupSnap.data() as Group;
    if (group.payerId !== account.id) {
      res.status(403).json({ error: 'Only the group Payer can upload bills to this group.' });
      return;
    }
    if (!group.isActive) {
      res.status(400).json({ error: 'Cannot add bills to a closed group.' });
      return;
    }

    const normalizedItems = (items || [])
      .map((item, idx) => ({
        id: `item-${Date.now()}-${idx}`,
        itemName: String(item.itemName || '').trim(),
        itemPrice: roundCurrency(Number(item.itemPrice || 0)),
        quantity: Math.max(1, Math.round(Number(item.quantity || 1))),
        assignedTo: [] as string[],
      }))
      .filter((i) => i.itemName.length > 0 && i.itemPrice > 0);

    if (normalizedItems.length === 0) {
      res.status(400).json({ error: 'At least one valid itemized line is required.' });
      return;
    }

    const totalAmount = roundCurrency(
      normalizedItems.reduce((sum, i) => sum + i.itemPrice, 0)
    );

    const billRef = db.collection('bills').doc();
    const newBill: Bill = {
      id: billRef.id,
      groupId,
      title: (title || '').trim() || 'Scanned Receipt',
      totalAmount,
      isSettled: false,
      isActive: true,
      state: 'Billed',
      receiptImageUrl: receiptImageUrl || '',
      createdBy: account.id,
      createdAt: new Date().toISOString(),
      items: normalizedItems,
    };

    await billRef.set(newBill);

    await appendActivityLog({
      groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'bill',
      title: `Scanned & uploaded ${newBill.title}`,
      description: `Added ${normalizedItems.length} itemized entries totaling RM${totalAmount.toFixed(2)}`,
      amount: totalAmount,
      statusLabel: 'Billed',
    });

    await dispatchNotification({
      groupId,
      senderId: account.id,
      recipientIds: group.memberIds,
      recipientLabel: 'all',
      title: 'New Bill Added',
      sentence: `${account.name} uploaded "${newBill.title}" (RM${totalAmount.toFixed(2)}). Claim your items in SplitMate.`,
    });

    res.status(201).json({ bill: newBill });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to create bill.',
    });
  }
});

/**
 * UC04: Debtor claims or unclaims items on a bill, recalculating debts to 2 decimals (NFR-QUA-03).
 */
billsRouter.post('/:billId/claim', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { billId } = req.params;
    const { selectedItemIds } = (req.body || {}) as { selectedItemIds?: string[] };

    if (!Array.isArray(selectedItemIds)) {
      res.status(400).json({ error: 'selectedItemIds array is required.' });
      return;
    }

    const db = getDb();
    const billRef = db.collection('bills').doc(billId);
    const billSnap = await billRef.get();
    if (!billSnap.exists) {
      res.status(404).json({ error: 'Bill not found.' });
      return;
    }

    const bill = billSnap.data() as Bill;
    const groupSnap = await db.collection('groups').doc(bill.groupId).get();
    if (!groupSnap.exists) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const group = groupSnap.data() as Group;
    if (!group.memberIds.includes(account.id)) {
      res.status(403).json({ error: 'You are not a member of this group.' });
      return;
    }

    const selectedSet = new Set(selectedItemIds);
    const updatedItems = bill.items.map((item) => {
      const withoutUser = item.assignedTo.filter((id) => id !== account.id);
      const nextAssigned = selectedSet.has(item.id)
        ? [...withoutUser, account.id]
        : withoutUser;
      return { ...item, assignedTo: nextAssigned };
    });

    await billRef.update({ items: updatedItems });
    const updatedBill: Bill = { ...bill, items: updatedItems };

    // Recompute debt for each non-payer member in this bill (NFR-QUA-03 exact 2 decimal places)
    const existingDebtsSnap = await db
      .collection('debts')
      .where('billId', '==', billId)
      .get();
    const existingByDebtor = new Map<string, DebtRecord>();
    for (const d of existingDebtsSnap.docs) {
      const rec = d.data() as DebtRecord;
      existingByDebtor.set(rec.debtorId, rec);
    }

    const debtorMemberIds = group.memberIds.filter((id) => id !== bill.createdBy);
    const batch = db.batch();
    const updatedDebts: DebtRecord[] = [];

    for (const mId of debtorMemberIds) {
      const share = roundCurrency(
        updatedItems.reduce((sum, item) => {
          if (!item.assignedTo.includes(mId)) return sum;
          return sum + roundCurrency(item.itemPrice / item.assignedTo.length);
        }, 0)
      );

      const existing = existingByDebtor.get(mId);
      if (existing) {
        if (existing.status === 'settled') {
          updatedDebts.push(existing);
          continue;
        }
        const debtRef = db.collection('debts').doc(existing.id);
        batch.update(debtRef, { debtAmount: share });
        updatedDebts.push({ ...existing, debtAmount: share });
      } else if (share > 0) {
        const debtId = `d-${billId}-${mId}`;
        const debtRef = db.collection('debts').doc(debtId);
        const newDebt: DebtRecord = {
          id: debtId,
          groupId: bill.groupId,
          billId,
          debtorId: mId,
          payerId: bill.createdBy,
          debtAmount: share,
          status: 'unsettled',
        };
        batch.set(debtRef, newDebt);
        updatedDebts.push(newDebt);
      }
    }

    await batch.commit();

    const myShare = updatedDebts.find((d) => d.debtorId === account.id)?.debtAmount ?? 0;
    await appendActivityLog({
      groupId: bill.groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'claim',
      title: `Claimed ${selectedItemIds.length} bill item(s)`,
      description: `Updated item claim on ${bill.title} (${group.groupName})`,
      amount: myShare,
      statusLabel: 'Assigned',
    });

    res.json({ bill: updatedBill, debts: updatedDebts });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to claim bill items.',
    });
  }
});
