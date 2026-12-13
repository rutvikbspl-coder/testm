import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AppError, requireAuth, requireRole } from '../middleware/auth';
import { ApartmentModel } from '../models/Apartment';
import { BookingModel } from '../models/Booking';
import { PaymentAttemptModel, RefundRecordModel, SettlementJobModel } from '../models/Finance';
import { HostProfileModel } from '../models/HostProfile';
import { ReviewModel } from '../models/Social';
import { attachAvailabilityToApartments, recalculateApartmentRating } from '../services/bookingService';

/**
 * Option 1 Admin Router — Read-Only Payments + Hosts Directory + Review Moderation.
 * Payment mutations remain strictly disallowed (no payout release/retry or refund mutations).
 */
export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/payments/overview', async (_req, res) => {
  const [all, refunds, settlementJobs, disputedBookings] = await Promise.all([
    PaymentAttemptModel.find().lean(),
    RefundRecordModel.find().lean(),
    SettlementJobModel.find().lean(),
    BookingModel.countDocuments({ hasBlockingDispute: true }),
  ]);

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
      disputedBookingsCount: disputedBookings,
      heldDisputeJobsCount: settlementJobs.filter((j) => j.status === 'held_dispute').length,
      failedJobsCount: settlementJobs.filter((j) => j.status === 'failed').length,
      refundRecordsCount: refunds.length,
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
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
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

  const [rawItems, total, hostProfiles] = await Promise.all([
    PaymentAttemptModel.find(filter)
      .populate('guestUserId', 'name email phone avatarUrl kycVerification')
      .populate('hostUserId', 'name email phone avatarUrl kycVerification')
      .populate('bookingId', 'reference status checkInDate checkOutDate checkInVerifiedAt checkOutVerifiedAt settlementEligibleAt settledAt unitCode apartmentId hostProfileId')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    PaymentAttemptModel.countDocuments(filter),
    HostProfileModel.find().select('_id userId').lean(),
  ]);

  const profileByUserId = new Map(hostProfiles.map((hp) => [String(hp.userId), String(hp._id)]));
  const items = rawItems.map((p) => {
    const hostUserId = String((p.hostUserId as { _id?: unknown } | null)?._id || p.hostUserId || '');
    const bkgObj = p.bookingId as { hostProfileId?: unknown } | null;
    const hostProfileId = bkgObj?.hostProfileId
      ? String(bkgObj.hostProfileId)
      : profileByUserId.get(hostUserId) || hostUserId;
    return { ...p, hostProfileId };
  });

  res.json({ readOnlyOption1: true, items, page, limit, total });
});

adminRouter.get('/payments/:id', async (req, res) => {
  const payment = await PaymentAttemptModel.findById(req.params.id)
    .populate({
      path: 'bookingId',
      select: 'reference status checkInDate checkOutDate checkInVerifiedAt checkOutVerifiedAt settlementEligibleAt settledAt unitCode apartmentId hostProfileId',
      populate: { path: 'apartmentId', select: 'title city' },
    })
    .populate('guestUserId', 'name email phone avatarUrl kycVerification')
    .populate('hostUserId', 'name email phone avatarUrl kycVerification')
    .lean();

  if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment record not found');

  const refunds = await RefundRecordModel.find({ paymentAttemptId: payment._id }).lean();

  res.json({
    readOnlyOption1: true,
    payment,
    refunds,
  });
});

