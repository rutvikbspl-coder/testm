import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'guest' | 'host' | 'admin';

export interface IUser extends Document {
  email: string;
  passwordHash?: string;
  name: string;
  phone: string;
  city: string;
  avatarUrl?: string;
  kycVerification?: {
    idType: 'Aadhaar' | 'Passport' | 'Driving License';
    idNumberMasked: string;
    documentFileName?: string;
    documentUrl?: string;
    selfieVerified: boolean;
    status: 'verified' | 'pending';
    verifiedAt?: Date;
  };
  roles: UserRole[];
  status: 'active' | 'deleted';
  marketingOptIn: boolean;
  pushOptIn: boolean;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    city: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    kycVerification: {
      idType: { type: String, enum: ['Aadhaar', 'Passport', 'Driving License'] },
      idNumberMasked: { type: String },
      documentFileName: { type: String },
      documentUrl: { type: String },
      selfieVerified: { type: Boolean },
      status: { type: String, enum: ['verified', 'pending'] },
      verifiedAt: { type: Date },
    },
    roles: {
      type: [String],
      enum: ['guest', 'host', 'admin'],
      default: ['guest'],
    },
    status: { type: String, enum: ['active', 'deleted'], default: 'active' },
    marketingOptIn: { type: Boolean, default: true },
    pushOptIn: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

UserSchema.index({ roles: 1, status: 1 });

export const UserModel = mongoose.model<IUser>('User', UserSchema);

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  refreshTokenHash: string;
  userAgent?: string;
  revokedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    userAgent: { type: String },
    revokedAt: { type: Date },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SessionModel = mongoose.model<ISession>('Session', SessionSchema);

export interface IOtpChallenge extends Document {
  email: string;
  codeHash: string;
  attempts: number;
  consumedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
}

const OtpChallengeSchema = new Schema<IOtpChallenge>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    consumedAt: { type: Date },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Retention rule: automatically purge expired OTP challenges
OtpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpChallengeModel = mongoose.model<IOtpChallenge>(
  'OtpChallenge',
  OtpChallengeSchema
);

