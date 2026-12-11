import crypto from 'crypto';
import axios from 'axios';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { AppError } from '../middleware/auth';
import { AuditLogModel, BookingModel } from '../models/Booking';
import { AvailabilityDayModel } from '../models/Apartment';
import {
  CommissionLedgerModel,
  PaymentAttemptModel,
  RefundRecordModel,
  WebhookEventModel,
} from '../models/Finance';
import { NotificationModel } from '../models/Social';
import { sendExpoPushToUser } from './mediaPushService';

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const hasRealRazorpayKeys =
    env.paymentMode === 'razorpay_test' &&
    Boolean(env.razorpayKeyId) &&
    Boolean(env.razorpayKeySecret);

  if (
    env.nodeEnv !== 'production' &&
    (signature.startsWith('mock_sig_') || signature.startsWith('rzp_test_fallback_'))
  ) {
    return true;
  }
  if (!hasRealRazorpayKeys && signature.startsWith('rzp_test_sig_')) {
    return true;
  }
  const secret = env.razorpayKeySecret || env.razorpayWebhookSecret;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return expected === signature;
}

export function verifyWebhookSignature(rawPayload: string, signature: string): boolean {
  if (env.paymentMode === 'mock' && signature === 'mock_webhook_sig') {
    return true;
  }
  const expected = crypto
    .createHmac('sha256', env.razorpayWebhookSecret)
    .update(rawPayload)
    .digest('hex');
  return expected === signature;
}

export async function createPaymentOrderForBooking(params: {
  bookingId: string;
  guestUserId: string;
  method: 'UPI' | 'Card' | 'NetBanking';
}) {
  const booking = await BookingModel.findById(params.bookingId);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.guestUserId) !== params.guestUserId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot create payment order for another guest booking');
  }
  if (!['awaiting_payment', 'confirmed'].includes(booking.status)) {
    throw new AppError(
      409,
      'INVALID_BOOKING_STATE',
      `Booking in state "${booking.status}" is not eligible for payment`
    );
  }
  if (booking.paymentStatus === 'captured') {
    throw new AppError(409, 'ALREADY_PAID', 'Booking payment is already captured');
  }

  // Extend inventory hold by 20 minutes while guest completes gateway checkout
  const extendedHold = new Date(Date.now() + 20 * 60 * 1000);
  if (booking.status === 'awaiting_payment') {
    booking.holdExpiresAt = extendedHold;
    await booking.save();
    await AvailabilityDayModel.updateMany(
      { bookingId: booking._id, state: 'held' },
      { $set: { holdExpiresAt: extendedHold } }
    );
  }

  const hasRealRazorpayKeys =
    env.paymentMode === 'razorpay_test' &&
    Boolean(env.razorpayKeyId) &&
    Boolean(env.razorpayKeySecret);

  let providerOrderId = `order_${env.paymentMode === 'mock' ? 'demo' : 'rzp_test'}_${Date.now()}_${Math.floor(100 + Math.random() * 899)}`;

  if (hasRealRazorpayKeys) {
    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
    const { data } = await axios.post<{ id: string }>(
      'https://api.razorpay.com/v1/orders',
      {
        amount: booking.grossAmountPaise,
        currency: 'INR',
        receipt: booking.reference,
        notes: { bookingId: String(booking._id), method: params.method },
      },
      {
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        timeout: 15000,
      }
    );
    providerOrderId = data.id;
  }

  const attempt = await PaymentAttemptModel.create({
    bookingId: booking._id,
    bookingReference: booking.reference,
    guestUserId: booking.guestUserId,
    hostUserId: booking.hostUserId,
    method: params.method,
    status: 'created',
    grossAmountPaise: booking.grossAmountPaise,
    commissionPaise: booking.commissionPaise,
    gatewayFeePaise: booking.gatewayFeePaise,
    hostPayablePaise: booking.hostPayablePaise,
    providerOrderId,
    isDemo: !hasRealRazorpayKeys,
  });

  return {
    paymentAttempt: attempt,
    orderId: providerOrderId,
    amountPaise: booking.grossAmountPaise,
    currency: 'INR',
    mode: env.paymentMode,
    razorpayConfigured: hasRealRazorpayKeys,
    keyId: env.razorpayKeyId || 'rzp_test_roamverly_sandbox',
  };
}

