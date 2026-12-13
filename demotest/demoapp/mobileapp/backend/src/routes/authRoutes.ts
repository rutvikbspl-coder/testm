import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import {
  AppError,
  requireAuth,
  signAccessToken,
  signRefreshToken,
} from '../middleware/auth';
import { AuditLogModel } from '../models/Booking';
import { ApartmentModel } from '../models/Apartment';
import { HostProfileModel } from '../models/HostProfile';
import { DeviceTokenModel, NotificationModel, WishlistModel } from '../models/Social';
import { OtpChallengeModel, SessionModel, UserModel } from '../models/User';
import {
  buildBrandedEmailHtml,
  buildBrandedTextSummary,
  EMAIL_HERO_IMAGES,
  sendEmailViaBrevo,
} from '../services/emailService';

export const authRouter = Router();

function hashToken(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

const otpRequestSchema = z.object({
  email: z.string().email(),
});

authRouter.post('/otp/request', async (req, res) => {
  const parsed = otpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Valid email is required');
  }
  const email = parsed.data.email.toLowerCase().trim();
  const existingUser = await UserModel.findOne({ email }).select('_id status').lean();
  const code =
    env.nodeEnv === 'production'
      ? String(Math.floor(100000 + Math.random() * 899999))
      : '123456';

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await OtpChallengeModel.create({
    email,
    codeHash: hashToken(code),
    expiresAt,
  });

  const otpTemplate = {
    badgeLabel: 'Security Verification',
    title: 'Your Bistro & Bed Sign-In Code',
    body: 'Use the 6-digit verification code below to securely sign in or complete your KYC registration on Bistro & Bed.',
    heroImageUrl: EMAIL_HERO_IMAGES.otp,
    otpCode: code,
    facts: [
      { label: 'Email Address', value: email },
      { label: 'Account Status', value: existingUser && existingUser.status === 'active' ? 'Existing Member' : 'New Registration' },
      { label: 'Code Expiry', value: '10 Minutes' },
    ],
    ctaLabel: 'Enter Code in App',
    footerNote: 'If you did not request this login code, you can safely ignore this email.',
  };

  const delivery = await sendEmailViaBrevo({
    toEmail: email,
    subject: `Your Bistro & Bed verification code: ${code}`,
    htmlContent: buildBrandedEmailHtml(otpTemplate),
    textContent: buildBrandedTextSummary(otpTemplate),
  });

  res.json({
    ok: true,
    email,
    accountExists: Boolean(existingUser && existingUser.status === 'active'),
    expiresInSeconds: 600,
    deliveredVia: delivery.deliveredVia,
    ...(env.nodeEnv !== 'production' ? { devOtpHint: code } : {}),
  });
});

const otpVerifySchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  name: z.string().min(1).optional(),
  city: z.string().optional(),
  phone: z.string().optional(),
  avatarUrl: z.string().optional(),
  kycVerification: z
    .object({
      idType: z.enum(['Aadhaar', 'Passport', 'Driving License']),
      idNumberMasked: z.string(),
      documentFileName: z.string().optional(),
      documentUrl: z.string().optional(),
      selfieVerified: z.boolean(),
      status: z.enum(['verified', 'pending']),
      verifiedAt: z.string().optional(),
    })
    .optional(),
});

