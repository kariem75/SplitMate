import { Router } from 'express';
import { getDb } from '../config/firebase.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { appendActivityLog } from '../services/activityLog.js';
import { dispatchNotification } from '../services/notifications.js';
import { roundCurrency, type Bill, type DebtRecord, type Group, type ProofMethod } from '../types/splitmate.js';

export const debtsRouter = Router();

debtsRouter.use(requireAuth, requireRole('payer', 'debtor', 'admin'));

/**
 * Lists all debt records across groups the user belongs to.
 */
debtsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    if (account.role === 'admin') {
      // Business Rule 5.5: Admin cannot view individual debt amounts or proof images
      res.status(403).json({ error: 'System Admin cannot inspect group debts or proof images (Section 5.5).' });
      return;
    }

    const db = getDb();
    const groupsSnap = await db
      .collection('groups')
      .where('memberIds', 'array-contains', account.id)
      .get();
    const groupIds = groupsSnap.docs.map((d) => d.id);

    if (groupIds.length === 0) {
      res.json({ debts: [] });
      return;
    }

    const debtSnaps = await Promise.all(
      groupIds.map((gid) => db.collection('debts').where('groupId', '==', gid).get())
    );
    const debts = debtSnaps.flatMap((s) => s.docs.map((d) => d.data() as DebtRecord));

    res.json({ debts });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load debts.',
    });
  }
});

/**
 * UC05: Real-time total debt summary per group for the authenticated Debtor.
 */
debtsRouter.get('/summary', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const db = getDb();

    const debtsSnap = await db
      .collection('debts')
      .where('debtorId', '==', account.id)
      .get();

    const myDebts = debtsSnap.docs.map((d) => d.data() as DebtRecord);
    const totalOutstanding = roundCurrency(
      myDebts
        .filter((d) => d.status !== 'settled')
        .reduce((sum, d) => sum + d.debtAmount, 0)
    );
    const totalSettled = roundCurrency(
      myDebts
        .filter((d) => d.status === 'settled')
        .reduce((sum, d) => sum + d.debtAmount, 0)
    );

    const groupsSnap = await db
      .collection('groups')
      .where('memberIds', 'array-contains', account.id)
      .get();
    const groupBreakdown = groupsSnap.docs.map((doc) => {
      const g = doc.data() as Group;
      const gDebts = myDebts.filter((d) => d.groupId === g.id);
      return {
        groupId: g.id,
        groupName: g.groupName,
        code: g.code,
        outstanding: roundCurrency(
          gDebts.filter((d) => d.status !== 'settled').reduce((s, d) => s + d.debtAmount, 0)
        ),
        settled: roundCurrency(
          gDebts.filter((d) => d.status === 'settled').reduce((s, d) => s + d.debtAmount, 0)
        ),
      };
    });

    res.json({
      totalOutstanding,
      totalSettled,
      groupBreakdown,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to compute debt summary.',
    });
  }
});

/**
 * UC08: Debtor submits transaction proof (bank transfer screenshot URL or cash acknowledgment).
 */
debtsRouter.post('/:debtId/proof', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { debtId } = req.params;
    const { method, proofImageUrl, note } = (req.body || {}) as {
      method?: ProofMethod;
      proofImageUrl?: string;
      note?: string;
    };

    if (method !== 'bank_transfer' && method !== 'cash') {
      res.status(400).json({ error: 'method must be "bank_transfer" or "cash".' });
      return;
    }
    if (method === 'bank_transfer' && !proofImageUrl) {
      res.status(400).json({ error: 'proofImageUrl is required for bank transfer proof.' });
      return;
    }

    const db = getDb();
    const debtRef = db.collection('debts').doc(debtId);
    const debtSnap = await debtRef.get();
    if (!debtSnap.exists) {
      res.status(404).json({ error: 'Debt record not found.' });
      return;
    }

    const debt = debtSnap.data() as DebtRecord;
    if (debt.debtorId !== account.id) {
      res.status(403).json({ error: 'You can only submit payment proof for your own debt.' });
      return;
    }
    if (debt.status === 'settled') {
      res.status(400).json({ error: 'This debt is already settled.' });
      return;
    }

    const submittedAt = new Date().toISOString();
    const updates: Partial<DebtRecord> = {
      status: 'pending',
      proofMethod: method,
      proofImageUrl: proofImageUrl || '',
      proofNote:
        (note || '').trim() ||
        (method === 'cash' ? 'Cash payment handed directly to Payer' : 'Bank transfer receipt uploaded'),
      submittedAt,
      rejectionReason: '',
    };

    await debtRef.update(updates);

    // Move Bill into Transaction Viewed state
    await db.collection('bills').doc(debt.billId).update({ state: 'Transaction Viewed' });

    await appendActivityLog({
      groupId: debt.groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'proof',
      title: method === 'cash' ? 'Acknowledged cash payment' : 'Uploaded bank transfer proof',
      description: `${account.username} submitted RM${debt.debtAmount.toFixed(2)} proof`,
      amount: debt.debtAmount,
      statusLabel: 'Pending',
    });

    await dispatchNotification({
      groupId: debt.groupId,
      senderId: account.id,
      recipientIds: [debt.payerId],
      recipientLabel: debt.payerId,
      title: 'Payment Proof Submitted',
      sentence: `${account.name} submitted RM${debt.debtAmount.toFixed(2)} payment proof for verification.`,
    });

    res.json({ debt: { ...debt, ...updates } });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to submit transaction proof.',
    });
  }
});

