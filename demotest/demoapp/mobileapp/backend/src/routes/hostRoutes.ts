import { Router } from 'express';
import { z } from 'zod';
import { AppError, requireAuth, requireRole, signAccessToken } from '../middleware/auth';
import { ApartmentModel, AvailabilityDayModel } from '../models/Apartment';
import { BookingModel } from '../models/Booking';
import { CommissionLedgerModel, SettlementJobModel } from '../models/Finance';
import { HostProfileModel } from '../models/HostProfile';
import { ReviewModel } from '../models/Social';
import { UserModel } from '../models/User';
import {
  enumerateStayNights,
  hostDecisionOnBooking,
  verifyCheckInTimestamp,
  verifyCheckOutTimestamp,
} from '../services/bookingService';

export const hostRouter = Router();

// H01 Host Onboarding (same account can become Host; controlled provider verification)
hostRouter.post('/onboarding', requireAuth, async (req, res) => {
  const schema = z.object({
    businessName: z.string().min(2),
    address: z.string().min(4),
    contactPhone: z.string().optional(),
    bio: z.string().optional(),
    routeAccountId: z.string().min(4),
    payoutBankLabel: z.string().min(3),
    panNumber: z.string().optional(),
    aadhaarLast4: z.string().optional(),
    propertyDocName: z.string().optional(),
    propertyDocUrl: z.string().optional(),
    gstin: z.string().optional(),
    ifscCode: z.string().optional(),
    accountNumberMasked: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Complete host & Route payout details required');
  }

  const user = await UserModel.findById(req.auth!.userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

  if (!user.roles.includes('host')) {
    user.roles.push('host');
    await user.save();
  }

  const hostProfile = await HostProfileModel.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        businessName: parsed.data.businessName.trim(),
        address: parsed.data.address.trim(),
        contactPhone: parsed.data.contactPhone || user.phone,
        bio: parsed.data.bio || '',
        routeAccountId: parsed.data.routeAccountId.trim(),
        payoutBankLabel: parsed.data.payoutBankLabel.trim(),
        ...(parsed.data.panNumber ? { panNumber: parsed.data.panNumber.trim().toUpperCase() } : {}),
        ...(parsed.data.aadhaarLast4 ? { aadhaarLast4: parsed.data.aadhaarLast4.trim() } : {}),
        ...(parsed.data.propertyDocName ? { propertyDocName: parsed.data.propertyDocName.trim() } : {}),
        ...(parsed.data.propertyDocUrl ? { propertyDocUrl: parsed.data.propertyDocUrl.trim() } : {}),
        ...(parsed.data.gstin ? { gstin: parsed.data.gstin.trim().toUpperCase() } : {}),
        ...(parsed.data.ifscCode ? { ifscCode: parsed.data.ifscCode.trim().toUpperCase() } : {}),
        ...(parsed.data.accountNumberMasked
          ? { accountNumberMasked: parsed.data.accountNumberMasked.trim() }
          : {}),
        verificationStatus: 'verified',
        payoutReady: true,
      },
    },
    { upsert: true, new: true }
  );

  const accessToken = signAccessToken({
    userId: String(user._id),
    email: user.email,
    roles: user.roles,
  });

  res.status(201).json({ hostProfile, roles: user.roles, accessToken });
});

// All routes below require active Host role and strictly scope to req.auth.userId
hostRouter.use(requireAuth, requireRole('host'));

