import { Router } from 'express';
import { AppError, requireAuth, requireRole } from '../middleware/auth';
import { PaymentAttemptModel, RefundRecordModel } from '../models/Finance';

/**
 * Option 1 Admin Router — STRICTLY READ-ONLY PAYMENT VIEWER.
 * Exposes ONLY GET endpoints for overview, list, and transaction details.
 * No mutation endpoints (host/listing approvals, commission overrides, payout release/retry, refunds, settings, reports).
 */
export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/payments/overview', async (_req, res) => {
  const all = await PaymentAttemptModel.find().lean();

  const captured = all.filter((p) => p.status === 'captured');
  const pending = all.filter((p) => p.status === 'pending' || p.status === 'created');
  const failed = all.filter((p) => p.status === 'failed');

  const totalCollectionsPaise = captured.reduce((s, p) => s + p.grossAmountPaise, 0);
  const totalCommissionPaise = captured.reduce((s, p) => s + p.commissionPaise, 0);
  const totalHostPayablePaise = captured.reduce((s, p) => s + p.hostPayablePaise, 0);
  const heldFundsPaise = captured
    .filter((p) => p.settlementStatus !== 'settled')
    .reduce((s, p) => s + p.hostPayablePaise, 0);
  const settledFundsPaise = captured
    .filter((p) => p.settlementStatus === 'settled')
    .reduce((s, p) => s + p.hostPayablePaise, 0);
  const totalRefundedPaise = all.reduce((s, p) => s + p.refundAmountPaise, 0);

  res.json({
    readOnlyOption1: true,
    overview: {
      totalCollectionsPaise,
      totalCommissionPaise,
      totalHostPayablePaise,
      heldFundsPaise,
      settledFundsPaise,
      totalRefundedPaise,
      counts: {
        captured: captured.length,
        pending: pending.length,
        failed: failed.length,
        refunded: all.filter((p) => p.refundAmountPaise > 0).length,
      },
    },
  });
});

adminRouter.get('/payments', async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
  const filter: Record<string, unknown> = {};

  if (req.query.status) {
    filter.status = String(req.query.status);
  }
  if (req.query.settlementStatus) {
    filter.settlementStatus = String(req.query.settlementStatus);
  }
  if (req.query.q) {
    const regex = new RegExp(String(req.query.q), 'i');
    filter.$or = [{ bookingReference: regex }, { providerOrderId: regex }, { providerPaymentId: regex }];
  }

  const [items, total] = await Promise.all([
    PaymentAttemptModel.find(filter)
      .populate('guestUserId', 'name email')
      .populate('hostUserId', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    PaymentAttemptModel.countDocuments(filter),
  ]);

  res.json({ readOnlyOption1: true, items, page, limit, total });
});

adminRouter.get('/payments/:id', async (req, res) => {
  const payment = await PaymentAttemptModel.findById(req.params.id)
    .populate('bookingId', 'reference status checkInDate checkOutDate checkOutVerifiedAt settlementEligibleAt')
    .populate('guestUserId', 'name email')
    .populate('hostUserId', 'name email')
    .lean();

  if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment record not found');

  const refunds = await RefundRecordModel.find({ paymentAttemptId: payment._id }).lean();

  res.json({
    readOnlyOption1: true,
    payment,
    refunds,
  });
});