// Read-only Admin Host Directory & Audit
adminRouter.get('/hosts', async (_req, res) => {
  const [hostProfiles, rawApartments, bookings, payments, reviews] = await Promise.all([
    HostProfileModel.find()
      .populate('userId', 'name email phone city avatarUrl kycVerification')
      .sort({ createdAt: -1 })
      .lean(),
    ApartmentModel.find()
      .populate('hostUserId', 'name phone')
      .populate('hostProfileId', 'businessName rating reviewCount')
      .lean(),
    BookingModel.find().sort({ createdAt: -1 }).lean(),
    PaymentAttemptModel.find().sort({ createdAt: -1 }).lean(),
    ReviewModel.find().sort({ createdAt: -1 }).lean(),
  ]);

  const apartments = await attachAvailabilityToApartments(rawApartments);

  const hosts = hostProfiles.map((hp) => {
    const u = (hp.userId || {}) as Record<string, any>;
    const hpId = String(hp._id);
    const uId = String(u._id || hp.userId);
    const hostListings = apartments.filter(
      (a) => String((a.hostProfileId as { _id?: unknown } | null)?._id || a.hostProfileId) === hpId
    );
    const listingIds = new Set(hostListings.map((a) => String(a._id)));
    const hostBookings = bookings.filter((b) => String(b.hostProfileId) === hpId || String(b.hostUserId) === uId);
    const hostPayments = payments.filter((p) => String(p.hostUserId) === uId);
    const hostReviews = reviews.filter((r) => listingIds.has(String(r.apartmentId)) && !r.hiddenByAdmin);

    const captured = hostPayments.filter((p) => p.status === 'captured');
    const grossCapturedPaise = captured.reduce((s, p) => s + p.grossAmountPaise, 0);
    const commissionPaise = captured.reduce((s, p) => s + p.commissionPaise, 0);
    const heldEscrowGrossPaise = captured
      .filter((p) => p.settlementStatus !== 'settled')
      .reduce((s, p) => s + p.grossAmountPaise, 0);
    const settledNetPaise = captured
      .filter((p) => p.settlementStatus === 'settled')
      .reduce((s, p) => s + p.hostPayablePaise, 0);

    return {
      hostId: hpId,
      userId: uId,
      hostName: u.name || 'Owner',
      businessName: hp.businessName,
      bio: hp.bio || '',
      address: hp.address,
      contactPhone: hp.contactPhone || u.phone || '',
      contactEmail: u.email || '',
      verificationStatus: hp.verificationStatus,
      payoutReady: Boolean(hp.payoutReady),
      payoutBankLabel: hp.payoutBankLabel || '',
      routeAccountId: hp.routeAccountId || '',
      panNumber: hp.panNumber || 'VERIFIED_ON_FILE',
      aadhaarLast4: hp.aadhaarLast4 || u.kycVerification?.idNumberMasked?.slice(-4) || '0000',
      aadhaarDocName: hp.aadhaarDocName || u.kycVerification?.documentFileName || 'ID_Proof_Document',
      aadhaarDocUrl: hp.aadhaarDocUrl || u.kycVerification?.documentUrl || '',
      propertyDocName: hp.propertyDocName || 'Property_Ownership_Doc.pdf',
      propertyDocUrl: hp.propertyDocUrl || '',
      avatarUrl: u.avatarUrl || '',
      userKyc: u.kycVerification || null,
      gstin: hp.gstin,
      ifscCode: hp.ifscCode || 'VERIFIED',
      accountNumberMasked: hp.accountNumberMasked || '••••',
      rating: hp.rating || 5.0,
      reviewCount: hostReviews.length || hp.reviewCount || 0,
      responseRate: hp.responseRate || 98,
      joinedYear: hp.joinedYear || 2026,
      publishedCount: hostListings.filter((a) => a.status === 'published').length,
      listingsCount: hostListings.length,
      activeStaysCount: hostBookings.filter((b) => ['confirmed', 'checked_in'].includes(b.status)).length,
      grossCapturedPaise,
      commissionPaise,
      heldEscrowGrossPaise,
      settledNetPaise,
    };
  });

  res.json({ readOnlyOption1: true, hosts, apartments, bookings, reviews });
});

adminRouter.get('/hosts/:id', async (req, res) => {
  const id = String(req.params.id || '');
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'HOST_NOT_FOUND', 'Host not found');
  }
  const hp = await HostProfileModel.findOne({ $or: [{ _id: id }, { userId: id }] })
    .populate('userId', 'name email phone city avatarUrl kycVerification')
    .lean();
  if (!hp) throw new AppError(404, 'HOST_NOT_FOUND', 'Host not found');

  const u = (hp.userId || {}) as Record<string, any>;
  const uId = u._id || hp.userId;
  const [rawApartments, bookings, payments] = await Promise.all([
    ApartmentModel.find({ hostProfileId: hp._id })
      .populate('hostUserId', 'name phone')
      .populate('hostProfileId', 'businessName rating reviewCount')
      .lean(),
    BookingModel.find({ $or: [{ hostProfileId: hp._id }, { hostUserId: uId }] })
      .populate('guestUserId', 'name email phone city avatarUrl kycVerification')
      .sort({ createdAt: -1 })
      .lean(),
    PaymentAttemptModel.find({ hostUserId: uId }).sort({ createdAt: -1 }).lean(),
  ]);
  const apartments = await attachAvailabilityToApartments(rawApartments);
  const aptIds = apartments.map((a) => a._id);
  const reviews = await ReviewModel.find({ apartmentId: { $in: aptIds } })
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    readOnlyOption1: true,
    hostProfile: hp,
    apartments,
    bookings,
    payments,
    reviews,
  });
});

// Admin Reviews Moderation
adminRouter.get('/reviews', async (_req, res) => {
  const items = await ReviewModel.find()
    .populate('apartmentId', 'title city hostProfileId')
    .populate('bookingId', 'reference unitCode')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ items });
});

adminRouter.patch('/reviews/:id', async (req, res) => {
  const schema = z.object({
    hiddenByAdmin: z.boolean().optional(),
    reported: z.boolean().optional(),
    adminNote: z.string().optional(),
    rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().min(3).optional(),
    categories: z
      .object({
        cleanliness: z.number().int().min(1).max(5),
        checkIn: z.number().int().min(1).max(5),
        communication: z.number().int().min(1).max(5),
        wifiAndAccuracy: z.number().int().min(1).max(5),
      })
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid moderation payload');

  const review = await ReviewModel.findById(req.params.id);
  if (!review) throw new AppError(404, 'NOT_FOUND', 'Review not found');

  Object.assign(review, parsed.data);
  await review.save();
  await recalculateApartmentRating(review.apartmentId);
  res.json({ review });
});

adminRouter.delete('/reviews/:id', async (req, res) => {
  const review = await ReviewModel.findById(req.params.id);
  if (!review) throw new AppError(404, 'NOT_FOUND', 'Review not found');

  await BookingModel.updateOne({ _id: review.bookingId }, { $set: { reviewed: false } });
  const apartmentId = review.apartmentId;
  await review.deleteOne();
  await recalculateApartmentRating(apartmentId);
  res.json({ ok: true });
});
