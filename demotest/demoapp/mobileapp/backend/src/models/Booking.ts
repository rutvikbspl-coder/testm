import mongoose, { Schema, Document } from 'mongoose';
import { CancellationPolicy } from './Apartment';

export type BookingStatus =
  | 'awaiting_host_approval'
  | 'awaiting_payment'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'completed'
  | 'declined'
  | 'expired'
  | 'cancelled_by_guest'
  | 'cancelled_by_host'
  | 'no_show';

export type PaymentStatus =
  | 'created'
  | 'pending'
  | 'captured'
  | 'failed'
  | 'partially_refunded'
  | 'refunded';

export type SettlementStatus =
  | 'held'
  | 'eligible'
  | 'processing'
  | 'settled'
  | 'failed';

export type RefundStatus = 'none' | 'pending' | 'processed' | 'failed';

export interface IBooking extends Document {
  reference: string;
  apartmentId: mongoose.Types.ObjectId;
  unitId: mongoose.Types.ObjectId;
  unitCode: string;
  guestUserId: mongoose.Types.ObjectId;
  hostProfileId: mongoose.Types.ObjectId;
  hostUserId: mongoose.Types.ObjectId;
  guestSnapshot: {
    name: string;
    email: string;
    phone: string;
  };
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD (exclusive)
  nights: number;
  adults: number;
  children: number;
  specialRequests?: string;
  promoCode?: string;
  bookingMode: 'instant' | 'request';
  isOfflineWalkIn: boolean;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  refundStatus: RefundStatus;
  settlementStatus: SettlementStatus;
  hasBlockingDispute: boolean;
  holdExpiresAt?: Date;
  // Integer paise financial snapshot
  nightlySubtotalPaise: number;
  cleaningFeePaise: number;
  discountPaise: number;
  guestServiceFeePaise: number;
  grossAmountPaise: number;
  commissionPaise: number;
  gatewayFeePaise: number;
  hostPayablePaise: number;
  refundAmountPaise: number;
  cancellationPolicySnapshot: CancellationPolicy;
  checkInVerifiedAt?: Date;
  checkOutVerifiedAt?: Date;
  checkInSource?: 'host_verify' | 'host_manual' | 'guest_self' | 'auto_schedule';
  checkOutSource?: 'host_verify' | 'host_manual' | 'guest_self' | 'auto_schedule';
  arrivalPhotoUrl?: string;
  roomAccessCode?: string;
  keyShareStatus?: 'locked' | 'unlocked';
  keySharedAt?: Date;
  hostNotes?: string;
  autoCheckInOut?: boolean;
  settlementEligibleAt?: Date;
  settledAt?: Date;
  statusHistory: Array<{
    status: string;
    changedByRole: string;
    changedByUserId?: mongoose.Types.ObjectId;
    note?: string;
    at: Date;
  }>;
  reviewed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    reference: { type: String, required: true, unique: true },
    apartmentId: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, required: true, index: true },
    unitCode: { type: String, required: true },
    guestUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hostProfileId: { type: Schema.Types.ObjectId, ref: 'HostProfile', required: true, index: true },
    hostUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    guestSnapshot: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
    },
    checkInDate: { type: String, required: true, index: true },
    checkOutDate: { type: String, required: true },
    nights: { type: Number, required: true, min: 1 },
    adults: { type: Number, required: true, min: 1 },
    children: { type: Number, default: 0, min: 0 },
    specialRequests: { type: String },
    promoCode: { type: String },
    bookingMode: { type: String, enum: ['instant', 'request'], required: true },
    isOfflineWalkIn: { type: Boolean, default: false },
    status: {
      type: String,
      enum: [
        'awaiting_host_approval',
        'awaiting_payment',
        'confirmed',
        'checked_in',
        'checked_out',
        'completed',
        'declined',
        'expired',
        'cancelled_by_guest',
        'cancelled_by_host',
        'no_show',
      ],
      required: true,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['created', 'pending', 'captured', 'failed', 'partially_refunded', 'refunded'],
      default: 'created',
      index: true,
    },
    refundStatus: {
      type: String,
      enum: ['none', 'pending', 'processed', 'failed'],
      default: 'none',
    },
    settlementStatus: {
      type: String,
      enum: ['held', 'eligible', 'processing', 'settled', 'failed'],
      default: 'held',
      index: true,
    },
    hasBlockingDispute: { type: Boolean, default: false },
    holdExpiresAt: { type: Date, index: true },
    nightlySubtotalPaise: { type: Number, required: true, min: 0 },
    cleaningFeePaise: { type: Number, default: 0, min: 0 },
    discountPaise: { type: Number, default: 0, min: 0 },
    guestServiceFeePaise: { type: Number, default: 0, min: 0 },
    grossAmountPaise: { type: Number, required: true, min: 0 },
    commissionPaise: { type: Number, required: true, min: 0 },
    gatewayFeePaise: { type: Number, default: 0, min: 0 },
    hostPayablePaise: { type: Number, required: true, min: 0 },
    refundAmountPaise: { type: Number, default: 0, min: 0 },
    cancellationPolicySnapshot: {
      type: String,
      enum: ['Flexible', 'Moderate', 'Strict'],
      required: true,
    },
    checkInVerifiedAt: { type: Date },
    checkOutVerifiedAt: { type: Date },
    checkInSource: {
      type: String,
      enum: ['host_verify', 'host_manual', 'guest_self', 'auto_schedule'],
    },
    checkOutSource: {
      type: String,
      enum: ['host_verify', 'host_manual', 'guest_self', 'auto_schedule'],
    },
    arrivalPhotoUrl: { type: String },
    roomAccessCode: { type: String },
    keyShareStatus: { type: String, enum: ['locked', 'unlocked'] },
    keySharedAt: { type: Date },
    hostNotes: { type: String },
    autoCheckInOut: { type: Boolean, default: true },
    settlementEligibleAt: { type: Date, index: true },
    settledAt: { type: Date },
    statusHistory: [
      {
        status: { type: String, required: true },
        changedByRole: { type: String, required: true },
        changedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
        note: { type: String },
        at: { type: Date, default: Date.now },
      },
    ],
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

BookingSchema.index({ hostUserId: 1, status: 1, createdAt: -1 });
BookingSchema.index({ guestUserId: 1, status: 1, createdAt: -1 });

export const BookingModel = mongoose.model<IBooking>('Booking', BookingSchema);

export interface IAuditLog extends Document {
  actorUserId?: mongoose.Types.ObjectId;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true, index: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLogModel = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