authRouter.post('/otp/verify', async (req, res) => {
  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Valid email and 6-digit code required');
  }
  const email = parsed.data.email.toLowerCase().trim();
  const challenge = await OtpChallengeModel.findOne({
    email,
    consumedAt: { $exists: false },
  }).sort({ createdAt: -1 });

  if (!challenge) {
    throw new AppError(400, 'OTP_NOT_FOUND', 'No active OTP challenge found');
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    throw new AppError(400, 'OTP_EXPIRED', 'OTP has expired. Request a new code.');
  }
  if (challenge.codeHash !== hashToken(parsed.data.code)) {
    challenge.attempts += 1;
    await challenge.save();
    throw new AppError(401, 'OTP_INVALID', 'Invalid verification code');
  }

  challenge.consumedAt = new Date();
  await challenge.save();

  let user = await UserModel.findOne({ email });
  if (!user) {
    const fallbackName =
      parsed.data.name?.trim() || email.split('@')[0].replace(/[._]/g, ' ');
    user = await UserModel.create({
      email,
      name: fallbackName,
      phone: parsed.data.phone?.trim() || '',
      city: parsed.data.city?.trim() || 'Bengaluru',
      avatarUrl: parsed.data.avatarUrl?.trim() || '',
      kycVerification: parsed.data.kycVerification
        ? {
            ...parsed.data.kycVerification,
            verifiedAt: parsed.data.kycVerification.verifiedAt
              ? new Date(parsed.data.kycVerification.verifiedAt)
              : new Date(),
          }
        : undefined,
      roles: ['guest'],
    });
  } else if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_DELETED', 'Account has been deactivated');
  } else if (
    parsed.data.name ||
    parsed.data.phone ||
    parsed.data.city ||
    parsed.data.avatarUrl ||
    parsed.data.kycVerification
  ) {
    if (parsed.data.name?.trim()) user.name = parsed.data.name.trim();
    if (parsed.data.phone?.trim()) user.phone = parsed.data.phone.trim();
    if (parsed.data.city?.trim()) user.city = parsed.data.city.trim();
    if (parsed.data.avatarUrl?.trim()) user.avatarUrl = parsed.data.avatarUrl.trim();
    if (parsed.data.kycVerification) {
      user.kycVerification = {
        ...parsed.data.kycVerification,
        verifiedAt: parsed.data.kycVerification.verifiedAt
          ? new Date(parsed.data.kycVerification.verifiedAt)
          : new Date(),
      };
    }
    await user.save();
  }

  const hostProfile = await HostProfileModel.findOne({ userId: user._id }).lean();

  const accessToken = signAccessToken({
    userId: String(user._id),
    email: user.email,
    roles: user.roles,
  });
  const refreshToken = signRefreshToken(String(user._id));

  await SessionModel.create({
    userId: user._id,
    refreshTokenHash: hashToken(refreshToken),
    userAgent: req.headers['user-agent'],
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  res.json({
    accessToken,
    refreshToken,
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      city: user.city,
      avatarUrl: user.avatarUrl || '',
      kycVerification: user.kycVerification,
      roles: user.roles,
      hostProfile,
    },
  });
});

// Provisioned Read-Only Admin Login (Option 1 — never allows public Admin signup)
authRouter.post('/admin/login', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Email and password required');
  }

  const user = await UserModel.findOne({
    email: parsed.data.email.toLowerCase().trim(),
    roles: 'admin',
    status: 'active',
  }).select('+passwordHash');

  if (!user || !user.passwordHash) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid provisioned Admin credentials');
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid provisioned Admin credentials');
  }

  const accessToken = signAccessToken({
    userId: String(user._id),
    email: user.email,
    roles: user.roles,
  });
  const refreshToken = signRefreshToken(String(user._id));

  await SessionModel.create({
    userId: user._id,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  res.json({
    accessToken,
    refreshToken,
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      roles: user.roles,
      readOnlyOption1: true,
    },
  });
});

authRouter.post('/refresh', async (req, res) => {
  const refreshToken = String(req.body?.refreshToken || '');
  if (!refreshToken) throw new AppError(400, 'MISSING_TOKEN', 'Refresh token required');

  let decoded: { userId: string };
  try {
    decoded = jwt.verify(refreshToken, env.jwtRefreshSecret) as { userId: string };
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token invalid or expired');
  }

  const session = await SessionModel.findOne({
    userId: decoded.userId,
    refreshTokenHash: hashToken(refreshToken),
    revokedAt: { $exists: false },
  });
  if (!session) throw new AppError(401, 'SESSION_REVOKED', 'Session no longer active');

  const user = await UserModel.findById(decoded.userId);
  if (!user || user.status !== 'active') {
    throw new AppError(401, 'ACCOUNT_INACTIVE', 'Account inactive');
  }

  const accessToken = signAccessToken({
    userId: String(user._id),
    email: user.email,
    roles: user.roles,
  });
  res.json({ accessToken });
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  const refreshToken = String(req.body?.refreshToken || '');
  const expoPushToken = String(req.body?.expoPushToken || '').trim();
  if (refreshToken) {
    await SessionModel.updateOne(
      { userId: req.auth!.userId, refreshTokenHash: hashToken(refreshToken) },
      { $set: { revokedAt: new Date() } }
    );
  }
  if (expoPushToken) {
    await DeviceTokenModel.deleteOne({ userId: req.auth!.userId, expoPushToken });
  }
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const [user, hostProfile] = await Promise.all([
    UserModel.findById(req.auth!.userId).lean(),
    HostProfileModel.findOne({ userId: req.auth!.userId }).lean(),
  ]);
  res.json({ user: user ? { ...user, hostProfile } : null });
});

