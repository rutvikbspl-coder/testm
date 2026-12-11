import mongoose from 'mongoose';
import { env } from '../config/env';
import { AppError } from '../middleware/auth';
import { ApartmentModel, AvailabilityDayModel, IApartment } from '../models/Apartment';
import { AuditLogModel, BookingModel, IBooking } from '../models/Booking';
import {
  CommissionLedgerModel,
  PaymentAttemptModel,
  RefundRecordModel,
  SettlementJobModel,
} from '../models/Finance';
import { NotificationModel, ReviewModel } from '../models/Social';
import { UserModel } from '../models/User';
import { issueRazorpayTestRefundIfApplicable } from './paymentService';

export async function attachAvailabilityToApartments<T extends { _id: unknown }>(apartments: T[]) {
  if (apartments.length === 0) return [];
  const aptIds = apartments.map((a) => a._id);
  const days = await AvailabilityDayModel.find({
    apartmentId: { $in: aptIds },
    $or: [
      { state: { $in: ['booked', 'blocked'] } },
      { holdExpiresAt: { $gt: new Date() } },
      { customNightlyPaise: { $gt: 0 } },
    ],
  })
    .select('apartmentId unitId date state note customNightlyPaise')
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

export async function recalculateApartmentRating(apartmentId: mongoose.Types.ObjectId | string) {
  const reviews = await ReviewModel.find({
    apartmentId,
    hiddenByAdmin: { $ne: true },
  })
    .select('rating')
    .lean();
  const reviewCount = reviews.length;
  const rating =
    reviewCount > 0
      ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviewCount).toFixed(2))
      : 5.0;
  await ApartmentModel.updateOne({ _id: apartmentId }, { $set: { rating, reviewCount } });
}
import { sendExpoPushToUser } from './mediaPushService';

export function enumerateStayNights(checkInDate: string, checkOutDate: string): string[] {
  const start = new Date(`${checkInDate}T00:00:00Z`);
  const end = new Date(`${checkOutDate}T00:00:00Z`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
    throw new AppError(400, 'INVALID_DATES', 'Check-out date must be after check-in date');
  }
  const nights: string[] = [];
  const cur = new Date(start);
  while (cur < end) {
    nights.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
    if (nights.length > 90) {
      throw new AppError(400, 'MAX_STAY_EXCEEDED', 'Maximum single booking is 90 nights');
    }
  }
  return nights;
}

export const PRO_GUEST_REQUIRED_STAYS = 3;
export const PRO_GUEST_DISCOUNT_PCT = 10;

export async function getGuestPropertyBookingCount(
  guestUserId: string,
  apartmentId: string | mongoose.Types.ObjectId
): Promise<number> {
  return BookingModel.countDocuments({
    guestUserId,
    apartmentId,
    status: {
      $nin: ['declined', 'expired', 'cancelled_by_guest', 'cancelled_by_host', 'no_show'],
    },
  });
}

export function computeBookingQuote(params: {
  apartment: IApartment;
  nightsList: string[];
  promoCode?: string;
  commissionConfigPaise?: number;
  proGuestDiscountPct?: number;
  customRatesByDate?: Record<string, number>;
}) {
  const {
    apartment,
    nightsList,
    promoCode,
    proGuestDiscountPct = 0,
    customRatesByDate = {},
  } = params;
  const nights = nightsList.length;

  let nightlySubtotalPaise = 0;
  for (const dateStr of nightsList) {
    if (customRatesByDate[dateStr] && customRatesByDate[dateStr] > 0) {
      nightlySubtotalPaise += customRatesByDate[dateStr];
    } else {
      const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
      const isWeekend = day === 5 || day === 6; // Fri/Sat nights
      nightlySubtotalPaise += isWeekend
        ? apartment.weekendRatePaise
        : apartment.nightlyRatePaise;
    }
  }

  const cleaningFeePaise = apartment.cleaningFeePaise;
  const cleanPromo = promoCode?.trim().toUpperCase();
  const baseDiscountPaise =
    cleanPromo === 'ROAM500'
      ? Math.min(50000, nightlySubtotalPaise)
      : nights >= 7 && apartment.longStayDiscountPct > 0
      ? Math.round((nightlySubtotalPaise * apartment.longStayDiscountPct) / 100)
      : 0;

  const proGuestDiscountPaise =
    proGuestDiscountPct > 0
      ? Math.round((nightlySubtotalPaise * proGuestDiscountPct) / 100)
      : 0;
  const discountPaise = baseDiscountPaise + proGuestDiscountPaise;

  const guestServiceFeePaise = 0;
  const grossAmountPaise = Math.max(
    10000,
    nightlySubtotalPaise + cleaningFeePaise + guestServiceFeePaise - discountPaise
  );

  const configuredCommission =
    params.commissionConfigPaise ?? env.platformCommissionPaise;
  const commissionPaise =
    configuredCommission <= 0 ? 0 : Math.min(grossAmountPaise, configuredCommission);
  const gatewayFeePaise = Math.round(grossAmountPaise * 0.02);
  const hostPayablePaise = Math.max(0, grossAmountPaise - commissionPaise);

  return {
    nights,
    nightlySubtotalPaise,
    cleaningFeePaise,
    discountPaise,
    proGuestDiscountPaise,
    guestServiceFeePaise,
    grossAmountPaise,
    commissionPaise,
    gatewayFeePaise,
    hostPayablePaise,
  };
}

