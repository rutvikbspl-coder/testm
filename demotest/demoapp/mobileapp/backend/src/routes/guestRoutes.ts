import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError, requireAuth, requireRole } from '../middleware/auth';
import { ApartmentModel, AvailabilityDayModel } from '../models/Apartment';
import { BookingModel } from '../models/Booking';
import { PaymentAttemptModel } from '../models/Finance';
import { HostProfileModel } from '../models/HostProfile';
import { ReviewModel, WishlistModel } from '../models/Social';
import {
  cancelGuestBookingWithRefund,
  changeGuestBookingDates,
  computeBookingQuote,
  createBookingWithAtomicHold,
  enumerateStayNights,
  getGuestPropertyBookingCount,
  PRO_GUEST_DISCOUNT_PCT,
  PRO_GUEST_REQUIRED_STAYS,
  verifyCheckInTimestamp,
  verifyCheckOutTimestamp,
} from '../services/bookingService';
import {
  createPaymentOrderForBooking,
  processRazorpayWebhookIdempotent,
  recordPaymentOutcome,
  verifyRazorpaySignature,
} from '../services/paymentService';

export const guestRouter = Router();

async function attachAvailabilityToApartments<T extends { _id: unknown }>(apartments: T[]) {
  if (apartments.length === 0) return [];
  const aptIds = apartments.map((a) => a._id);
  const days = await AvailabilityDayModel.find({
    apartmentId: { $in: aptIds },
    $or: [{ state: { $in: ['booked', 'blocked'] } }, { holdExpiresAt: { $gt: new Date() } }],
  })
    .select('apartmentId unitId date state note')
    .lean();

  const byApt = new Map<string, typeof days>();
  for (const day of days) {
    const key = String(day.apartmentId);
    const list = byApt.get(key) || [];
    list.push(day);
    byApt.set(key, list);
  }
  return apartments.map((apt) => ({
    ...apt,
    availabilityDays: byApt.get(String(apt._id)) || [],
  }));
}

async function recalculateApartmentRating(apartmentId: mongoose.Types.ObjectId | string) {
  const reviews = await ReviewModel.find({ apartmentId }).select('rating').lean();
  const reviewCount = reviews.length;
  const rating =
    reviewCount > 0
      ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviewCount).toFixed(2))
      : 5.0;
  await ApartmentModel.updateOne({ _id: apartmentId }, { $set: { rating, reviewCount } });
}

// G02 / G03 Discovery & Paginated Search
guestRouter.get('/apartments', async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
  const filter: Record<string, unknown> = { status: 'published' };

  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.city) filter.city = new RegExp(String(req.query.city), 'i');

  const [rawItems, total] = await Promise.all([
    ApartmentModel.find(filter)
      .populate('hostUserId', 'name phone avatarUrl')
      .populate('hostProfileId', 'businessName bio address rating reviewCount responseRate joinedYear')
      .sort({ featured: -1, rating: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ApartmentModel.countDocuments(filter),
  ]);

  const items = await attachAvailabilityToApartments(rawItems);
  res.json({ items, page, limit, total });
});

guestRouter.get('/apartments/search', async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

  const filter: Record<string, unknown> = { status: 'published' };
  if (req.query.city) filter.city = new RegExp(String(req.query.city), 'i');
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.guests) filter.maxGuests = { $gte: Number(req.query.guests) };
  if (req.query.rooms) filter.rooms = { $gte: Number(req.query.rooms) };
  if (req.query.maxPricePaise) {
    filter.nightlyRatePaise = { $lte: Number(req.query.maxPricePaise) };
  }
  if (req.query.instantBook === 'true') filter.instantBook = true;
  if (req.query.q) {
    const regex = new RegExp(String(req.query.q), 'i');
    filter.$or = [{ title: regex }, { city: regex }, { neighborhood: regex }, { address: regex }];
  }

  let candidates = await ApartmentModel.find(filter)
    .populate('hostUserId', 'name phone avatarUrl')
    .populate('hostProfileId', 'businessName bio address rating reviewCount responseRate joinedYear')
    .sort({ rating: -1 })
    .lean();

  if (req.query.checkInDate && req.query.checkOutDate) {
    const nights = enumerateStayNights(
      String(req.query.checkInDate),
      String(req.query.checkOutDate)
    );
    const busy = await AvailabilityDayModel.find({
      date: { $in: nights },
      $or: [{ state: { $in: ['booked', 'blocked'] } }, { holdExpiresAt: { $gt: new Date() } }],
    })
      .select('unitId')
      .lean();
    const busyUnitSet = new Set(busy.map((d) => String(d.unitId)));
    candidates = candidates.filter((apt) =>
      apt.units.some((u) => u.status === 'active' && !busyUnitSet.has(String(u._id)))
    );
  }

  const total = candidates.length;
  const pageSlice = candidates.slice((page - 1) * limit, page * limit);
  const items = await attachAvailabilityToApartments(pageSlice);
  res.json({ items, page, limit, total });
});