// H02 Dashboard
hostRouter.get('/dashboard', async (req, res) => {
  const hostUserId = req.auth!.userId;
  const [hostProfile, apartments, bookings] = await Promise.all([
    HostProfileModel.findOne({ userId: hostUserId }).lean(),
    ApartmentModel.find({ hostUserId }).lean(),
    BookingModel.find({ hostUserId }).sort({ createdAt: -1 }).lean(),
  ]);

  const heldPayoutPaise = bookings
    .filter((b) => b.paymentStatus === 'captured' && b.settlementStatus !== 'settled')
    .reduce((s, b) => s + b.hostPayablePaise, 0);
  const settledPayoutPaise = bookings
    .filter((b) => b.settlementStatus === 'settled')
    .reduce((s, b) => s + b.hostPayablePaise, 0);

  res.json({
    hostProfile,
    stats: {
      listingsCount: apartments.length,
      publishedCount: apartments.filter((a) => a.status === 'published').length,
      pendingRequestsCount: bookings.filter((b) => b.status === 'awaiting_host_approval').length,
      inHouseCount: bookings.filter((b) => b.status === 'checked_in').length,
      heldPayoutPaise,
      settledPayoutPaise,
    },
    recentBookings: bookings.slice(0, 10),
  });
});

// H03 Listings CRUD & Publication Eligibility Check
hostRouter.get('/apartments', async (req, res) => {
  const items = await ApartmentModel.find({ hostUserId: req.auth!.userId })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ items });
});