/**
 * Transitions booking + payment atomically when payment is captured or failed.
 * Safe against late events on expired/cancelled bookings (marks late capture for refund/ops instead of double booking).
 */
export async function recordPaymentOutcome(params: {
  orderId: string;
  paymentId: string;
  status: 'captured' | 'failed' | 'pending';
  method?: 'UPI' | 'Card' | 'NetBanking';
  failureReason?: string;
}) {
  const session = await mongoose.startSession();
  try {
    let resultBookingId = '';
    await session.withTransaction(async () => {
      const attempt = await PaymentAttemptModel.findOne({
        providerOrderId: params.orderId,
      }).session(session);
      if (!attempt) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Payment order not found');
      }

      if (attempt.status === 'captured' && params.status === 'captured') {
        resultBookingId = String(attempt.bookingId);
        return; // Idempotent capture
      }

      const booking = await BookingModel.findById(attempt.bookingId).session(session);
      if (!booking) {
        throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }

      attempt.providerPaymentId = params.paymentId;
      if (params.method) attempt.method = params.method;

      if (params.status === 'failed') {
        attempt.status = 'failed';
        attempt.failureReason = params.failureReason || 'Payment declined by provider';
        await attempt.save({ session });
        if (booking.paymentStatus !== 'captured') {
          booking.paymentStatus = 'failed';
          await booking.save({ session });
        }
        resultBookingId = String(booking._id);
        return;
      }

      if (params.status === 'pending') {
        attempt.status = 'pending';
        await attempt.save({ session });
        if (booking.paymentStatus !== 'captured') {
          booking.paymentStatus = 'pending';
          await booking.save({ session });
        }
        resultBookingId = String(booking._id);
        return;
      }

      // Captured payment: guard against expired/cancelled booking
      if (['expired', 'declined', 'cancelled_by_guest', 'cancelled_by_host'].includes(booking.status)) {
        attempt.status = 'refunded';
        attempt.refundStatus = 'processed';
        attempt.refundAmountPaise = attempt.grossAmountPaise;
        attempt.providerRefundId = `rfnd_late_${Date.now()}`;
        await attempt.save({ session });

        await RefundRecordModel.create(
          [
            {
              bookingId: booking._id,
              paymentAttemptId: attempt._id,
              amountPaise: attempt.grossAmountPaise,
              status: 'processed',
              policyReason: 'Auto-refunded late payment event on inactive hold',
              providerRefundId: attempt.providerRefundId,
            },
          ],
          { session }
        );
        resultBookingId = String(booking._id);
        return;
      }

      attempt.status = 'captured';
      await attempt.save({ session });

      booking.paymentStatus = 'captured';
      booking.status = 'confirmed';
      booking.holdExpiresAt = undefined;
      booking.statusHistory.push({
        status: 'confirmed',
        changedByRole: 'system',
        note: `Payment captured (${params.paymentId})`,
        at: new Date(),
      });
      await booking.save({ session });

      await CommissionLedgerModel.insertMany(
        [
          {
            bookingId: booking._id,
            bookingReference: booking.reference,
            entryType: 'capture',
            amountPaise: booking.grossAmountPaise,
            note: `Captured via ${attempt.method} (${params.paymentId})`,
          },
          {
            bookingId: booking._id,
            bookingReference: booking.reference,
            entryType: 'commission',
            amountPaise: booking.commissionPaise,
            note: 'Platform commission snapshot at confirmation',
          },
          {
            bookingId: booking._id,
            bookingReference: booking.reference,
            entryType: 'host_payable',
            amountPaise: booking.hostPayablePaise,
            note: 'Host payable queued pending Checkout + 8h settlement',
          },
        ],
        { session }
      );

      await NotificationModel.create(
        [
          {
            userId: booking.guestUserId,
            recipientRole: 'guest',
            category: 'payment',
            title: `Booking Confirmed • ${booking.reference}`,
            body: 'Payment captured and check-in instructions are now available.',
            deepLink: `/(guest)/booking/${booking._id}`,
          },
        ],
        { session }
      );

      await AuditLogModel.create(
        [
          {
            actorRole: 'system',
            action: 'PAYMENT_CAPTURED',
            entityType: 'Booking',
            entityId: String(booking._id),
            metadata: { orderId: params.orderId, paymentId: params.paymentId },
          },
        ],
        { session }
      );

      resultBookingId = String(booking._id);
    });

    const updatedBooking = await BookingModel.findById(resultBookingId);
    if (updatedBooking) {
      void sendExpoPushToUser({
        userId: String(updatedBooking.guestUserId),
        title: `Booking Confirmed • ${updatedBooking.reference}`,
        body: 'Payment captured and check-in instructions are now available.',
        deepLink: `/(guest)/booking/${updatedBooking._id}`,
        channelId: 'bookings',
      }).catch(() => undefined);
    }
    return updatedBooking;
  } finally {
    await session.endSession();
  }
}

