import { ApartmentListing, BookingRecord } from '../types/models';

export const PRO_GUEST_REQUIRED_BOOKINGS = 3;
export const PRO_GUEST_DISCOUNT_PCT = 10;
export const PRO_OWNER_MIN_RATING = 4.85;
export const TRAVELERS_CHOICE_MIN_RATING = 4.85;
export const TRAVELERS_CHOICE_MIN_REVIEWS = 18;

const EXCLUDED_LOYALTY_STATUSES = new Set([
  'declined',
  'expired',
  'cancelled_by_guest',
  'cancelled_by_host',
  'no_show',
]);

export function getPropertyBookingCountForGuest(
  bookings: BookingRecord[],
  guestId: string | undefined,
  guestEmail: string | undefined,
  apartmentId: string
): number {
  if (!guestId && !guestEmail) return 0;
  return bookings.filter((b) => {
    if (b.apartmentId !== apartmentId) return false;
    if (EXCLUDED_LOYALTY_STATUSES.has(b.status)) return false;
    const matchesId = Boolean(guestId && b.guestId === guestId);
    const matchesDemoEmail = Boolean(
      guestEmail &&
        b.guestEmail &&
        b.guestEmail.toLowerCase() === guestEmail.toLowerCase()
    );
    return matchesId || matchesDemoEmail;
  }).length;
}

export function isProGuestForProperty(
  bookings: BookingRecord[],
  guestId: string | undefined,
  guestEmail: string | undefined,
  apartmentId: string
): boolean {
  return (
    getPropertyBookingCountForGuest(bookings, guestId, guestEmail, apartmentId) >=
    PRO_GUEST_REQUIRED_BOOKINGS
  );
}

export function getProGuestApartmentIds(
  bookings: BookingRecord[],
  guestId: string | undefined,
  guestEmail: string | undefined
): string[] {
  const counts: Record<string, number> = {};
  for (const b of bookings) {
    if (EXCLUDED_LOYALTY_STATUSES.has(b.status)) continue;
    const matchesId = Boolean(guestId && b.guestId === guestId);
    const matchesEmail = Boolean(
      guestEmail &&
        b.guestEmail &&
        b.guestEmail.toLowerCase() === guestEmail.toLowerCase()
    );
    if (!matchesId && !matchesEmail) continue;
    counts[b.apartmentId] = (counts[b.apartmentId] || 0) + 1;
  }
  return Object.entries(counts)
    .filter(([, count]) => count >= PRO_GUEST_REQUIRED_BOOKINGS)
    .map(([aptId]) => aptId);
}

export function isProOwnerRating(rating?: number): boolean {
  return (rating || 0) >= PRO_OWNER_MIN_RATING;
}

export function isTravelersChoiceApartment(apt: Pick<ApartmentListing, 'rating' | 'reviewCount' | 'featured'>): boolean {
  return (
    apt.rating >= TRAVELERS_CHOICE_MIN_RATING &&
    apt.reviewCount >= TRAVELERS_CHOICE_MIN_REVIEWS
  ) || Boolean(apt.featured && apt.rating >= 4.8);
}