export async function createBookingWithAtomicHold(params: {
  apartmentId: string;
  guestUserId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  specialRequests?: string;
  promoCode?: string;
  preferredUnitId?: string;
}): Promise<IBooking> {
  if (!mongoose.isValidObjectId(params.apartmentId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid apartmentId');
  }
  const nightsList = enumerateStayNights(params.checkInDate, params.checkOutDate);
  const apartment = await ApartmentModel.findById(params.apartmentId);
  if (!apartment || apartment.status !== 'published') {
    throw new AppError(404, 'APARTMENT_UNAVAILABLE', 'Published apartment not found');
  }

  if (params.adults + params.children > apartment.maxGuests) {
    throw new AppError(
      400,
      'CAPACITY_EXCEEDED',
      `Apartment accommodates at most ${apartment.maxGuests} guests`
    );
  }
  if (nightsList.length < apartment.minNights || nightsList.length > apartment.maxNights) {
    throw new AppError(
      400,
      'STAY_LENGTH_INVALID',
      `Stay must be between ${apartment.minNights} and ${apartment.maxNights} nights`
    );
  }

  const guest = await UserModel.findById(params.guestUserId);
  if (!guest) throw new AppError(404, 'USER_NOT_FOUND', 'Guest account not found');

  const activeUnits = apartment.units.filter((u) => u.status === 'active');
  if (activeUnits.length === 0) {
    throw new AppError(409, 'NO_ACTIVE_UNITS', 'No active apartment units available');
  }

  const candidateUnits = params.preferredUnitId
    ? activeUnits.filter((u) => String(u._id) === params.preferredUnitId)
    : activeUnits;

  if (candidateUnits.length === 0) {
    throw new AppError(404, 'UNIT_NOT_FOUND', 'Requested apartment unit is not active');
  }

  const priorPropertyBookings = await getGuestPropertyBookingCount(
    params.guestUserId,
    apartment._id
  );
  const isProGuest = priorPropertyBookings >= PRO_GUEST_REQUIRED_STAYS;

  const customOverrideDays = await AvailabilityDayModel.find({
    apartmentId: apartment._id,
    date: { $in: nightsList },
    customNightlyPaise: { $gt: 0 },
  })
    .select('date unitId customNightlyPaise')
    .lean();
  const customRatesByDate: Record<string, number> = {};
  for (const d of customOverrideDays) {
    if (!params.preferredUnitId || String(d.unitId) === params.preferredUnitId) {
      customRatesByDate[d.date] = d.customNightlyPaise!;
    }
  }

  const quote = computeBookingQuote({
    apartment,
    nightsList,
    promoCode: params.promoCode,
    proGuestDiscountPct: isProGuest ? PRO_GUEST_DISCOUNT_PCT : 0,
    customRatesByDate,
  });

  const holdMinutes = apartment.instantBook
    ? env.holdExpiryMinutes
    : env.requestApprovalHours * 60;
  const holdExpiresAt = new Date(Date.now() + holdMinutes * 60 * 1000);

  const session = await mongoose.startSession();
  try {
    let createdBooking: IBooking | null = null;

    await session.withTransaction(async () => {
      // Purge expired holds for these dates inside transaction if any
      await AvailabilityDayModel.deleteMany(
        {
          apartmentId: apartment._id,
          date: { $in: nightsList },
          state: 'held',
          holdExpiresAt: { $lte: new Date() },
        },
        { session }
      );

      let chosenUnit = candidateUnits[0];
      let reserved = false;

      for (const unit of candidateUnits) {
        const conflicts = await AvailabilityDayModel.countDocuments({
          unitId: unit._id,
          date: { $in: nightsList },
          state: { $in: ['held', 'booked', 'blocked'] },
        }).session(session);

        if (conflicts === 0) {
          chosenUnit = unit;
          reserved = true;
          break;
        }
      }

      if (!reserved) {
        throw new AppError(
          409,
          'INVENTORY_UNAVAILABLE',
          'Selected dates are no longer available'
        );
      }

      // Remove price-only overrides on the claimed unit before atomic insert
      await AvailabilityDayModel.deleteMany(
        {
          unitId: chosenUnit._id,
          date: { $in: nightsList },
          state: 'price_override',
        },
        { session }
      );

      const bookingId = new mongoose.Types.ObjectId();
      const reference = `RV-${new Date().getUTCFullYear()}-${Math.floor(1000 + Math.random() * 8999)}-${String(bookingId).slice(-3).toUpperCase()}`;

      try {
        await AvailabilityDayModel.insertMany(
          nightsList.map((date) => ({
            apartmentId: apartment._id,
            unitId: chosenUnit._id,
            date,
            state: 'held',
            bookingId,
            holdExpiresAt,
            customNightlyPaise: customRatesByDate[date],
          })),
          { session }
        );
      } catch (err: unknown) {
        const code = (err as { code?: number })?.code;
        if (code === 11000) {
          throw new AppError(
            409,
            'INVENTORY_UNAVAILABLE',
            'Concurrent booking claimed these dates'
          );
        }
        throw err;
      }

      const initialStatus = apartment.instantBook
        ? 'awaiting_payment'
        : 'awaiting_host_approval';

      const [booking] = await BookingModel.create(
        [
          {
            _id: bookingId,
            reference,
            apartmentId: apartment._id,
            unitId: chosenUnit._id,
            unitCode: chosenUnit.unitCode,
            guestUserId: guest._id,
            hostProfileId: apartment.hostProfileId,
            hostUserId: apartment.hostUserId,
            guestSnapshot: {
              name: guest.name,
              email: guest.email,
              phone: guest.phone,
            },
            checkInDate: params.checkInDate,
            checkOutDate: params.checkOutDate,
            nights: quote.nights,
            adults: params.adults,
            children: params.children,
            specialRequests: params.specialRequests,
            promoCode: params.promoCode?.trim().toUpperCase(),
            bookingMode: apartment.instantBook ? 'instant' : 'request',
            status: initialStatus,
            paymentStatus: 'created',
            refundStatus: 'none',
            settlementStatus: 'held',
            holdExpiresAt,
            nightlySubtotalPaise: quote.nightlySubtotalPaise,
            cleaningFeePaise: quote.cleaningFeePaise,
            discountPaise: quote.discountPaise,
            guestServiceFeePaise: quote.guestServiceFeePaise,
            grossAmountPaise: quote.grossAmountPaise,
            commissionPaise: quote.commissionPaise,
            gatewayFeePaise: quote.gatewayFeePaise,
            hostPayablePaise: quote.hostPayablePaise,
            cancellationPolicySnapshot: apartment.cancellationPolicy,
            statusHistory: [
              {
                status: initialStatus,
                changedByRole: 'guest',
                changedByUserId: guest._id,
                note: 'Atomic inventory hold created',
                at: new Date(),
              },
            ],
          },
        ],
        { session }
      );

      await NotificationModel.create(
        [
          {
            userId: apartment.hostUserId,
            recipientRole: 'host',
            category: 'booking',
            title: apartment.instantBook
              ? `New Instant Hold • ${reference}`
              : `New Request to Book • ${reference}`,
            body: `${guest.name} requested ${apartment.title} (${quote.nights} nights).`,
            deepLink: `/(host)/booking/${booking._id}`,
          },
        ],
        { session }
      );

      createdBooking = booking;
    });

    if (!createdBooking) {
      throw new AppError(500, 'BOOKING_CREATE_FAILED', 'Unable to create booking');
    }
    const createdSnapshot: IBooking = createdBooking;
    void sendExpoPushToUser({
      userId: String(createdSnapshot.hostUserId),
      title:
        createdSnapshot.status === 'awaiting_payment'
          ? `New Instant Hold • ${createdSnapshot.reference}`
          : `New Request to Book • ${createdSnapshot.reference}`,
      body: `${guest.name} requested ${apartment.title} (${createdSnapshot.nights} nights).`,
      deepLink: `/(host)/booking/${createdSnapshot._id}`,
      channelId: 'bookings',
    }).catch(() => undefined);
    return createdSnapshot;
  } finally {
    await session.endSession();
  }
}

export async function expireStaleHolds(now = new Date()): Promise<number> {
  const stale = await BookingModel.find({
    status: { $in: ['awaiting_payment', 'awaiting_host_approval'] },
    holdExpiresAt: { $lte: now },
  }).lean();

  let count = 0;
  for (const item of stale) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const fresh = await BookingModel.findById(item._id).session(session);
        if (
          !fresh ||
          !['awaiting_payment', 'awaiting_host_approval'].includes(fresh.status)
        ) {
          return;
        }
        fresh.status = 'expired';
        fresh.holdExpiresAt = undefined;
        fresh.statusHistory.push({
          status: 'expired',
          changedByRole: 'system',
          note: 'Inventory hold expired automatically',
          at: now,
        });
        await fresh.save({ session });
        await AvailabilityDayModel.deleteMany(
          { bookingId: fresh._id, state: 'held' },
          { session }
        );
        count += 1;
      });
    } finally {
      await session.endSession();
    }
  }
  return count;
}