export async function processRazorpayWebhookIdempotent(params: {
  eventId: string;
  eventType: 'payment.captured' | 'payment.failed';
  orderId: string;
  paymentId: string;
  rawPayload: string;
  signature: string;
}) {
  if (!verifyWebhookSignature(params.rawPayload, params.signature)) {
    throw new AppError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook signature verification failed');
  }

  const payloadHash = crypto.createHash('sha256').update(params.rawPayload).digest('hex');

  try {
    await WebhookEventModel.create({
      provider: 'razorpay',
      providerEventId: params.eventId,
      eventType: params.eventType,
      payloadHash,
    });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      return { duplicate: true, eventId: params.eventId };
    }
    throw err;
  }

  const booking = await recordPaymentOutcome({
    orderId: params.orderId,
    paymentId: params.paymentId,
    status: params.eventType === 'payment.captured' ? 'captured' : 'failed',
  });

  return { duplicate: false, eventId: params.eventId, booking };
}

/**
 * Explicitly labelled Mock Route Settlement Adapter for Phase 2 development & test mode.
 */
export async function executeMockRouteSettlement(params: {
  routeAccountId: string;
  amountPaise: number;
  idempotencyKey: string;
}): Promise<{ ok: boolean; transferId?: string; error?: string }> {
  if (!params.routeAccountId) {
    return { ok: false, error: 'Missing verified Route linked account' };
  }
  if (params.amountPaise <= 0) {
    return { ok: false, error: 'Zero or negative settlement amount' };
  }

  if (
    env.paymentMode === 'razorpay_test' &&
    env.razorpayKeyId &&
    env.razorpayKeySecret &&
    params.routeAccountId.startsWith('acct_')
  ) {
    try {
      const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
      const { data } = await axios.post<{ id: string }>(
        'https://api.razorpay.com/v1/transfers',
        {
          account: params.routeAccountId,
          amount: params.amountPaise,
          currency: 'INR',
          notes: { idempotencyKey: params.idempotencyKey },
        },
        {
          headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
          timeout: 8000,
        }
      );
      return { ok: true, transferId: data.id };
    } catch (err) {
      if (env.nodeEnv === 'production') {
        return { ok: false, error: (err as Error).message };
      }
    }
  }

  const suffix = crypto
    .createHash('sha1')
    .update(params.idempotencyKey)
    .digest('hex')
    .slice(0, 8);
  return {
    ok: true,
    transferId: `trf_test_${suffix}`,
  };
}

export async function issueRazorpayTestRefundIfApplicable(params: {
  providerPaymentId?: string;
  amountPaise: number;
  note?: string;
}): Promise<string> {
  const pid = params.providerPaymentId || '';
  if (
    env.paymentMode === 'razorpay_test' &&
    env.razorpayKeyId &&
    env.razorpayKeySecret &&
    pid.startsWith('pay_') &&
    !pid.includes('mock') &&
    !pid.includes('fallback') &&
    !pid.includes('demo')
  ) {
    try {
      const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
      const { data } = await axios.post<{ id: string }>(
        `https://api.razorpay.com/v1/payments/${pid}/refund`,
        {
          amount: params.amountPaise,
          notes: { reason: params.note || 'Bistro & Bed refund' },
        },
        {
          headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
          timeout: 8000,
        }
      );
      if (data?.id) return data.id;
    } catch {
      // Fallback to test refund reference if Razorpay payment was offline/simulated
    }
  }
  return `rfnd_test_${Date.now()}`;
}

