import mongoose from 'mongoose';
import { AuditLogModel, BookingModel } from '../models/Booking';
import {
  CommissionLedgerModel,
  PaymentAttemptModel,
  SettlementJobModel,
} from '../models/Finance';
import { HostProfileModel } from '../models/HostProfile';
import { NotificationModel } from '../models/Social';
import { expireStaleHolds } from './bookingService';
import { sendExpoPushToUser } from './mediaPushService';
import { executeMockRouteSettlement } from './paymentService';

/**
 * Durable recovery + settlement sweep.
 * Safe to invoke on process startup after a worker crash/restart and periodically on an interval.
 */
export async function runSettlementRecoveryPass(now = new Date()): Promise<{
  expiredHolds: number;
  settledCount: number;
  heldDisputeCount: number;
  failedCount: number;
}> {
  const expiredHolds = await expireStaleHolds(now);

  // Recover any jobs left in 'processing' after an abrupt worker restart
  await SettlementJobModel.updateMany(
    { status: 'processing' },
    { $set: { status: 'scheduled' } }
  );

  const dueJobs = await SettlementJobModel.find({
    status: 'scheduled',
    eligibleAt: { $lte: now },
  }).lean();

  let settledCount = 0;
  let heldDisputeCount = 0;
  let failedCount = 0;

  for (const jobStub of dueJobs) {
    // Atomic claim prevents duplicate submissions
    const job = await SettlementJobModel.findOneAndUpdate(
      { _id: jobStub._id, status: 'scheduled' },
      { $set: { status: 'processing' }, $inc: { attempts: 1 } },
      { new: true }
    );
    if (!job) continue;

    const booking = await BookingModel.findById(job.bookingId);
    const hostProfile = await HostProfileModel.findById(job.hostProfileId);

    if (!booking || !hostProfile) {
      job.status = 'failed';
      job.lastError = 'Missing booking or host profile';
      await job.save();
      failedCount += 1;
      continue;
    }

    // Re-check idempotency & eligibility gates before submitting transfer
    if (booking.settlementStatus === 'settled') {
      job.status = 'settled';
      job.processedAt = now;
      await job.save();
      continue;
    }

    if (
      booking.hasBlockingDispute ||
      booking.refundStatus === 'pending' ||
      booking.refundStatus === 'failed' ||
      !['captured', 'partially_refunded'].includes(booking.paymentStatus) ||
      booking.hostPayablePaise <= 0
    ) {
      job.status = 'held_dispute';
      job.lastError = booking.hasBlockingDispute
        ? 'Blocked by open dispute'
        : `Payment/refund state ineligible (${booking.paymentStatus}/${booking.refundStatus})`;
      await job.save();
      booking.settlementStatus = 'held';
      await booking.save();
      heldDisputeCount += 1;
      continue;
    }

    if (
      hostProfile.verificationStatus !== 'verified' ||
      !hostProfile.payoutReady ||
      !hostProfile.routeAccountId
    ) {
      job.status = 'held_dispute';
      job.lastError = 'Host Route payout account not verified';
      await job.save();
      heldDisputeCount += 1;
      continue;
    }

    const transfer = await executeMockRouteSettlement({
      routeAccountId: hostProfile.routeAccountId,
      amountPaise: booking.hostPayablePaise,
      idempotencyKey: job.idempotencyKey,
    });

    if (!transfer.ok || !transfer.transferId) {
      job.status = 'failed';
      job.lastError = transfer.error || 'Provider transfer failed';
      await job.save();
      booking.settlementStatus = 'failed';
      await booking.save();
      failedCount += 1;
      continue;
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        job.status = 'settled';
        job.providerTransferId = transfer.transferId;
        job.processedAt = now;
        await job.save({ session });

        booking.settlementStatus = 'settled';
        booking.settledAt = now;
        if (booking.status === 'checked_out') {
          booking.status = 'completed';
          booking.statusHistory.push({
            status: 'completed',
            changedByRole: 'system',
            note: `Settled after Checkout + 8h (${transfer.transferId})`,
            at: now,
          });
        }
        await booking.save({ session });

        await PaymentAttemptModel.updateMany(
          { bookingId: booking._id, status: { $in: ['captured', 'partially_refunded'] } },
          {
            $set: {
              settlementStatus: 'settled',
              providerTransferId: transfer.transferId,
            },
          },
          { session }
        );

        await CommissionLedgerModel.create(
          [
            {
              bookingId: booking._id,
              bookingReference: booking.reference,
              entryType: 'settlement',
              amountPaise: booking.hostPayablePaise,
              note: `Route transfer ${transfer.transferId} after Checkout + 8h`,
            },
          ],
          { session }
        );

        await NotificationModel.create(
          [
            {
              userId: booking.hostUserId,
              recipientRole: 'host',
              category: 'payout',
              title: `Payout Settled • ${booking.reference}`,
              body: `Transfer ${transfer.transferId} initiated to ${hostProfile.payoutBankLabel}.`,
              deepLink: '/(host)/earnings',
            },
          ],
          { session }
        );

        await AuditLogModel.create(
          [
            {
              actorRole: 'system',
              action: 'HOST_SETTLEMENT_COMPLETED',
              entityType: 'Booking',
              entityId: String(booking._id),
              metadata: {
                transferId: transfer.transferId,
                amountPaise: booking.hostPayablePaise,
              },
            },
          ],
          { session }
        );
      });
      settledCount += 1;
      void sendExpoPushToUser({
        userId: String(booking.hostUserId),
        title: `Payout Settled • ${booking.reference}`,
        body: `Transfer initiated to ${hostProfile.payoutBankLabel}.`,
        deepLink: '/(host)/earnings',
        channelId: 'bookings',
      }).catch(() => undefined);
    } finally {
      await session.endSession();
    }
  }

  return { expiredHolds, settledCount, heldDisputeCount, failedCount };
}

let intervalHandle: NodeJS.Timeout | null = null;

export function startBackgroundWorkers(intervalMs = 30000) {
  // Immediate startup recovery scan
  void runSettlementRecoveryPass().catch((err) => {
    console.error('[SettlementWorker] Startup recovery error:', err);
  });

  if (intervalHandle) clearInterval(intervalHandle);
  intervalHandle = setInterval(() => {
    void runSettlementRecoveryPass().catch((err) => {
      console.error('[SettlementWorker] Periodic pass error:', err);
    });
  }, intervalMs);
}

export function stopBackgroundWorkers() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

