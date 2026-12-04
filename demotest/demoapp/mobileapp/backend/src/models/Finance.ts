import mongoose, { Schema, Document } from 'mongoose';
import { PaymentStatus, RefundStatus, SettlementStatus } from './Booking';

export interface IPaymentAttempt extends Document {
  bookingId: mongoose.Types.ObjectId;
  bookingReference: string;
  guestUserId: mongoose.Types.ObjectId;
  hostUserId: mongoose.Types.ObjectId;
  method: 'UPI' | 'Card' | 'NetBanking' | 'Offline';
  status: PaymentStatus;
  grossAmountPaise: number;
  commissionPaise: number;
  gatewayFeePaise: number;
  hostPayablePaise: number;
  refundAmountPaise: number;
  refundStatus: RefundStatus;
  settlementStatus: SettlementStatus;
  providerOrderId: string;
  providerPaymentId?: string;
  providerTransferId?: string;
  providerRefundId?: string;
  failureReason?: string;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentAttemptSchema = new Schema<IPaymentAttempt>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    bookingReference: { type: String, required: true, index: true },
    guestUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hostUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    method: { type: String, enum: ['UPI', 'Card', 'NetBanking', 'Offline'], default: 'UPI' },
    status: {
      type: String,
      enum: ['created', 'pending', 'captured', 'failed', 'partially_refunded', 'refunded'],
      default: 'created',
      index: true,
    },
    grossAmountPaise: { type: Number, required: true, min: 0 },
    commissionPaise: { type: Number, required: true, min: 0 },
    gatewayFeePaise: { type: Number, default: 0, min: 0 },
    hostPayablePaise: { type: Number, required: true, min: 0 },
    refundAmountPaise: { type: Number, default: 0, min: 0 },
    refundStatus: {
      type: String,
      enum: ['none', 'pending', 'processed', 'failed'],
      default: 'none',
    },
    settlementStatus: {
      type: String,
      enum: ['held', 'eligible', 'processing', 'settled', 'failed'],
      default: 'held',
    },
    providerOrderId: { type: String, required: true, unique: true },
    providerPaymentId: { type: String, index: true },
    providerTransferId: { type: String },
    providerRefundId: { type: String },
    failureReason: { type: String },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const PaymentAttemptModel = mongoose.model<IPaymentAttempt>(
  'PaymentAttempt',
  PaymentAttemptSchema
);

export interface IWebhookEvent extends Document {
  provider: 'razorpay';
  providerEventId: string;
  eventType: string;
  payloadHash: string;
  processedAt: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>(
  {
    provider: { type: String, default: 'razorpay' },
    providerEventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    payloadHash: { type: String, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const WebhookEventModel = mongoose.model<IWebhookEvent>(
  'WebhookEvent',
  WebhookEventSchema
);

export interface IRefundRecord extends Document {
  bookingId: mongoose.Types.ObjectId;
  paymentAttemptId: mongoose.Types.ObjectId;
  amountPaise: number;
  status: RefundStatus;
  policyReason: string;
  providerRefundId?: string;
  createdAt: Date;
}

const RefundRecordSchema = new Schema<IRefundRecord>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    paymentAttemptId: { type: Schema.Types.ObjectId, ref: 'PaymentAttempt', required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['none', 'pending', 'processed', 'failed'], required: true },
    policyReason: { type: String, required: true },
    providerRefundId: { type: String },
  },
  { timestamps: true }
);

export const RefundRecordModel = mongoose.model<IRefundRecord>(
  'RefundRecord',
  RefundRecordSchema
);

export interface ICommissionLedger extends Document {
  bookingId: mongoose.Types.ObjectId;
  bookingReference: string;
  entryType: 'capture' | 'commission' | 'host_payable' | 'refund' | 'settlement';
  amountPaise: number;
  note: string;
  createdAt: Date;
}

const CommissionLedgerSchema = new Schema<ICommissionLedger>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    bookingReference: { type: String, required: true },
    entryType: {
      type: String,
      enum: ['capture', 'commission', 'host_payable', 'refund', 'settlement'],
      required: true,
    },
    amountPaise: { type: Number, required: true },
    note: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const CommissionLedgerModel = mongoose.model<ICommissionLedger>(
  'CommissionLedger',
  CommissionLedgerSchema
);

export interface ISettlementJob extends Document {
  bookingId: mongoose.Types.ObjectId;
  hostProfileId: mongoose.Types.ObjectId;
  idempotencyKey: string;
  eligibleAt: Date;
  status: 'scheduled' | 'processing' | 'settled' | 'held_dispute' | 'failed';
  attempts: number;
  providerTransferId?: string;
  lastError?: string;
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SettlementJobSchema = new Schema<ISettlementJob>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    hostProfileId: { type: Schema.Types.ObjectId, ref: 'HostProfile', required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    eligibleAt: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['scheduled', 'processing', 'settled', 'held_dispute', 'failed'],
      default: 'scheduled',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    providerTransferId: { type: String },
    lastError: { type: String },
    processedAt: { type: Date },
  },
  { timestamps: true }
);

SettlementJobSchema.index({ status: 1, eligibleAt: 1 });

export const SettlementJobModel = mongoose.model<ISettlementJob>(
  'SettlementJob',
  SettlementJobSchema
);