export async function hostDecisionOnBooking(params: {
  bookingId: string;
  hostUserId: string;
  decision: 'accept' | 'decline';
}) {
  const session = await mongoose.startSession();
  try {
    let result: IBooking | null = null;
    await session.withTransaction(async () => {
      const booking = await BookingModel.findById(params.bookingId).session(session);
      if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      if (String(booking.hostUserId) !== params.hostUserId) {
        throw new AppError(403, 'FORBIDDEN', 'Host may only manage own bookings');
      }
      if (booking.status !== 'awaiting_host_approval') {
        throw new AppError(409, 'INVALID_STATE', 'Booking is not awaiting host approval');
      }

      if (params.decision === 'accept') {
        booking.status = 'awaiting_payment';
        booking.holdExpiresAt = new Date(Date.now() + env.holdExpiryMinutes * 60 * 1000);
        booking.statusHistory.push({
          status: 'awaiting_payment',
          changedByRole: 'host',
          changedByUserId: booking.hostUserId,
          note: 'Accepted by host; awaiting guest payment',
          at: new Date(),
        });
      } else {
        booking.status = 'declined';
        booking.holdExpiresAt = undefined;
        booking.statusHistory.push({
          status: 'declined',
          changedByRole: 'host',
          changedByUserId: booking.hostUserId,
          note: 'Declined by host; inventory released',
          at: new Date(),
        });
        await AvailabilityDayModel.deleteMany({ bookingId: booking._id }, { session });
      }
      await booking.save({ session });

      await NotificationModel.create(
        [
          {
            userId: booking.guestUserId,
            recipientRole: 'guest',
            category: 'booking',
            title:
              params.decision === 'accept'
                ? `Request Accepted • ${booking.reference}`
                : `Request Declined • ${booking.reference}`,
            body:
              params.decision === 'accept'
                ? 'Complete payment within the deadline to confirm your stay.'
                : 'The host declined this request and dates were released.',
            deepLink: `/(guest)/booking/${booking._id}`,
          },
        ],
        { session }
      );

      result = booking;
    });
    if (result) {
      const updatedSnapshot: IBooking = result;
      void sendExpoPushToUser({
        userId: String(updatedSnapshot.guestUserId),
        title:
          params.decision === 'accept'
            ? `Request Accepted • ${updatedSnapshot.reference}`
            : `Request Declined • ${updatedSnapshot.reference}`,
        body:
          params.decision === 'accept'
            ? 'Complete payment within the deadline to confirm your stay.'
            : 'The owner declined this request and dates were released.',
        deepLink: `/(guest)/booking/${updatedSnapshot._id}`,
        channelId: 'bookings',
      }).catch(() => undefined);
    }
    return result;
  } finally {
    await session.endSession();
  }
}