// G04 Apartment Details & Reviews
guestRouter.get('/apartments/:id', async (req, res) => {
  const apartment = await ApartmentModel.findById(req.params.id)
    .populate('hostUserId', 'name phone avatarUrl')
    .populate('hostProfileId', 'businessName bio address rating reviewCount responseRate joinedYear')
    .lean();
  if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');
  const [reviews, [enriched]] = await Promise.all([
    ReviewModel.find({ apartmentId: apartment._id }).sort({ createdAt: -1 }).limit(25).lean(),
    attachAvailabilityToApartments([apartment]),
  ]);
  res.json({ apartment: enriched, reviews });
});

// Public Host Profile & Portfolio
guestRouter.get('/hosts/:id', async (req, res) => {
  const id = String(req.params.id || '');
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'HOST_NOT_FOUND', 'Host not found');
  }
  const hostProfile = await HostProfileModel.findOne({
    $or: [{ _id: id }, { userId: id }],
  })
    .populate('userId', 'name phone avatarUrl city')
    .lean();
  if (!hostProfile) throw new AppError(404, 'HOST_NOT_FOUND', 'Host not found');

  const rawApartments = await ApartmentModel.find({
    hostProfileId: hostProfile._id,
    status: 'published',
  })
    .populate('hostUserId', 'name phone avatarUrl')
    .populate('hostProfileId', 'businessName bio address rating reviewCount responseRate joinedYear')
    .lean();
  const apartments = await attachAvailabilityToApartments(rawApartments);
  const aptIds = apartments.map((a) => a._id);
  const reviews = await ReviewModel.find({ apartmentId: { $in: aptIds } })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  res.json({ hostProfile, apartments, reviews });
});

// G05 Wishlists & Named Collections
guestRouter.get('/wishlists', requireAuth, async (req, res) => {
  const wishlist = await WishlistModel.findOne({ userId: req.auth!.userId }).lean();
  res.json({
    savedApartmentIds: wishlist?.savedApartmentIds || [],
    collections: wishlist?.collections || [],
  });
});

guestRouter.post('/wishlists/toggle', requireAuth, async (req, res) => {
  const apartmentId = String(req.body?.apartmentId || '');
  if (!apartmentId) throw new AppError(400, 'VALIDATION_ERROR', 'apartmentId required');

  let wishlist = await WishlistModel.findOne({ userId: req.auth!.userId });
  if (!wishlist) {
    wishlist = await WishlistModel.create({
      userId: req.auth!.userId,
      savedApartmentIds: [apartmentId],
      collections: [],
    });
  } else {
    const exists = wishlist.savedApartmentIds.some((id) => String(id) === apartmentId);
    wishlist.savedApartmentIds = exists
      ? wishlist.savedApartmentIds.filter((id) => String(id) !== apartmentId)
      : [...wishlist.savedApartmentIds, apartmentId as never];
    await wishlist.save();
  }
  res.json({
    savedApartmentIds: wishlist.savedApartmentIds,
    collections: wishlist.collections,
  });
});