/**
 * UC07 + SR-7: Payer approves ("settled") or rejects ("unsettled") a submitted payment proof.
 */
debtsRouter.post('/:debtId/review', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { debtId } = req.params;
    const { decision, reason } = (req.body || {}) as {
      decision?: 'approve' | 'reject';
      reason?: string;
    };

    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'decision must be "approve" or "reject".' });
      return;
    }

    const db = getDb();
    const debtRef = db.collection('debts').doc(debtId);
    const debtSnap = await debtRef.get();
    if (!debtSnap.exists) {
      res.status(404).json({ error: 'Debt record not found.' });
      return;
    }

    const debt = debtSnap.data() as DebtRecord;
    if (debt.payerId !== account.id) {
      res.status(403).json({ error: 'Only the bill Payer can approve or reject settlement.' });
      return;
    }

    const reviewedAt = new Date().toISOString();

    if (decision === 'approve') {
      const updates: Partial<DebtRecord> = {
        status: 'settled',
        reviewedAt,
        preservedInLog: true, // NFR-SAFE-02
      };
      await debtRef.update(updates);

      // Check if all debts on this bill are now settled
      const billDebtsSnap = await db
        .collection('debts')
        .where('billId', '==', debt.billId)
        .get();
      const billDebts = billDebtsSnap.docs.map((d) =>
        d.id === debtId ? ({ ...debt, ...updates } as DebtRecord) : (d.data() as DebtRecord)
      );
      const allSettled = billDebts.every((d) => d.status === 'settled');

      const billRef = db.collection('bills').doc(debt.billId);
      await billRef.update({
        isSettled: allSettled,
        state: allSettled ? 'Billed Settled' : 'Paid',
      } as Partial<Bill>);

      await appendActivityLog({
        groupId: debt.groupId,
        actorId: account.id,
        actorName: account.username,
        category: 'settlement',
        title: 'Approved debtor payment proof',
        description: `Approved RM${debt.debtAmount.toFixed(2)} settlement. Proof preserved permanently (NFR-SAFE-02).`,
        amount: debt.debtAmount,
        statusLabel: 'Settled',
        preservedProofId: debt.id,
      });

      await dispatchNotification({
        groupId: debt.groupId,
        senderId: account.id,
        recipientIds: [debt.debtorId],
        recipientLabel: debt.debtorId,
        title: 'Payment Approved',
        sentence: `${account.name} approved your RM${debt.debtAmount.toFixed(2)} payment.`,
      });

      res.json({ debt: { ...debt, ...updates }, allBillDebtsSettled: allSettled });
      return;
    }

    // SR-7: Rejection reverts status to "unsettled"
    const rejectionReason =
      (reason || '').trim() || 'Amount or transaction reference could not be verified.';
    const rejectUpdates: Partial<DebtRecord> = {
      status: 'unsettled',
      reviewedAt,
      rejectionReason,
    };
    await debtRef.update(rejectUpdates);
    await db.collection('bills').doc(debt.billId).update({ state: 'Bill Still Active' });

    await appendActivityLog({
      groupId: debt.groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'settlement',
      title: 'Rejected payment proof (reverted to unsettled)',
      description: `Rejected RM${debt.debtAmount.toFixed(2)} proof: ${rejectionReason}`,
      amount: debt.debtAmount,
      statusLabel: 'Unsettled',
    });

    await dispatchNotification({
      groupId: debt.groupId,
      senderId: account.id,
      recipientIds: [debt.debtorId],
      recipientLabel: debt.debtorId,
      title: 'Payment Proof Rejected',
      sentence: `${account.name} rejected your proof (${rejectionReason}). Please re-upload.`,
    });

    res.json({ debt: { ...debt, ...rejectUpdates } });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to review payment proof.',
    });
  }
});

/**
 * NFR-SAFE-02: Prevents deleting an approved transaction proof.
 */
debtsRouter.delete('/:debtId/proof', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { debtId } = req.params;
    const db = getDb();
    const debtRef = db.collection('debts').doc(debtId);
    const snap = await debtRef.get();

    if (!snap.exists) {
      res.status(404).json({ error: 'Debt record not found.' });
      return;
    }
    const debt = snap.data() as DebtRecord;
    if (debt.debtorId !== account.id) {
      res.status(403).json({ error: 'Only the Debtor can remove an unapproved proof.' });
      return;
    }
    if (debt.status === 'settled' || debt.preservedInLog) {
      res.status(403).json({
        error: 'Approved transaction proofs cannot be deleted (NFR-SAFE-02).',
      });
      return;
    }

    await debtRef.update({
      proofImageUrl: '',
      proofNote: '',
      proofMethod: null,
      status: 'unsettled',
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to delete proof.',
    });
  }
});
