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
  panNumber?: string;
  aadhaarLast4?: string;
  aadhaarDocName?: string;
  aadhaarDocUrl?: string;
  propertyDocName?: string;
  propertyDocUrl?: string;
  gstin?: string;
  ifscCode?: string;
  accountNumberMasked?: string;
  rating: number;
  reviewCount: number;
  responseRate?: number;
  joinedYear?: number;
  quickTemplates?: Array<{
    id: string;
    title: string;
    category: 'arrival' | 'checkout' | 'general' | 'custom' | 'stay';
    body: string;
  }>;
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
    panNumber: { type: String },
    aadhaarLast4: { type: String },
    aadhaarDocName: { type: String },
    aadhaarDocUrl: { type: String },
    propertyDocName: { type: String },
    propertyDocUrl: { type: String },
    gstin: { type: String },
    ifscCode: { type: String },
    accountNumberMasked: { type: String },
    rating: { type: Number, default: 5.0 },
    reviewCount: { type: Number, default: 0 },
    responseRate: { type: Number, default: 98 },
    joinedYear: { type: Number, default: 2026 },
    quickTemplates: [
      {
        id: { type: String, required: true },
        title: { type: String, required: true },
        category: {
          type: String,
          enum: ['arrival', 'checkout', 'general', 'custom', 'stay'],
          default: 'general',
        },
        body: { type: String, required: true },
      },
    ],
  },
  { timestamps: true }
);

HostProfileSchema.index({ verificationStatus: 1, payoutReady: 1 });

export const HostProfileModel = mongoose.model<IHostProfile>(
  'HostProfile',
  HostProfileSchema
);