guestRouter.post('/wishlists/collections', requireAuth, async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (name.length < 2) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Collection name must be at least 2 characters');
  }

  let wishlist = await WishlistModel.findOne({ userId: req.auth!.userId });
  if (!wishlist) {
    wishlist = await WishlistModel.create({
      userId: req.auth!.userId,
      savedApartmentIds: [],
      collections: [{ name, apartmentIds: [] }],
    });
  } else {
    const exists = wishlist.collections.some(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (!exists) {
      wishlist.collections.push({ name, apartmentIds: [] });
      await wishlist.save();
    }
  }
  res.status(201).json({ collections: wishlist.collections });
});

guestRouter.post('/wishlists/collections/toggle', requireAuth, async (req, res) => {
  const collectionId = String(req.body?.collectionId || '');
  const apartmentId = String(req.body?.apartmentId || '');
  if (!collectionId || !apartmentId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'collectionId and apartmentId are required');
  }

  const wishlist = await WishlistModel.findOne({ userId: req.auth!.userId });
  if (!wishlist) throw new AppError(404, 'NOT_FOUND', 'Wishlist not found');

  const col = wishlist.collections.find(
    (c: { _id?: unknown; name: string }) =>
      String(c._id) === collectionId || c.name === collectionId
  );
  if (!col) throw new AppError(404, 'NOT_FOUND', 'Collection not found');

  const inCol = col.apartmentIds.some((id) => String(id) === apartmentId);
  col.apartmentIds = inCol
    ? col.apartmentIds.filter((id) => String(id) !== apartmentId)
    : [...col.apartmentIds, apartmentId as never];

  if (!inCol && !wishlist.savedApartmentIds.some((id) => String(id) === apartmentId)) {
    wishlist.savedApartmentIds.push(apartmentId as never);
  }
  await wishlist.save();
  res.json({
    savedApartmentIds: wishlist.savedApartmentIds,
    collections: wishlist.collections,
  });
});

