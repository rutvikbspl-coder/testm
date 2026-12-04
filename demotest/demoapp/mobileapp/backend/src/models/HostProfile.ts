import mongoose, { Schema, Document } from 'mongoose';

export interface IHostProfile extends Document {
  userId: mongoose.Types.ObjectId;
  businessName: string;
  bio: string;
  address: string;
  contactPhone: string;
  verificationStatus: 'pending_provider_verification' | 'verified';
  routeAccountId: string;
  payoutBankLabel: string;
  payoutReady: boolean;
  rating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const HostProfileSchema = new Schema<IHostProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    businessName: { type: String, required: true, trim: true },
    bio: { type: String, default: '' },
    address: { type: String, required: true },
    contactPhone: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['pending_provider_verification', 'verified'],
      default: 'pending_provider_verification',
    },
    // Store provider reference rather than raw bank credentials
    routeAccountId: { type: String, default: '' },
    payoutBankLabel: { type: String, default: '' },
    payoutReady: { type: Boolean, default: false },
    rating: { type: Number, default: 5.0 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

HostProfileSchema.index({ verificationStatus: 1, payoutReady: 1 });

export const HostProfileModel = mongoose.model<IHostProfile>(
  'HostProfile',
  HostProfileSchema
);

