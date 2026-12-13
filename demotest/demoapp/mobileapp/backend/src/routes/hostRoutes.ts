import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError, requireAuth, requireRole, signAccessToken } from '../middleware/auth';
import { ApartmentModel, AvailabilityDayModel } from '../models/Apartment';
import { BookingModel } from '../models/Booking';
import { CommissionLedgerModel, PaymentAttemptModel, SettlementJobModel } from '../models/Finance';
import { HostProfileModel } from '../models/HostProfile';
import { NotificationModel, ReviewModel } from '../models/Social';
import { UserModel } from '../models/User';
import {
  attachAvailabilityToApartments,
  enumerateStayNights,
  hostDecisionOnBooking,
  issueHostBookingRefund,
  verifyCheckInTimestamp,
  verifyCheckOutTimestamp,
} from '../services/bookingService';
import { runSettlementRecoveryPass } from '../services/settlementWorker';
import { sendActivityEmailToUser } from '../services/emailService';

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
    aadhaarDocName: z.string().optional(),
    aadhaarDocUrl: z.string().optional(),
    idType: z.enum(['Aadhaar', 'Passport', 'Driving License']).optional(),
    idNumberMasked: z.string().optional(),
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
  }
  if (parsed.data.aadhaarDocUrl || parsed.data.aadhaarLast4 || parsed.data.idNumberMasked) {
    user.kycVerification = {
      idType: parsed.data.idType || user.kycVerification?.idType || 'Aadhaar',
      idNumberMasked:
        parsed.data.idNumberMasked ||
        (parsed.data.aadhaarLast4 ? `XXXX-XXXX-${parsed.data.aadhaarLast4}` : undefined) ||
        user.kycVerification?.idNumberMasked ||
        'XXXX-XXXX-0000',
      documentFileName:
        parsed.data.aadhaarDocName ||
        user.kycVerification?.documentFileName ||
        'Aadhaar_Front_Back.jpg',
      documentUrl: parsed.data.aadhaarDocUrl || user.kycVerification?.documentUrl,
      selfieVerified: true,
      status: 'verified',
      verifiedAt: new Date(),
    };
  }
  await user.save();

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
        ...(parsed.data.aadhaarDocName ? { aadhaarDocName: parsed.data.aadhaarDocName.trim() } : {}),
        ...(parsed.data.aadhaarDocUrl ? { aadhaarDocUrl: parsed.data.aadhaarDocUrl.trim() } : {}),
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

  void sendActivityEmailToUser({
    userId: String(user._id),
    roleLabel: 'Owner',
    title: `Owner Account Verified • ${hostProfile.businessName}`,
    body: `Your Bistro & Bed Owner KYC & payout setup (${hostProfile.payoutBankLabel}) is active.`,
    deepLink: '/(host)/dashboard',
  }).catch(() => undefined);

  res.status(201).json({ hostProfile, roles: user.roles, accessToken });
});

// All routes below require active Host role and strictly scope to req.auth.userId
hostRouter.use(requireAuth, requireRole('host'));