// G06 Booking Quote & Creation
guestRouter.post('/bookings/quote', requireAuth, async (req, res) => {
  const schema = z.object({
    apartmentId: z.string(),
    checkInDate: z.string(),
    checkOutDate: z.string(),
    promoCode: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid quote input');

  const apartment = await ApartmentModel.findById(parsed.data.apartmentId);
  if (!apartment || apartment.status !== 'published') {
    throw new AppError(404, 'APARTMENT_UNAVAILABLE', 'Apartment not found');
  }
  const nightsList = enumerateStayNights(parsed.data.checkInDate, parsed.data.checkOutDate);
  const propertyBookingsCount = await getGuestPropertyBookingCount(
    req.auth!.userId,
    apartment._id
  );
  const isProGuest = propertyBookingsCount >= PRO_GUEST_REQUIRED_STAYS;
  const quote = computeBookingQuote({
    apartment,
    nightsList,
    promoCode: parsed.data.promoCode,
    proGuestDiscountPct: isProGuest ? PRO_GUEST_DISCOUNT_PCT : 0,
  });

  res.json({
    quote,
    instantBook: apartment.instantBook,
    policy: apartment.cancellationPolicy,
    isProGuest,
    propertyBookingsCount,
    proGuestDiscountPct: isProGuest ? PRO_GUEST_DISCOUNT_PCT : 0,
  });
});

guestRouter.post('/bookings', requireAuth, requireRole('guest', 'host'), async (req, res) => {
  const schema = z.object({
    apartmentId: z.string(),
    checkInDate: z.string(),
    checkOutDate: z.string(),
    adults: z.number().int().min(1),
    children: z.number().int().min(0).default(0),
    specialRequests: z.string().optional(),
    promoCode: z.string().optional(),
    preferredUnitId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid booking payload');

  const booking = await createBookingWithAtomicHold({
    ...parsed.data,
    guestUserId: req.auth!.userId,
  });

  res.status(201).json({ booking });
});

// G08 Guest Bookings & Cancellation
guestRouter.get('/bookings/guest', requireAuth, async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
  const filter: Record<string, unknown> = { guestUserId: req.auth!.userId };
  if (req.query.status) filter.status = String(req.query.status);

  const [items, total] = await Promise.all([
    BookingModel.find(filter)
      .populate('apartmentId', 'title city neighborhood galleryImages checkInTime checkOutTime')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    BookingModel.countDocuments(filter),
  ]);
  res.json({ items, page, limit, total });
});

guestRouter.get('/bookings/:id', requireAuth, async (req, res) => {
  const booking = await BookingModel.findById(req.params.id)
    .populate('apartmentId')
    .lean();
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  const isOwner =
    String(booking.guestUserId) === req.auth!.userId ||
    String(booking.hostUserId) === req.auth!.userId;
  if (!isOwner) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this booking');
  }
  res.json({ booking });
});

guestRouter.post('/bookings/:id/cancel', requireAuth, async (req, res) => {
  const booking = await cancelGuestBookingWithRefund({
    bookingId: String(req.params.id),
    guestUserId: req.auth!.userId,
  });
  res.json({ booking });
});

guestRouter.patch('/bookings/:id/change-dates', requireAuth, async (req, res) => {
  const schema = z.object({
    checkInDate: z.string(),
    checkOutDate: z.string(),
    adults: z.number().int().min(1).optional(),
    children: z.number().int().min(0).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Valid check-in/out dates required');

  const booking = await changeGuestBookingDates({
    bookingId: String(req.params.id),
    guestUserId: req.auth!.userId,
    ...parsed.data,
  });
  res.json({ booking });
});

guestRouter.post('/bookings/:id/arrival-photo', requireAuth, async (req, res) => {
  const arrivalPhotoUrl = String(req.body?.arrivalPhotoUrl || '').trim();
  if (!arrivalPhotoUrl) throw new AppError(400, 'VALIDATION_ERROR', 'arrivalPhotoUrl required');

  const booking = await BookingModel.findById(req.params.id);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.guestUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only booking guest can upload arrival photo');
  }
  booking.arrivalPhotoUrl = arrivalPhotoUrl;
  await booking.save();
  res.json({ booking });
});

guestRouter.post('/bookings/:id/check-in', requireAuth, async (req, res) => {
  const booking = await verifyCheckInTimestamp({
    bookingId: String(req.params.id),
    guestUserId: req.auth!.userId,
  });
  res.json({ booking });
});

guestRouter.post('/bookings/:id/check-out', requireAuth, async (req, res) => {
  const booking = await verifyCheckOutTimestamp({
    bookingId: String(req.params.id),
    guestUserId: req.auth!.userId,
  });
  res.json({ booking });
});

// G07 / G09 Payments, Verification & Idempotent Razorpay Webhook
guestRouter.get('/payments/config', (_req, res) => {
  res.json({
    mode: env.paymentMode,
    razorpayConfigured: Boolean(env.razorpayKeyId && env.razorpayKeySecret),
    keyId: env.razorpayKeyId || 'rzp_test_roamverly_sandbox',
    currency: 'INR',
  });
});

guestRouter.post('/payments/orders', requireAuth, async (req, res) => {
  const schema = z.object({
    bookingId: z.string(),
    method: z.enum(['UPI', 'Card', 'NetBanking']).default('UPI'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid payment order request');

  const order = await createPaymentOrderForBooking({
    bookingId: parsed.data.bookingId,
    guestUserId: req.auth!.userId,
    method: parsed.data.method,
  });
  res.status(201).json(order);
});

guestRouter.post('/payments/verify', requireAuth, async (req, res) => {
  const schema = z.object({
    orderId: z.string(),
    paymentId: z.string(),
    signature: z.string(),
    outcome: z.enum(['captured', 'failed', 'pending']).default('captured'),
    method: z.enum(['UPI', 'Card', 'NetBanking']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid payment verification payload');

  const attempt = await PaymentAttemptModel.findOne({ providerOrderId: parsed.data.orderId });
  if (!attempt) throw new AppError(404, 'ORDER_NOT_FOUND', 'Payment order not found');
  if (String(attempt.guestUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot verify payment for another user');
  }

  if (
    parsed.data.outcome === 'captured' &&
    !verifyRazorpaySignature(parsed.data.orderId, parsed.data.paymentId, parsed.data.signature)
  ) {
    throw new AppError(400, 'INVALID_SIGNATURE', 'Razorpay signature verification failed');
  }

  const booking = await recordPaymentOutcome({
    orderId: parsed.data.orderId,
    paymentId: parsed.data.paymentId,
    status: parsed.data.outcome,
    method: parsed.data.method,
  });

  res.json({ booking });
});

guestRouter.post('/payments/webhooks/razorpay', async (req, res) => {
  const schema = z.object({
    eventId: z.string(),
    eventType: z.enum(['payment.captured', 'payment.failed']),
    orderId: z.string(),
    paymentId: z.string(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid webhook payload');

  const signature = String(req.headers['x-razorpay-signature'] || '');
  const result = await processRazorpayWebhookIdempotent({
    ...parsed.data,
    rawPayload: JSON.stringify(req.body),
    signature,
  });

  res.json(result);
});

guestRouter.get('/payments/history', requireAuth, async (req, res) => {
  const items = await PaymentAttemptModel.find({ guestUserId: req.auth!.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.json({ items });
});

// G12 Reviews
guestRouter.get('/reviews/mine', requireAuth, async (req, res) => {
  const items = await ReviewModel.find({ guestUserId: req.auth!.userId })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ items });
});

guestRouter.post('/reviews', requireAuth, async (req, res) => {
  const schema = z.object({
    bookingId: z.string(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().min(3),
    categories: z
      .object({
        cleanliness: z.number().int().min(1).max(5),
        checkIn: z.number().int().min(1).max(5),
        communication: z.number().int().min(1).max(5),
        wifiAndAccuracy: z.number().int().min(1).max(5),
      })
      .optional(),
    photos: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Rating and comment required');

  const booking = await BookingModel.findById(parsed.data.bookingId);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.guestUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the booking guest can submit a review');
  }
  if (!['checked_out', 'completed'].includes(booking.status)) {
    throw new AppError(409, 'STAY_NOT_COMPLETED', 'Reviews open after check-out');
  }
  if (booking.reviewed) {
    throw new AppError(409, 'ALREADY_REVIEWED', 'Booking already reviewed');
  }

  const review = await ReviewModel.create({
    apartmentId: booking.apartmentId,
    bookingId: booking._id,
    guestUserId: booking.guestUserId,
    guestName: booking.guestSnapshot.name,
    rating: parsed.data.rating,
    categories: parsed.data.categories,
    comment: parsed.data.comment.trim(),
    photos: parsed.data.photos,
  });

  booking.reviewed = true;
  await booking.save();
  await recalculateApartmentRating(booking.apartmentId);

  res.status(201).json({ review });
});

guestRouter.patch('/reviews/:id', requireAuth, async (req, res) => {
  const schema = z.object({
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
    photos: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid review update');

  const review = await ReviewModel.findById(req.params.id);
  if (!review) throw new AppError(404, 'NOT_FOUND', 'Review not found');
  if (String(review.guestUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'You may only edit your own review');
  }

  if (parsed.data.rating !== undefined) review.rating = parsed.data.rating;
  if (parsed.data.comment !== undefined) review.comment = parsed.data.comment.trim();
  if (parsed.data.categories !== undefined) review.categories = parsed.data.categories;
  if (parsed.data.photos !== undefined) review.photos = parsed.data.photos;
  await review.save();
  await recalculateApartmentRating(review.apartmentId);

  res.json({ review });
});

guestRouter.delete('/reviews/:id', requireAuth, async (req, res) => {
  const review = await ReviewModel.findById(req.params.id);
  if (!review) throw new AppError(404, 'NOT_FOUND', 'Review not found');
  if (String(review.guestUserId) !== req.auth!.userId) {
    throw new AppError(403, 'FORBIDDEN', 'You may only delete your own review');
  }

  await BookingModel.updateOne({ _id: review.bookingId }, { $set: { reviewed: false } });
  const apartmentId = review.apartmentId;
  await review.deleteOne();
  await recalculateApartmentRating(apartmentId);

  res.json({ ok: true });
});