hostRouter.post('/apartments', async (req, res) => {
  const schema = z.object({
    title: z.string().min(3),
    subtitle: z.string().optional(),
    category: z.string().default('Serviced Loft'),
    city: z.string().min(2),
    neighborhood: z.string().min(2),
    address: z.string().min(4),
    location: z
      .object({
        lat: z.number(),
        lng: z.number(),
      })
      .optional(),
    buildingName: z.string().optional(),
    unitCategoryLabel: z.string().optional(),
    nightlyRatePaise: z.number().int().min(10000),
    weekendRatePaise: z.number().int().min(10000).optional(),
    cleaningFeePaise: z.number().int().min(0).default(0),
    securityDepositPaise: z.number().int().min(0).default(0),
    longStayDiscountPct: z.number().int().min(0).max(50).default(0),
    minNights: z.number().int().min(1).default(1),
    maxNights: z.number().int().min(1).default(30),
    maxGuests: z.number().int().min(1),
    bedrooms: z.number().int().min(1).default(1),
    bathrooms: z.number().int().min(1).default(1),
    rooms: z.number().int().min(1).default(2),
    instantBook: z.boolean().default(true),
    cancellationPolicy: z.enum(['Flexible', 'Moderate', 'Strict']).default('Flexible'),
    checkInTime: z.string().default('14:00'),
    checkOutTime: z.string().default('11:00'),
    description: z.string().optional(),
    amenities: z.array(z.string()).default([]),
    houseRules: z.array(z.string()).default([]),
    checkInGuide: z
      .object({
        accessCode: z.string(),
        wifiName: z.string(),
        wifiPassword: z.string(),
        arrivalNotes: z.string(),
      })
      .optional(),
    galleryImages: z.array(z.string()).default([]),
    unitCodes: z.array(z.string()).min(1).default(['Unit 101']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid apartment payload');

  const hostProfile = await HostProfileModel.findOne({ userId: req.auth!.userId });
  if (!hostProfile) throw new AppError(403, 'HOST_PROFILE_REQUIRED', 'Complete host onboarding first');

  const apartment = await ApartmentModel.create({
    ...parsed.data,
    weekendRatePaise: parsed.data.weekendRatePaise ?? parsed.data.nightlyRatePaise,
    hostProfileId: hostProfile._id,
    hostUserId: req.auth!.userId,
    status: 'draft',
    units: parsed.data.unitCodes.map((code) => ({
      unitCode: code,
      floor: '1st Floor',
      status: 'active',
    })),
  });

  res.status(201).json({ apartment });
});

hostRouter.patch('/apartments/:id', async (req, res) => {
  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot edit another host apartment');
  }

  Object.assign(apartment, req.body);
  await apartment.save();
  res.json({ apartment });
});

hostRouter.patch('/apartments/:id/status', async (req, res) => {
  const nextStatus = String(req.body?.status || '');
  if (!['published', 'paused'].includes(nextStatus)) {
    throw new AppError(400, 'INVALID_STATUS', 'Status must be published or paused');
  }

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot modify another host apartment');
  }

  if (nextStatus === 'published') {
    const hostProfile = await HostProfileModel.findById(apartment.hostProfileId);
    if (!hostProfile || hostProfile.verificationStatus !== 'verified' || !hostProfile.payoutReady) {
      throw new AppError(
        403,
        'ELIGIBILITY_FAILED',
        'Verified host profile and Route payout account required before publishing'
      );
    }
    if (apartment.galleryImages.length === 0 || apartment.units.length === 0) {
      throw new AppError(
        400,
        'ELIGIBILITY_FAILED',
        'At least 1 photo and 1 active unit are required before publishing'
      );
    }
  }

  apartment.status = nextStatus as 'published' | 'paused';
  await apartment.save();
  res.json({ apartment });
});

// H05 Calendar & Pricing
hostRouter.put('/apartments/:id/calendar', async (req, res) => {
  const schema = z.object({
    unitId: z.string(),
    date: z.string(),
    action: z.enum(['block', 'unblock']),
    note: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid calendar payload');

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot modify another host calendar');
  }

  if (parsed.data.action === 'unblock') {
    await AvailabilityDayModel.deleteOne({
      apartmentId: apartment._id,
      unitId: parsed.data.unitId,
      date: parsed.data.date,
      state: 'blocked',
    });
  } else {
    await AvailabilityDayModel.create({
      apartmentId: apartment._id,
      unitId: parsed.data.unitId,
      date: parsed.data.date,
      state: 'blocked',
      note: parsed.data.note || 'Host maintenance block',
    });
  }

  res.json({ ok: true });
});

hostRouter.patch('/apartments/:id/pricing', async (req, res) => {
  const schema = z.object({
    nightlyRatePaise: z.number().int().min(10000),
    weekendRatePaise: z.number().int().min(10000),
    cleaningFeePaise: z.number().int().min(0),
    minNights: z.number().int().min(1).max(30),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid pricing update');

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot edit another host apartment pricing');
  }

  apartment.nightlyRatePaise = parsed.data.nightlyRatePaise;
  apartment.weekendRatePaise = parsed.data.weekendRatePaise;
  apartment.cleaningFeePaise = parsed.data.cleaningFeePaise;
  apartment.minNights = parsed.data.minNights;
  await apartment.save();

  res.json({ apartment });
});

// H06 / H07 Host Bookings, Decisions, Offline Walk-ins, Check-in/out
hostRouter.get('/bookings', async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
  const filter: Record<string, unknown> = { hostUserId: req.auth!.userId };
  if (req.query.status) filter.status = String(req.query.status);

  const [items, total] = await Promise.all([
    BookingModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    BookingModel.countDocuments(filter),
  ]);
  res.json({ items, page, limit, total });
});

hostRouter.post('/bookings/:id/decision', async (req, res) => {
  const decision = String(req.body?.decision || '');
  if (!['accept', 'decline'].includes(decision)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Decision must be accept or decline');
  }
  const booking = await hostDecisionOnBooking({
    bookingId: String(req.params.id),
    hostUserId: req.auth!.userId,
    decision: decision as 'accept' | 'decline',
  });
  res.json({ booking });
});

hostRouter.post('/bookings/:id/assign-unit', async (req, res) => {
  const unitId = String(req.body?.unitId || '');
  const booking = await BookingModel.findById(req.params.id);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only manage own bookings');
  }

  const apartment = await ApartmentModel.findById(booking.apartmentId);
  const unit = apartment?.units.find((u) => String(u._id) === unitId);
  if (!unit) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found on this apartment');

  booking.unitId = unit._id;
  booking.unitCode = unit.unitCode;
  await booking.save();
  res.json({ booking });
});

hostRouter.post('/bookings/:id/check-in', async (req, res) => {
  const booking = await verifyCheckInTimestamp({
    bookingId: String(req.params.id),
    hostUserId: req.auth!.userId,
  });
  res.json({ booking });
});

hostRouter.post('/bookings/:id/check-out', async (req, res) => {
  const booking = await verifyCheckOutTimestamp({
    bookingId: String(req.params.id),
    hostUserId: req.auth!.userId,
  });
  res.json({ booking });
});

hostRouter.post('/bookings/offline', async (req, res) => {
  const schema = z.object({
    apartmentId: z.string(),
    guestName: z.string().min(2),
    guestPhone: z.string().min(6),
    checkInDate: z.string(),
    checkOutDate: z.string(),
    grossAmountPaise: z.number().int().min(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid walk-in payload');

  const apartment = await ApartmentModel.findById(parsed.data.apartmentId);
  if (!apartment || String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only create walk-in on own apartment');
  }

  const nightsList = enumerateStayNights(parsed.data.checkInDate, parsed.data.checkOutDate);
  const unit = apartment.units[0];
  if (!unit) throw new AppError(409, 'NO_UNITS', 'No unit configured');

  const booking = await BookingModel.create({
    reference: `RV-OFF-${Math.floor(1000 + Math.random() * 8999)}`,
    apartmentId: apartment._id,
    unitId: unit._id,
    unitCode: unit.unitCode,
    guestUserId: req.auth!.userId,
    hostProfileId: apartment.hostProfileId,
    hostUserId: req.auth!.userId,
    guestSnapshot: {
      name: parsed.data.guestName,
      email: 'walkin@roamverly.example',
      phone: parsed.data.guestPhone,
    },
    checkInDate: parsed.data.checkInDate,
    checkOutDate: parsed.data.checkOutDate,
    nights: nightsList.length,
    adults: 1,
    children: 0,
    bookingMode: 'instant',
    isOfflineWalkIn: true,
    status: 'confirmed',
    paymentStatus: 'captured',
    refundStatus: 'none',
    settlementStatus: 'settled',
    nightlySubtotalPaise: parsed.data.grossAmountPaise,
    grossAmountPaise: parsed.data.grossAmountPaise,
    commissionPaise: 0,
    hostPayablePaise: parsed.data.grossAmountPaise,
    cancellationPolicySnapshot: apartment.cancellationPolicy,
    statusHistory: [
      { status: 'confirmed', changedByRole: 'host', note: 'Offline walk-in', at: new Date() },
    ],
  });

  await AvailabilityDayModel.insertMany(
    nightsList.map((date) => ({
      apartmentId: apartment._id,
      unitId: unit._id,
      date,
      state: 'booked',
      bookingId: booking._id,
    }))
  );

  res.status(201).json({ booking });
});

// H08 Earnings & Settlements
hostRouter.get('/earnings', async (req, res) => {
  const hostUserId = req.auth!.userId;
  const bookings = await BookingModel.find({
    hostUserId,
    paymentStatus: 'captured',
  })
    .sort({ createdAt: -1 })
    .lean();

  const bookingIds = bookings.map((b) => b._id);
  const [jobs, ledger] = await Promise.all([
    SettlementJobModel.find({ bookingId: { $in: bookingIds } }).lean(),
    CommissionLedgerModel.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).lean(),
  ]);

  res.json({
    bookings,
    settlementJobs: jobs,
    ledger,
  });
});

// H10 Reviews reply/report
hostRouter.post('/reviews/:id/reply', async (req, res) => {
  const reply = String(req.body?.reply || '').trim();
  if (!reply) throw new AppError(400, 'VALIDATION_ERROR', 'Reply text required');

  const review = await ReviewModel.findById(req.params.id);
  if (!review) throw new AppError(404, 'NOT_FOUND', 'Review not found');

  const apt = await ApartmentModel.findById(review.apartmentId);
  if (!apt || String(apt.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only reply to reviews on own listings');
  }

  review.hostReply = reply;
  await review.save();
  res.json({ review });
});

hostRouter.post('/reviews/:id/report', async (req, res) => {
  const review = await ReviewModel.findById(req.params.id);
  if (!review) throw new AppError(404, 'NOT_FOUND', 'Review not found');

  const apt = await ApartmentModel.findById(review.apartmentId);
  if (!apt || String(apt.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only report reviews on own listings');
  }

  review.reported = true;
  await review.save();
  res.json({ review });
});