// Update host profile & quick reply templates
hostRouter.patch('/profile', async (req, res) => {
  const schema = z.object({
    businessName: z.string().min(2).optional(),
    bio: z.string().optional(),
    address: z.string().min(2).optional(),
    payoutBankLabel: z.string().min(2).optional(),
    contactPhone: z.string().optional(),
    panNumber: z.string().optional(),
    aadhaarLast4: z.string().optional(),
    aadhaarDocName: z.string().optional(),
    aadhaarDocUrl: z.string().optional(),
    propertyDocName: z.string().optional(),
    propertyDocUrl: z.string().optional(),
    gstin: z.string().optional(),
    ifscCode: z.string().optional(),
    accountNumberMasked: z.string().optional(),
    quickTemplates: z
      .array(
        z.object({
          id: z.string(),
          title: z.string().min(1),
          category: z.enum(['arrival', 'checkout', 'general', 'custom', 'stay']).default('general'),
          body: z.string().min(1),
        })
      )
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid host profile update');

  const updated = await HostProfileModel.findOneAndUpdate(
    { userId: req.auth!.userId },
    { $set: parsed.data },
    { new: true }
  ).lean();
  if (!updated) throw new AppError(404, 'HOST_PROFILE_NOT_FOUND', 'Host profile not found');
  res.json({ hostProfile: updated });
});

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
  const rawItems = await ApartmentModel.find({ hostUserId: req.auth!.userId })
    .populate('hostUserId', 'name phone')
    .populate('hostProfileId', 'businessName rating reviewCount')
    .sort({ createdAt: -1 })
    .lean();
  const items = await attachAvailabilityToApartments(rawItems);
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
    autoCheckInOut: z.boolean().default(true),
    description: z.string().optional(),
    offerBadge: z.string().optional(),
    amenities: z.array(z.string()).default([]),
    houseRules: z.array(z.string()).default([]),
    checkInGuide: z
      .object({
        accessMethod: z.string().optional(),
        accessCode: z.string(),
        wifiName: z.string(),
        wifiPassword: z.string(),
        arrivalNotes: z.string(),
      })
      .optional(),
    galleryImages: z.array(z.string()).default([]),
    status: z.enum(['draft', 'published', 'paused']).optional(),
    unitCodes: z.array(z.string()).min(1).default(['Unit 101']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid apartment payload');

  const hostProfile = await HostProfileModel.findOne({ userId: req.auth!.userId });
  if (!hostProfile) throw new AppError(403, 'HOST_PROFILE_REQUIRED', 'Complete host onboarding first');

  const requestedStatus = parsed.data.status || 'draft';
  if (
    requestedStatus === 'published' &&
    (hostProfile.verificationStatus !== 'verified' ||
      !hostProfile.payoutReady ||
      parsed.data.galleryImages.length === 0)
  ) {
    throw new AppError(
      400,
      'ELIGIBILITY_FAILED',
      'Verified host payout account and at least 1 photo required to publish'
    );
  }

  const apartment = await ApartmentModel.create({
    ...parsed.data,
    weekendRatePaise: parsed.data.weekendRatePaise ?? parsed.data.nightlyRatePaise,
    hostProfileId: hostProfile._id,
    hostUserId: req.auth!.userId,
    status: requestedStatus,
    units: parsed.data.unitCodes.map((code) => ({
      unitCode: code,
      floor: '1st Floor',
      status: 'active',
    })),
  });

  res.status(201).json({ apartment });
});

hostRouter.patch('/apartments/:id', async (req, res) => {
  const schema = z.object({
    title: z.string().min(3).optional(),
    subtitle: z.string().optional(),
    category: z.string().optional(),
    city: z.string().optional(),
    neighborhood: z.string().optional(),
    address: z.string().optional(),
    location: z.object({ lat: z.number(), lng: z.number() }).optional(),
    buildingName: z.string().optional(),
    unitCategoryLabel: z.string().optional(),
    nightlyRatePaise: z.number().int().min(10000).optional(),
    weekendRatePaise: z.number().int().min(10000).optional(),
    cleaningFeePaise: z.number().int().min(0).optional(),
    securityDepositPaise: z.number().int().min(0).optional(),
    longStayDiscountPct: z.number().int().min(0).max(50).optional(),
    minNights: z.number().int().min(1).optional(),
    maxNights: z.number().int().min(1).optional(),
    maxGuests: z.number().int().min(1).optional(),
    bedrooms: z.number().int().min(1).optional(),
    bathrooms: z.number().int().min(1).optional(),
    rooms: z.number().int().min(1).optional(),
    instantBook: z.boolean().optional(),
    cancellationPolicy: z.enum(['Flexible', 'Moderate', 'Strict']).optional(),
    checkInTime: z.string().optional(),
    checkOutTime: z.string().optional(),
    autoCheckInOut: z.boolean().optional(),
    description: z.string().optional(),
    offerBadge: z.string().optional(),
    amenities: z.array(z.string()).optional(),
    houseRules: z.array(z.string()).optional(),
    checkInGuide: z
      .object({
        accessMethod: z.string().optional(),
        accessCode: z.string(),
        wifiName: z.string(),
        wifiPassword: z.string(),
        arrivalNotes: z.string(),
      })
      .optional(),
    galleryImages: z.array(z.string()).optional(),
    status: z.enum(['draft', 'published', 'paused']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid apartment update payload');

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot edit another host apartment');
  }

  Object.assign(apartment, parsed.data);
  await apartment.save();
  res.json({ apartment });
});

hostRouter.delete('/apartments/:id', async (req, res) => {
  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot delete another host apartment');
  }

  const activeBookings = await BookingModel.countDocuments({
    apartmentId: apartment._id,
    status: { $in: ['awaiting_host_approval', 'awaiting_payment', 'confirmed', 'checked_in'] },
  });
  if (activeBookings > 0) {
    throw new AppError(409, 'ACTIVE_BOOKINGS', 'Cannot delete listing with active bookings; pause it instead.');
  }

  await AvailabilityDayModel.deleteMany({ apartmentId: apartment._id });
  await apartment.deleteOne();
  res.json({ ok: true });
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

// Units CRUD
hostRouter.post('/apartments/:id/units', async (req, res) => {
  const schema = z.object({
    unitCode: z.string().min(2),
    floor: z.string().default('1st Floor'),
    unitLabel: z.string().optional(),
    nightlyRatePaise: z.number().int().min(10000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Valid unit code required');

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot modify another host apartment');
  }

  apartment.units.push({
    unitCode: parsed.data.unitCode.trim(),
    floor: parsed.data.floor.trim() || '1st Floor',
    unitLabel: parsed.data.unitLabel?.trim(),
    nightlyRatePaise: parsed.data.nightlyRatePaise,
    status: 'active',
  } as never);
  await apartment.save();
  res.status(201).json({ apartment });
});

hostRouter.patch('/apartments/:id/units/:unitId', async (req, res) => {
  const schema = z.object({
    unitCode: z.string().min(1).optional(),
    floor: z.string().optional(),
    unitLabel: z.string().optional(),
    status: z.enum(['active', 'maintenance']).optional(),
    nightlyRatePaise: z.number().int().min(10000).nullable().optional(),
    photos: z.array(z.string()).optional(),
    checkInGuide: z
      .object({
        accessMethod: z.string().optional(),
        accessCode: z.string().optional(),
        wifiName: z.string().optional(),
        wifiPassword: z.string().optional(),
        arrivalNotes: z.string().optional(),
      })
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid unit update');

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot modify another host apartment');
  }

  const unit = apartment.units.find((u) => String(u._id) === req.params.unitId);
  if (!unit) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found');

  if (parsed.data.unitCode !== undefined) unit.unitCode = parsed.data.unitCode.trim();
  if (parsed.data.floor !== undefined) unit.floor = parsed.data.floor.trim();
  if (parsed.data.unitLabel !== undefined) unit.unitLabel = parsed.data.unitLabel;
  if (parsed.data.status !== undefined) unit.status = parsed.data.status;
  if (parsed.data.nightlyRatePaise !== undefined) {
    unit.nightlyRatePaise = parsed.data.nightlyRatePaise === null ? undefined : parsed.data.nightlyRatePaise;
  }
  if (parsed.data.photos !== undefined) unit.photos = parsed.data.photos;
  if (parsed.data.checkInGuide !== undefined) {
    unit.checkInGuide = { ...(unit.checkInGuide || {}), ...parsed.data.checkInGuide };
  }
  await apartment.save();
  res.json({ apartment });
});

// H05 Calendar & Pricing
hostRouter.put('/apartments/:id/calendar', async (req, res) => {
  const schema = z.object({
    unitId: z.string().optional(),
    date: z.string(),
    action: z.enum(['block', 'unblock', 'price']),
    customNightlyPaise: z.number().int().min(10000).optional(),
    note: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid calendar payload');

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot modify another host calendar');
  }

  const targetUnits = parsed.data.unitId
    ? apartment.units.filter((u) => String(u._id) === parsed.data.unitId)
    : apartment.units.filter((u) => u.status === 'active');

  if (targetUnits.length === 0) {
    throw new AppError(404, 'UNIT_NOT_FOUND', 'No matching unit found');
  }

  for (const unit of targetUnits) {
    if (parsed.data.action === 'unblock') {
      await AvailabilityDayModel.deleteOne({
        apartmentId: apartment._id,
        unitId: unit._id,
        date: parsed.data.date,
        state: 'blocked',
      });
    } else if (parsed.data.action === 'block') {
      await AvailabilityDayModel.updateOne(
        { unitId: unit._id, date: parsed.data.date },
        {
          $set: {
            apartmentId: apartment._id,
            state: 'blocked',
            ...(parsed.data.customNightlyPaise ? { customNightlyPaise: parsed.data.customNightlyPaise } : {}),
            note: parsed.data.note || 'Host maintenance block',
          },
        },
        { upsert: true }
      );
    } else if (parsed.data.action === 'price') {
      if (parsed.data.customNightlyPaise) {
        await AvailabilityDayModel.updateOne(
          { unitId: unit._id, date: parsed.data.date },
          {
            $set: {
              apartmentId: apartment._id,
              customNightlyPaise: parsed.data.customNightlyPaise,
              note: parsed.data.note || 'Custom nightly rate',
            },
            $setOnInsert: { state: 'price_override' },
          },
          { upsert: true }
        );
      } else {
        await AvailabilityDayModel.deleteOne({
          apartmentId: apartment._id,
          unitId: unit._id,
          date: parsed.data.date,
          state: { $in: ['blocked', 'price_override'] },
        });
      }
    }
  }

  res.json({ ok: true });
});

hostRouter.patch('/apartments/:id/pricing', async (req, res) => {
  const schema = z.object({
    nightlyRatePaise: z.number().int().min(10000),
    weekendRatePaise: z.number().int().min(10000),
    cleaningFeePaise: z.number().int().min(0),
    minNights: z.number().int().min(1).max(30),
    securityDepositPaise: z.number().int().min(0).optional(),
    longStayDiscountPct: z.number().int().min(0).max(50).optional(),
    maxNights: z.number().int().min(1).optional(),
    instantBook: z.boolean().optional(),
    checkInTime: z.string().optional(),
    checkOutTime: z.string().optional(),
    autoCheckInOut: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid pricing update');

  const apartment = await ApartmentModel.findById(req.params.id);
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  if (String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot edit another host apartment pricing');
  }

  Object.assign(apartment, parsed.data);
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
      .populate('apartmentId', 'title city neighborhood galleryImages checkInTime checkOutTime checkInGuide')
      .populate('guestUserId', 'name email phone city avatarUrl kycVerification')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    BookingModel.countDocuments(filter),
  ]);
  res.json({ items, page, limit, total });
});

hostRouter.patch('/bookings/:id', async (req, res) => {
  const schema = z.object({
    guestName: z.string().min(1).optional(),
    guestPhone: z.string().optional(),
    guestEmail: z.string().optional(),
    checkInDate: z.string().optional(),
    checkOutDate: z.string().optional(),
    adults: z.number().int().min(1).optional(),
    children: z.number().int().min(0).optional(),
    specialRequests: z.string().optional(),
    hostNotes: z.string().optional(),
    grossAmountPaise: z.number().int().min(0).optional(),
    autoCheckInOut: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid booking update');

  const booking = await BookingModel.findById(req.params.id);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only edit own bookings');
  }

  if (parsed.data.guestName !== undefined) booking.guestSnapshot.name = parsed.data.guestName;
  if (parsed.data.guestPhone !== undefined) booking.guestSnapshot.phone = parsed.data.guestPhone;
  if (parsed.data.guestEmail !== undefined) booking.guestSnapshot.email = parsed.data.guestEmail;
  const datesChanged =
    (parsed.data.checkInDate !== undefined && parsed.data.checkInDate !== booking.checkInDate) ||
    (parsed.data.checkOutDate !== undefined && parsed.data.checkOutDate !== booking.checkOutDate);
  if (parsed.data.checkInDate !== undefined) booking.checkInDate = parsed.data.checkInDate;
  if (parsed.data.checkOutDate !== undefined) booking.checkOutDate = parsed.data.checkOutDate;
  if (datesChanged) {
    const nightsList = enumerateStayNights(booking.checkInDate, booking.checkOutDate);
    if (['awaiting_host_approval', 'awaiting_payment', 'confirmed', 'checked_in'].includes(booking.status)) {
      const conflicts = await AvailabilityDayModel.countDocuments({
        unitId: booking.unitId,
        date: { $in: nightsList },
        bookingId: { $ne: booking._id },
        $or: [{ state: { $in: ['booked', 'blocked'] } }, { state: 'held', holdExpiresAt: { $gt: new Date() } }],
      });
      if (conflicts > 0) {
        throw new AppError(409, 'DATES_UNAVAILABLE', 'Unit already booked/blocked on selected dates');
      }
      await AvailabilityDayModel.deleteMany({ bookingId: booking._id });
      await AvailabilityDayModel.deleteMany({
        unitId: booking.unitId,
        date: { $in: nightsList },
        state: 'price_override',
      });
      const dayState = booking.paymentStatus === 'captured' ? 'booked' : 'held';
      await AvailabilityDayModel.insertMany(
        nightsList.map((date) => ({
          apartmentId: booking.apartmentId,
          unitId: booking.unitId,
          date,
          state: dayState,
          bookingId: booking._id,
          holdExpiresAt: dayState === 'held' ? booking.holdExpiresAt : undefined,
        }))
      );
    }
    booking.nights = nightsList.length;
  }
  if (parsed.data.adults !== undefined) booking.adults = parsed.data.adults;
  if (parsed.data.children !== undefined) booking.children = parsed.data.children;
  if (parsed.data.specialRequests !== undefined) booking.specialRequests = parsed.data.specialRequests;
  if (parsed.data.hostNotes !== undefined) booking.hostNotes = parsed.data.hostNotes;
  if (parsed.data.autoCheckInOut !== undefined) booking.autoCheckInOut = parsed.data.autoCheckInOut;
  if (parsed.data.grossAmountPaise !== undefined) {
    booking.grossAmountPaise = parsed.data.grossAmountPaise;
    booking.hostPayablePaise = Math.max(0, parsed.data.grossAmountPaise - booking.commissionPaise);
    await PaymentAttemptModel.updateMany(
      { bookingId: booking._id, status: 'captured' },
      {
        $set: {
          grossAmountPaise: booking.grossAmountPaise,
          hostPayablePaise: booking.hostPayablePaise,
        },
      }
    );
  }
  await booking.save();
  res.json({ booking });
});

hostRouter.patch('/bookings/:id/room-key', async (req, res) => {
  const schema = z.object({
    roomAccessCode: z.string().optional(),
    keyShareStatus: z.enum(['locked', 'unlocked']).optional(),
    regenerate: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid room key update');

  const booking = await BookingModel.findById(req.params.id);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only manage own bookings');
  }

  if (parsed.data.regenerate) {
    booking.roomAccessCode = `${Math.floor(1000 + Math.random() * 8999)}#`;
  } else if (parsed.data.roomAccessCode !== undefined) {
    booking.roomAccessCode = parsed.data.roomAccessCode.trim();
  }
  if (parsed.data.keyShareStatus !== undefined) {
    booking.keyShareStatus = parsed.data.keyShareStatus;
    if (parsed.data.keyShareStatus === 'unlocked') {
      booking.keySharedAt = new Date();
      await NotificationModel.create({
        userId: booking.guestUserId,
        recipientRole: 'guest',
        category: 'booking',
        title: `Room Key Unlocked • ${booking.reference}`,
        body: `Door Code: ${booking.roomAccessCode || 'Ready in Check-in Guide'}.`,
        deepLink: `/(guest)/booking/${booking._id}`,
      });
    }
  }
  await booking.save();
  res.json({ booking });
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

  if (String(booking.unitId) !== String(unit._id)) {
    const nightsList = enumerateStayNights(booking.checkInDate, booking.checkOutDate);
    const conflicts = await AvailabilityDayModel.countDocuments({
      unitId: unit._id,
      date: { $in: nightsList },
      bookingId: { $ne: booking._id },
      $or: [{ state: { $in: ['booked', 'blocked'] } }, { state: 'held', holdExpiresAt: { $gt: new Date() } }],
    });
    if (conflicts > 0) {
      throw new AppError(409, 'UNIT_UNAVAILABLE', 'Selected unit already has a booking/block on these dates');
    }
    await AvailabilityDayModel.deleteMany({
      unitId: unit._id,
      date: { $in: nightsList },
      state: 'price_override',
    });
    await AvailabilityDayModel.updateMany(
      { bookingId: booking._id },
      { $set: { unitId: unit._id } }
    );
  }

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

hostRouter.post('/bookings/:id/no-show', async (req, res) => {
  const booking = await BookingModel.findById(req.params.id);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only manage own bookings');
  }
  booking.status = 'no_show';
  booking.statusHistory.push({
    status: 'no_show',
    changedByRole: 'host',
    changedByUserId: booking.hostUserId,
    note: 'Marked as no-show by host',
    at: new Date(),
  });
  await booking.save();
  await AvailabilityDayModel.deleteMany({ bookingId: booking._id });
  res.json({ booking });
});

hostRouter.post('/bookings/:id/reach-out', async (req, res) => {
  const title = String(req.body?.title || '').trim();
  const message = String(req.body?.message || '').trim();
  if (!message) throw new AppError(400, 'VALIDATION_ERROR', 'Message text required');

  const booking = await BookingModel.findById(req.params.id);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only message own booking guests');
  }

  const notif = await NotificationModel.create({
    userId: booking.guestUserId,
    recipientRole: 'guest',
    category: 'booking',
    title: title || `Owner Reminder • ${booking.reference}`,
    body: message,
    deepLink: `/(guest)/booking/${booking._id}`,
  });
  res.status(201).json({ notification: notif });
});

hostRouter.post('/bookings/:id/refund', async (req, res) => {
  const schema = z.object({
    refundAmountPaise: z.number().int().min(100),
    cancelBooking: z.boolean().default(false),
    reason: z.string().trim().min(3).max(400),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Provide valid refund amount (min ₹1) and reason');
  }

  const booking = await issueHostBookingRefund({
    bookingId: String(req.params.id),
    hostUserId: req.auth!.userId,
    refundAmountPaise: parsed.data.refundAmountPaise,
    cancelBooking: parsed.data.cancelBooking,
    reason: parsed.data.reason,
  });

  res.json({ booking });
});

hostRouter.post('/bookings/:id/advance-settlement', async (req, res) => {
  if (env.nodeEnv === 'production') {
    throw new AppError(403, 'FORBIDDEN', 'Settlement clock advance is disabled in production');
  }
  const booking = await BookingModel.findById(req.params.id);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only settle own bookings');
  }
  if (
    !['confirmed', 'checked_in', 'checked_out'].includes(booking.status) ||
    !['captured', 'partially_refunded'].includes(booking.paymentStatus) ||
    booking.hostPayablePaise <= 0
  ) {
    throw new AppError(409, 'INVALID_STATE', 'Booking must have captured escrow balance and active stay');
  }

  const pastCheckOut = new Date(Date.now() - (env.settlementDelayHours * 60 * 60 * 1000 + 60000));
  const pastEligible = new Date(Date.now() - 1000);
  if (!booking.checkInVerifiedAt) {
    booking.checkInVerifiedAt = new Date(pastCheckOut.getTime() - 24 * 60 * 60 * 1000);
    booking.checkInSource = 'host_manual';
  }
  if (!booking.checkOutVerifiedAt || booking.status !== 'checked_out') {
    booking.status = 'checked_out';
    booking.checkOutVerifiedAt = pastCheckOut;
    booking.checkOutSource = 'host_manual';
    booking.settlementEligibleAt = pastEligible;
    booking.statusHistory.push({
      status: 'checked_out',
      changedByRole: 'host',
      changedByUserId: booking.hostUserId,
      note: 'Fast-forwarded checkout & 8h escrow window',
      at: new Date(),
    });
    await booking.save();
  }

  await SettlementJobModel.findOneAndUpdate(
    { bookingId: booking._id },
    {
      $set: { eligibleAt: pastEligible, status: 'scheduled' },
      $setOnInsert: {
        hostProfileId: booking.hostProfileId,
        idempotencyKey: `settle_${booking._id}_${booking.reference}`,
      },
    },
    { upsert: true }
  );

  await runSettlementRecoveryPass(new Date());
  const updated = await BookingModel.findById(booking._id).lean();
  res.json({ booking: updated });
});

hostRouter.post('/bookings/offline', async (req, res) => {
  const schema = z.object({
    apartmentId: z.string(),
    unitId: z.string().optional(),
    guestName: z.string().min(2),
    guestPhone: z.string().min(6),
    guestEmail: z.string().optional(),
    checkInDate: z.string(),
    checkOutDate: z.string(),
    adults: z.number().int().min(1).default(1),
    grossAmountPaise: z.number().int().min(0),
    hostNotes: z.string().optional(),
    method: z.enum(['UPI', 'Card', 'Offline']).default('Offline'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid walk-in payload');

  const apartment = await ApartmentModel.findById(parsed.data.apartmentId);
  if (!apartment || String(apartment.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only create walk-in on own apartment');
  }

  const nightsList = enumerateStayNights(parsed.data.checkInDate, parsed.data.checkOutDate);
  const unit =
    (parsed.data.unitId
      ? apartment.units.find((u) => String(u._id) === parsed.data.unitId)
      : undefined) || apartment.units[0];
  if (!unit) throw new AppError(409, 'NO_UNITS', 'No unit configured');

  const conflicts = await AvailabilityDayModel.find({
    unitId: unit._id,
    date: { $in: nightsList },
    $or: [{ state: { $in: ['booked', 'blocked'] } }, { holdExpiresAt: { $gt: new Date() } }],
  }).lean();
  if (conflicts.length > 0) {
    throw new AppError(409, 'DATES_UNAVAILABLE', 'Selected unit already has bookings/blocks on these dates');
  }

  const doorCode =
    unit.checkInGuide?.accessCode || apartment.checkInGuide?.accessCode || `${Math.floor(1000 + Math.random() * 8999)}#`;

  await AvailabilityDayModel.deleteMany({
    unitId: unit._id,
    date: { $in: nightsList },
    state: 'price_override',
  });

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
      email: parsed.data.guestEmail || 'walkin@roamverly.example',
      phone: parsed.data.guestPhone,
    },
    checkInDate: parsed.data.checkInDate,
    checkOutDate: parsed.data.checkOutDate,
    nights: nightsList.length,
    adults: parsed.data.adults,
    children: 0,
    hostNotes: parsed.data.hostNotes,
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
    roomAccessCode: doorCode,
    keyShareStatus: 'unlocked',
    keySharedAt: new Date(),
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

  if (parsed.data.grossAmountPaise > 0) {
    await PaymentAttemptModel.create({
      bookingId: booking._id,
      bookingReference: booking.reference,
      guestUserId: booking.guestUserId,
      hostUserId: booking.hostUserId,
      method: parsed.data.method,
      providerOrderId: `order_walkin_${booking.reference}`,
      providerPaymentId: `pay_walkin_${Date.now()}`,
      status: 'captured',
      grossAmountPaise: booking.grossAmountPaise,
      commissionPaise: 0,
      gatewayFeePaise: 0,
      hostPayablePaise: booking.grossAmountPaise,
      refundAmountPaise: 0,
      refundStatus: 'none',
      settlementStatus: 'settled',
      isDemo: false,
    });
  }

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
  const [jobs, ledger, payments] = await Promise.all([
    SettlementJobModel.find({ bookingId: { $in: bookingIds } }).lean(),
    CommissionLedgerModel.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).lean(),
    PaymentAttemptModel.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).lean(),
  ]);

  res.json({
    bookings,
    settlementJobs: jobs,
    ledger,
    payments,
  });
});

// H10 Reviews list & reply/report
hostRouter.get('/reviews', async (req, res) => {
  const hostApts = await ApartmentModel.find({ hostUserId: req.auth!.userId })
    .select('_id')
    .lean();
  const aptIds = hostApts.map((a) => a._id);
  const items =
    aptIds.length > 0
      ? await ReviewModel.find({ apartmentId: { $in: aptIds } }).sort({ createdAt: -1 }).lean()
      : [];
  res.json({ items });
});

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
  review.hostReplyUpdatedAt = new Date();
  await review.save();
  res.json({ review });
});

hostRouter.post('/reviews/:id/report', async (req, res) => {
  const reason = req.body?.reason ? String(req.body.reason).trim() : undefined;
  const review = await ReviewModel.findById(req.params.id);
  if (!review) throw new AppError(404, 'NOT_FOUND', 'Review not found');

  const apt = await ApartmentModel.findById(review.apartmentId);
  if (!apt || String(apt.hostUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only report reviews on own listings');
  }

  review.reported = true;
  if (reason) review.reportReason = reason;
  await review.save();
  res.json({ review });
});