authRouter.patch('/me', requireAuth, async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    phone: z.string().optional(),
    city: z.string().optional(),
    avatarUrl: z.string().optional(),
    marketingOptIn: z.boolean().optional(),
    pushOptIn: z.boolean().optional(),
    kycVerification: z
      .object({
        idType: z.enum(['Aadhaar', 'Passport', 'Driving License']),
        idNumberMasked: z.string(),
        documentFileName: z.string().optional(),
        documentUrl: z.string().optional(),
        selfieVerified: z.boolean(),
        status: z.enum(['verified', 'pending']),
        verifiedAt: z.string().optional(),
      })
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid profile update');

  const updateSet: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.kycVerification) {
    updateSet.kycVerification = {
      ...parsed.data.kycVerification,
      verifiedAt: parsed.data.kycVerification.verifiedAt
        ? new Date(parsed.data.kycVerification.verifiedAt)
        : new Date(),
    };
  }

  const updated = await UserModel.findByIdAndUpdate(
    req.auth!.userId,
    { $set: updateSet },
    { new: true }
  ).lean();
  const hostProfile = await HostProfileModel.findOne({ userId: req.auth!.userId }).lean();
  res.json({ user: updated ? { ...updated, hostProfile } : null });
});

export async function performAccountDeletion(userId: string, actorRole: string) {
  await UserModel.findByIdAndUpdate(userId, {
    $set: {
      status: 'deleted',
      name: 'Deleted User',
      email: `deleted_${userId}@deleted.bistroandbed.local`,
      phone: '',
      city: '',
      avatarUrl: '',
      pushOptIn: false,
      marketingOptIn: false,
    },
    $unset: { kycVerification: 1 },
  });
  await Promise.all([
    SessionModel.updateMany({ userId }, { $set: { revokedAt: new Date() } }),
    DeviceTokenModel.deleteMany({ userId }),
    WishlistModel.deleteMany({ userId }),
    NotificationModel.deleteMany({ userId }),
    ApartmentModel.updateMany({ hostUserId: userId }, { $set: { status: 'paused' } }),
    AuditLogModel.create({
      actorUserId: userId,
      actorRole,
      action: 'ACCOUNT_DELETED',
      entityType: 'User',
      entityId: userId,
    }),
  ]);
}

authRouter.delete('/me', requireAuth, async (req, res) => {
  await performAccountDeletion(req.auth!.userId, req.auth!.roles.join(','));
  res.json({ ok: true, deletedAt: new Date().toISOString() });
});

// Public Web Account Deletion endpoints (required for Google Play Store external URL)
authRouter.post('/public-delete/request', async (req, res) => {
  const parsed = otpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Valid account email is required');
  }
  const email = parsed.data.email.toLowerCase().trim();
  const user = await UserModel.findOne({ email, status: 'active' }).select('_id email').lean();
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'No active account found for this email');
  }
  const code =
    env.nodeEnv === 'production'
      ? String(Math.floor(100000 + Math.random() * 899999))
      : '123456';
  await OtpChallengeModel.create({
    email,
    codeHash: hashToken(code),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  const deleteTemplate = {
    badgeLabel: 'Account Security',
    title: 'Confirm Account Deletion',
    body: 'We received a request to permanently delete your Bistro & Bed account and personal data. Enter the 6-digit security code below to confirm.',
    heroImageUrl: EMAIL_HERO_IMAGES.otp,
    otpCode: code,
    facts: [
      { label: 'Account Email', value: email },
      { label: 'Action', value: 'Permanent Data Erasure' },
      { label: 'Code Expiry', value: '10 Minutes' },
    ],
    footerNote: 'If you did not request account deletion, change nothing and contact Bistro & Bed Care immediately.',
  };

  const delivery = await sendEmailViaBrevo({
    toEmail: email,
    subject: 'Confirm Bistro & Bed Account Deletion',
    htmlContent: buildBrandedEmailHtml(deleteTemplate),
    textContent: buildBrandedTextSummary(deleteTemplate),
  });
  res.json({
    ok: true,
    email,
    deliveredVia: delivery.deliveredVia,
    ...(env.nodeEnv !== 'production' ? { devOtpHint: code } : {}),
  });
});

authRouter.post('/public-delete/confirm', async (req, res) => {
  const schema = z.object({ email: z.string().email(), code: z.string().length(6) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Email and 6-digit verification code required');
  }
  const email = parsed.data.email.toLowerCase().trim();
  const challenge = await OtpChallengeModel.findOne({
    email,
    consumedAt: { $exists: false },
  }).sort({ createdAt: -1 });
  if (!challenge || challenge.expiresAt.getTime() <= Date.now()) {
    throw new AppError(400, 'OTP_EXPIRED', 'Verification code missing or expired');
  }
  if (challenge.codeHash !== hashToken(parsed.data.code)) {
    throw new AppError(401, 'OTP_INVALID', 'Invalid verification code');
  }
  const user = await UserModel.findOne({ email, status: 'active' });
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Active account not found');
  }
  challenge.consumedAt = new Date();
  await challenge.save();
  await performAccountDeletion(String(user._id), user.roles.join(','));
  res.json({ ok: true, deletedAt: new Date().toISOString() });
});