export async function verifyCheckInTimestamp(params: {
  bookingId: string;
  hostUserId?: string;
  guestUserId?: string;
}) {
  const booking = await BookingModel.findById(params.bookingId);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  const isHostActor = Boolean(params.hostUserId);
  if (isHostActor && String(booking.hostUserId) !== params.hostUserId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only verify own bookings');
  }
  if (!isHostActor && String(booking.guestUserId) !== params.guestUserId) {
    throw new AppError(403, 'FORBIDDEN', 'Guest may only check in own bookings');
  }
  if (booking.status !== 'confirmed' || booking.checkInVerifiedAt) {
    throw new AppError(409, 'INVALID_CHECKIN', 'Booking is not eligible for check-in verification');
  }

  const now = new Date();
  booking.status = 'checked_in';
  booking.checkInVerifiedAt = now;
  booking.checkInSource = isHostActor ? 'host_verify' : 'guest_self';
  booking.statusHistory.push({
    status: 'checked_in',
    changedByRole: isHostActor ? 'host' : 'guest',
    changedByUserId: isHostActor ? booking.hostUserId : booking.guestUserId,
    note: isHostActor ? 'Check-in timestamp verified by host' : 'Self check-in completed by guest',
    at: now,
  });
  await booking.save();
  return booking;
}

export async function verifyCheckOutTimestamp(params: {
  bookingId: string;
  hostUserId?: string;
  guestUserId?: string;
  checkOutTimeOverride?: Date;
}) {
  const session = await mongoose.startSession();
  try {
    let result: IBooking | null = null;
    await session.withTransaction(async () => {
      const booking = await BookingModel.findById(params.bookingId).session(session);
      if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      const isHostActor = Boolean(params.hostUserId);
      if (isHostActor && String(booking.hostUserId) !== params.hostUserId) {
        throw new AppError(403, 'FORBIDDEN', 'Host may only verify own bookings');
      }
      if (!isHostActor && String(booking.guestUserId) !== params.guestUserId) {
        throw new AppError(403, 'FORBIDDEN', 'Guest may only check out own bookings');
      }
      if (booking.status !== 'checked_in' || booking.checkOutVerifiedAt) {
        throw new AppError(
          409,
          'INVALID_CHECKOUT',
          'Booking must be checked-in before recording checkout'
        );
      }

      const checkOutAt = params.checkOutTimeOverride || new Date();
      const eligibleAt = new Date(
        checkOutAt.getTime() + env.settlementDelayHours * 60 * 60 * 1000
      );

      booking.status = 'checked_out';
      booking.checkOutVerifiedAt = checkOutAt;
      booking.checkOutSource = isHostActor ? 'host_verify' : 'guest_self';
      booking.settlementEligibleAt = eligibleAt;
      booking.statusHistory.push({
        status: 'checked_out',
        changedByRole: isHostActor ? 'host' : 'guest',
        changedByUserId: isHostActor ? booking.hostUserId : booking.guestUserId,
        note: `Check-out verified; settlement eligible at ${eligibleAt.toISOString()}`,
        at: checkOutAt,
      });
      await booking.save({ session });

      await SettlementJobModel.create(
        [
          {
            bookingId: booking._id,
            hostProfileId: booking.hostProfileId,
            idempotencyKey: `settle_${booking._id}_${booking.reference}`,
            eligibleAt,
            status: 'scheduled',
          },
        ],
        { session }
      );

      await NotificationModel.create(
        [
          {
            userId: booking.hostUserId,
            recipientRole: 'host',
            category: 'payout',
            title: `Checkout Verified • ${booking.reference}`,
            body: `Payout scheduled for Checkout + ${env.settlementDelayHours} hours.`,
            deepLink: '/(host)/earnings',
          },
        ],
        { session }
      );

      result = booking;
    });
    if (result) {
      const checkedOutSnapshot: IBooking = result;
      void sendExpoPushToUser({
        userId: String(checkedOutSnapshot.hostUserId),
        title: `Checkout Verified • ${checkedOutSnapshot.reference}`,
        body: `Payout scheduled for Checkout + ${env.settlementDelayHours} hours.`,
        deepLink: '/(host)/earnings',
        channelId: 'bookings',
      }).catch(() => undefined);
    }
    return result;
  } finally {
    await session.endSession();
  }
}

export async function changeGuestBookingDates(params: {
  bookingId: string;
  guestUserId: string;
  checkInDate: string;
  checkOutDate: string;
  adults?: number;
  children?: number;
}) {
  const nightsList = enumerateStayNights(params.checkInDate, params.checkOutDate);
  const session = await mongoose.startSession();
  try {
    let result: IBooking | null = null;
    await session.withTransaction(async () => {
      const booking = await BookingModel.findById(params.bookingId).session(session);
      if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      if (String(booking.guestUserId) !== params.guestUserId) {
        throw new AppError(403, 'FORBIDDEN', 'Guest may only update own bookings');
      }
      if (!['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(booking.status)) {
        throw new AppError(409, 'CANNOT_MODIFY', 'Booking dates cannot be changed in current state');
      }

      const apartment = await ApartmentModel.findById(booking.apartmentId).session(session);
      if (!apartment) throw new AppError(404, 'APARTMENT_UNAVAILABLE', 'Apartment not found');

      const nextAdults = params.adults ?? booking.adults;
      const nextChildren = params.children ?? booking.children;
      if (nextAdults + nextChildren > apartment.maxGuests) {
        throw new AppError(400, 'CAPACITY_EXCEEDED', `Maximum ${apartment.maxGuests} guests allowed`);
      }

      const conflicts = await AvailabilityDayModel.find({
        unitId: booking.unitId,
        date: { $in: nightsList },
        bookingId: { $ne: booking._id },
        $or: [{ state: { $in: ['booked', 'blocked'] } }, { holdExpiresAt: { $gt: new Date() } }],
      }).session(session);
      if (conflicts.length > 0) {
        throw new AppError(409, 'DATES_UNAVAILABLE', 'Requested dates are not available on this unit');
      }

      await AvailabilityDayModel.deleteMany({ bookingId: booking._id }, { session });
      await AvailabilityDayModel.deleteMany(
        {
          unitId: booking.unitId,
          date: { $in: nightsList },
          state: 'price_override',
        },
        { session }
      );
      const dayState = booking.paymentStatus === 'captured' ? 'booked' : 'held';
      await AvailabilityDayModel.insertMany(
        nightsList.map((date) => ({
          apartmentId: booking.apartmentId,
          unitId: booking.unitId,
          date,
          state: dayState,
          bookingId: booking._id,
          holdExpiresAt: dayState === 'held' ? booking.holdExpiresAt : undefined,
        })),
        { session }
      );

      const propBookings = await getGuestPropertyBookingCount(params.guestUserId, apartment._id);
      const quote = computeBookingQuote({
        apartment,
        nightsList,
        promoCode: booking.promoCode,
        proGuestDiscountPct: propBookings >= PRO_GUEST_REQUIRED_STAYS ? PRO_GUEST_DISCOUNT_PCT : 0,
        commissionConfigPaise: booking.commissionPaise,
      });

      const previousGross = booking.grossAmountPaise;
      booking.checkInDate = params.checkInDate;
      booking.checkOutDate = params.checkOutDate;
      booking.nights = quote.nights;
      booking.adults = nextAdults;
      booking.children = nextChildren;
      booking.nightlySubtotalPaise = quote.nightlySubtotalPaise;
      booking.discountPaise = quote.discountPaise;
      booking.grossAmountPaise = quote.grossAmountPaise;
      booking.gatewayFeePaise = quote.gatewayFeePaise;
      booking.hostPayablePaise = quote.hostPayablePaise;
      booking.statusHistory.push({
        status: booking.status,
        changedByRole: 'guest',
        changedByUserId: booking.guestUserId,
        note: `Dates updated to ${params.checkInDate} -> ${params.checkOutDate}`,
        at: new Date(),
      });
      await booking.save({ session });

      if (booking.paymentStatus === 'captured' && quote.grossAmountPaise !== previousGross) {
        const attempt = await PaymentAttemptModel.findOne({
          bookingId: booking._id,
          status: 'captured',
        }).session(session);
        if (attempt) {
          attempt.grossAmountPaise = quote.grossAmountPaise;
          attempt.gatewayFeePaise = quote.gatewayFeePaise;
          attempt.hostPayablePaise = quote.hostPayablePaise;
          await attempt.save({ session });
        }
        await CommissionLedgerModel.create(
          [
            {
              bookingId: booking._id,
              bookingReference: booking.reference,
              entryType: 'capture',
              amountPaise: quote.grossAmountPaise - previousGross,
              note: `Stay date adjustment (${params.checkInDate} -> ${params.checkOutDate})`,
            },
          ],
          { session }
        );
      }

      await NotificationModel.create(
        [
          {
            userId: booking.hostUserId,
            recipientRole: 'host',
            category: 'booking',
            title: `Dates Updated • ${booking.reference}`,
            body: `Guest updated stay dates to ${params.checkInDate} – ${params.checkOutDate}.`,
            deepLink: `/(host)/booking/${booking._id}`,
          },
        ],
        { session }
      );

      result = booking;
    });
    if (result) {
      const datesSnapshot: IBooking = result;
      void sendExpoPushToUser({
        userId: String(datesSnapshot.hostUserId),
        title: `Dates Updated • ${datesSnapshot.reference}`,
        body: `Guest updated stay dates to ${params.checkInDate} – ${params.checkOutDate}.`,
        deepLink: `/(host)/booking/${datesSnapshot._id}`,
        channelId: 'bookings',
      }).catch(() => undefined);
    }
    return result;
  } finally {
    await session.endSession();
  }
}

export async function cancelGuestBookingWithRefund(params: {
  bookingId: string;
  guestUserId: string;
}) {
  const existing = await BookingModel.findById(params.bookingId).lean();
  if (!existing) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  const existingAttempt = await PaymentAttemptModel.findOne({
    bookingId: existing._id,
    status: { $in: ['captured', 'partially_refunded'] },
  })
    .sort({ createdAt: -1 })
    .lean();

  const isPreCaptured = existing.paymentStatus === 'captured' || existing.paymentStatus === 'partially_refunded';
  const remaining = Math.max(0, existing.grossAmountPaise - (existing.refundAmountPaise || 0));
  const rawPolicyPaise = isPreCaptured
    ? existing.cancellationPolicySnapshot === 'Flexible'
      ? existing.grossAmountPaise
      : existing.cancellationPolicySnapshot === 'Moderate'
      ? Math.round(existing.grossAmountPaise * 0.5)
      : 0
    : 0;
  const estRefundPaise = Math.min(remaining, rawPolicyPaise);
  const resolvedRefundId =
    estRefundPaise > 0
      ? await issueRazorpayTestRefundIfApplicable({
          providerPaymentId: existingAttempt?.providerPaymentId,
          amountPaise: estRefundPaise,
          note: `${existing.cancellationPolicySnapshot} guest cancellation (${existing.reference})`,
        })
      : undefined;

  const session = await mongoose.startSession();
  try {
    let result: IBooking | null = null;
    await session.withTransaction(async () => {
      const booking = await BookingModel.findById(params.bookingId).session(session);
      if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      if (String(booking.guestUserId) !== params.guestUserId) {
        throw new AppError(403, 'FORBIDDEN', 'Guest may only cancel own bookings');
      }
      if (!['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(booking.status)) {
        throw new AppError(409, 'CANNOT_CANCEL', 'Booking cannot be cancelled in current state');
      }

      const isCaptured =
        booking.paymentStatus === 'captured' || booking.paymentStatus === 'partially_refunded';
      const alreadyRefunded = booking.refundAmountPaise || 0;
      const remainingRefundable = Math.max(0, booking.grossAmountPaise - alreadyRefunded);
      const policyPaise = isCaptured
        ? booking.cancellationPolicySnapshot === 'Flexible'
          ? booking.grossAmountPaise
          : booking.cancellationPolicySnapshot === 'Moderate'
          ? Math.round(booking.grossAmountPaise * 0.5)
          : 0
        : 0;
      const refundPaise = Math.min(remainingRefundable, policyPaise);

      booking.status = 'cancelled_by_guest';
      booking.holdExpiresAt = undefined;
      if (refundPaise > 0) {
        const totalRefunded = alreadyRefunded + refundPaise;
        booking.refundAmountPaise = totalRefunded;
        booking.refundStatus = 'processed';
        booking.paymentStatus =
          totalRefunded >= booking.grossAmountPaise ? 'refunded' : 'partially_refunded';
        booking.hostPayablePaise = Math.max(
          0,
          booking.grossAmountPaise - totalRefunded - booking.commissionPaise
        );
      } else if (isCaptured) {
        booking.hostPayablePaise = Math.max(
          0,
          booking.grossAmountPaise - alreadyRefunded - booking.commissionPaise
        );
      } else {
        booking.hostPayablePaise = 0;
      }

      booking.statusHistory.push({
        status: 'cancelled_by_guest',
        changedByRole: 'guest',
        changedByUserId: booking.guestUserId,
        note: `Cancelled under ${booking.cancellationPolicySnapshot} policy`,
        at: new Date(),
      });
      await booking.save({ session });

      await AvailabilityDayModel.deleteMany({ bookingId: booking._id }, { session });

      if (refundPaise > 0) {
        const attempt = await PaymentAttemptModel.findOne({
          bookingId: booking._id,
          status: { $in: ['captured', 'partially_refunded'] },
        })
          .sort({ createdAt: -1 })
          .session(session);

        if (attempt) {
          const rfndId = resolvedRefundId || `rfnd_test_${Date.now()}`;
          const attemptTotal = Math.min(
            attempt.grossAmountPaise,
            (attempt.refundAmountPaise || 0) + refundPaise
          );
          attempt.status =
            attemptTotal >= attempt.grossAmountPaise ? 'refunded' : 'partially_refunded';
          attempt.refundAmountPaise = attemptTotal;
          attempt.refundStatus = 'processed';
          attempt.providerRefundId = rfndId;
          await attempt.save({ session });

          await RefundRecordModel.create(
            [
              {
                bookingId: booking._id,
                paymentAttemptId: attempt._id,
                amountPaise: refundPaise,
                status: 'processed',
                policyReason: `${booking.cancellationPolicySnapshot} cancellation policy`,
                providerRefundId: rfndId,
              },
            ],
            { session }
          );

          await CommissionLedgerModel.create(
            [
              {
                bookingId: booking._id,
                bookingReference: booking.reference,
                entryType: 'refund',
                amountPaise: -refundPaise,
                note: `Automatic refund under ${booking.cancellationPolicySnapshot} policy`,
              },
            ],
            { session }
          );
        }
      }

      await NotificationModel.insertMany(
        [
          {
            userId: booking.guestUserId,
            recipientRole: 'guest',
            category: 'payment',
            title:
              refundPaise > 0
                ? `Refund Initiated • ${booking.reference}`
                : `Booking Cancelled • ${booking.reference}`,
            body:
              refundPaise > 0
                ? `₹${Math.round(refundPaise / 100).toLocaleString('en-IN')} refunded under ${booking.cancellationPolicySnapshot} policy.`
                : `Stay cancelled under ${booking.cancellationPolicySnapshot} policy.`,
            deepLink: `/(guest)/booking/${booking._id}`,
          },
          {
            userId: booking.hostUserId,
            recipientRole: 'host',
            category: 'booking',
            title: `Guest Cancelled • ${booking.reference}`,
            body: `Dates released back to your calendar${refundPaise > 0 ? ` • ₹${Math.round(refundPaise / 100).toLocaleString('en-IN')} refunded` : ''}.`,
            deepLink: `/(host)/booking/${booking._id}`,
          },
        ],
        { session }
      );

      await AuditLogModel.create(
        [
          {
            actorUserId: booking.guestUserId,
            actorRole: 'guest',
            action: 'BOOKING_CANCELLED',
            entityType: 'Booking',
            entityId: String(booking._id),
            metadata: { refundPaise },
          },
        ],
        { session }
      );

      result = booking;
    });
    if (result) {
      const cancelledSnapshot: IBooking = result;
      void sendExpoPushToUser({
        userId: String(cancelledSnapshot.hostUserId),
        title: `Guest Cancelled • ${cancelledSnapshot.reference}`,
        body: 'Dates were released back to your calendar.',
        deepLink: `/(host)/booking/${cancelledSnapshot._id}`,
        channelId: 'bookings',
      }).catch(() => undefined);
    }
    return result;
  } finally {
    await session.endSession();
  }
}

export async function issueHostBookingRefund(params: {
  bookingId: string;
  hostUserId: string;
  refundAmountPaise: number;
  cancelBooking: boolean;
  reason: string;
}) {
  const preBooking = await BookingModel.findById(params.bookingId).lean();
  if (!preBooking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(preBooking.hostUserId) !== params.hostUserId) {
    throw new AppError(403, 'FORBIDDEN', 'Host may only refund own bookings');
  }
  const preAttempt = await PaymentAttemptModel.findOne({
    bookingId: preBooking._id,
    status: { $in: ['captured', 'partially_refunded'] },
  })
    .sort({ createdAt: -1 })
    .lean();

  const preRemaining = Math.max(0, preBooking.grossAmountPaise - (preBooking.refundAmountPaise || 0));
  const targetPaise = Math.min(params.refundAmountPaise, preRemaining);
  if (targetPaise < 100) {
    throw new AppError(409, 'NO_REFUNDABLE_BALANCE', 'Minimum ₹1 refundable balance required');
  }

  const resolvedRefundId = await issueRazorpayTestRefundIfApplicable({
    providerPaymentId: preAttempt?.providerPaymentId,
    amountPaise: targetPaise,
    note: params.reason,
  });

  const session = await mongoose.startSession();
  try {
    let result: IBooking | null = null;
    let appliedRefundPaise = 0;

    await session.withTransaction(async () => {
      const booking = await BookingModel.findById(params.bookingId).session(session);
      if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      if (String(booking.hostUserId) !== params.hostUserId) {
        throw new AppError(403, 'FORBIDDEN', 'Host may only refund own bookings');
      }
      if (!['captured', 'partially_refunded'].includes(booking.paymentStatus)) {
        throw new AppError(409, 'PAYMENT_NOT_REFUNDABLE', 'Only captured payments can be refunded');
      }
      if (booking.settlementStatus === 'settled') {
        throw new AppError(
          409,
          'ALREADY_SETTLED',
          'Payout has already settled to owner account; contact support to adjust.'
        );
      }

      const alreadyRefunded = booking.refundAmountPaise || 0;
      const remaining = Math.max(0, booking.grossAmountPaise - alreadyRefunded);
      const refundPaise = Math.min(params.refundAmountPaise, remaining);
      if (refundPaise < 100) {
        throw new AppError(409, 'NO_REFUNDABLE_BALANCE', 'No refundable escrow balance remaining');
      }
      appliedRefundPaise = refundPaise;

      const totalRefunded = alreadyRefunded + refundPaise;
      booking.refundAmountPaise = totalRefunded;
      booking.refundStatus = 'processed';
      booking.paymentStatus =
        totalRefunded >= booking.grossAmountPaise ? 'refunded' : 'partially_refunded';
      booking.hostPayablePaise = Math.max(
        0,
        booking.grossAmountPaise - totalRefunded - booking.commissionPaise
      );

      const shouldCancel =
        (params.cancelBooking || totalRefunded >= booking.grossAmountPaise) &&
        ['awaiting_host_approval', 'awaiting_payment', 'confirmed'].includes(booking.status);
      if (shouldCancel) {
        booking.status = 'cancelled_by_host';
        booking.holdExpiresAt = undefined;
        await AvailabilityDayModel.deleteMany({ bookingId: booking._id }, { session });
      }

      booking.statusHistory.push({
        status: booking.status,
        changedByRole: 'host',
        changedByUserId: booking.hostUserId,
        note: `Host issued ₹${Math.round(refundPaise / 100).toLocaleString('en-IN')} refund: ${params.reason}`,
        at: new Date(),
      });
      await booking.save({ session });

      const attempt = await PaymentAttemptModel.findOne({
        bookingId: booking._id,
        status: { $in: ['captured', 'partially_refunded'] },
      })
        .sort({ createdAt: -1 })
        .session(session);

      if (attempt) {
        const nextAttemptRefund = Math.min(
          attempt.grossAmountPaise,
          (attempt.refundAmountPaise || 0) + refundPaise
        );
        attempt.status =
          nextAttemptRefund >= attempt.grossAmountPaise ? 'refunded' : 'partially_refunded';
        attempt.refundAmountPaise = nextAttemptRefund;
        attempt.refundStatus = 'processed';
        attempt.providerRefundId = resolvedRefundId;
        await attempt.save({ session });

        await RefundRecordModel.create(
          [
            {
              bookingId: booking._id,
              paymentAttemptId: attempt._id,
              amountPaise: refundPaise,
              status: 'processed',
              policyReason: `Owner refund: ${params.reason}`,
              providerRefundId: resolvedRefundId,
            },
          ],
          { session }
        );
      }

      await CommissionLedgerModel.create(
        [
          {
            bookingId: booking._id,
            bookingReference: booking.reference,
            entryType: 'refund',
            amountPaise: -refundPaise,
            note: `Host-issued refund (${resolvedRefundId}): ${params.reason}`,
          },
        ],
        { session }
      );

      await NotificationModel.create(
        [
          {
            userId: booking.guestUserId,
            recipientRole: 'guest',
            category: 'payment',
            title: `Refund Issued by Owner • ${booking.reference}`,
            body: `₹${Math.round(refundPaise / 100).toLocaleString('en-IN')} refunded (${params.reason}).`,
            deepLink: `/(guest)/booking/${booking._id}`,
          },
        ],
        { session }
      );

      await AuditLogModel.create(
        [
          {
            actorUserId: booking.hostUserId,
            actorRole: 'host',
            action: 'HOST_REFUND_ISSUED',
            entityType: 'Booking',
            entityId: String(booking._id),
            metadata: {
              refundPaise,
              cancelBooking: shouldCancel,
              reason: params.reason,
              providerRefundId: resolvedRefundId,
            },
          },
        ],
        { session }
      );

      result = booking;
    });

    if (result && appliedRefundPaise > 0) {
      const refundedSnapshot: IBooking = result;
      void sendExpoPushToUser({
        userId: String(refundedSnapshot.guestUserId),
        title: `Refund Issued • ${refundedSnapshot.reference}`,
        body: `₹${Math.round(appliedRefundPaise / 100).toLocaleString('en-IN')} has been refunded to your payment method.`,
        deepLink: `/(guest)/booking/${refundedSnapshot._id}`,
        channelId: 'bookings',
      }).catch(() => undefined);
    }

    return result;
  } finally {
    await session.endSession();
  }
}

