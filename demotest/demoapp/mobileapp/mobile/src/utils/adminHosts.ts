import {
  ApartmentListing,
  BookingRecord,
  KycVerificationInfo,
  PaymentTransaction,
  ReviewItem,
  UserAccount,
} from '../types/models';

export interface AdminHostSummary {
  hostId: string;
  hostName: string;
  initials: string;
  businessName: string;
  bio: string;
  address: string;
  contactPhone: string;
  contactEmail: string;
  verificationStatus: 'verified' | 'pending_provider_verification';
  payoutReady: boolean;
  payoutBankLabel: string;
  routeAccountId: string;
  panNumber: string;
  aadhaarLast4: string;
  aadhaarDocName?: string;
  aadhaarDocUrl?: string;
  propertyDocName: string;
  propertyDocUrl?: string;
  avatarUrl?: string;
  userKyc?: KycVerificationInfo | null;
  gstin?: string;
  ifscCode: string;
  accountNumberMasked: string;
  rating: number;
  reviewCount: number;
  responseRate: number;
  joinedYear: number;
  listings: ApartmentListing[];
  publishedCount: number;
  bookings: BookingRecord[];
  activeStaysCount: number;
  payments: PaymentTransaction[];
  reviews: ReviewItem[];
  grossCapturedPaise: number;
  commissionPaise: number;
  heldEscrowGrossPaise: number;
  settledNetPaise: number;
}

const KNOWN_SEEDED_HOSTS: Record<
  string,
  Partial<Omit<AdminHostSummary, 'listings' | 'bookings' | 'payments' | 'reviews'>>
> = {};

export function buildAdminHostsList({
  apartments,
  bookings,
  payments,
  reviews,
  currentUser,
}: {
  apartments: ApartmentListing[];
  bookings: BookingRecord[];
  payments: PaymentTransaction[];
  reviews: ReviewItem[];
  currentUser: UserAccount | null;
}): AdminHostSummary[] {
  const hostIds = new Set<string>();
  apartments.forEach((a) => hostIds.add(a.hostId));
  bookings.forEach((b) => hostIds.add(b.hostId));
  payments.forEach((p) => hostIds.add(p.hostId));
  if (currentUser?.hostProfile?.id) {
    hostIds.add(currentUser.hostProfile.id);
  }

  return Array.from(hostIds).map((hostId) => {
    const listings = apartments.filter((a) => a.hostId === hostId);
    const listingIds = new Set(listings.map((a) => a.id));
    const hostBookings = bookings.filter((b) => b.hostId === hostId);
    const hostPayments = payments.filter((p) => p.hostId === hostId);
    const hostReviews = reviews.filter(
      (r) => listingIds.has(r.apartmentId) && !r.hiddenByAdmin
    );

    const sampleApt = listings[0];
    const sampleBkg = hostBookings[0];
    const samplePay = hostPayments[0];
    const seeded = KNOWN_SEEDED_HOSTS[hostId] || {};
    const liveUserHost =
      currentUser?.hostProfile?.id === hostId ? currentUser.hostProfile : undefined;

    const hostName =
      (liveUserHost ? currentUser?.name : undefined) ||
      seeded.hostName ||
      sampleApt?.hostName ||
      sampleBkg?.hostName ||
      samplePay?.hostName ||
      'Bistro & Bed Owner';

    const initials =
      (liveUserHost ? currentUser?.initials : undefined) ||
      seeded.initials ||
      sampleApt?.hostInitials ||
      hostName
        .split(' ')
        .filter(Boolean)
        .map((s) => s[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

    const captured = hostPayments.filter((p) => p.status === 'captured');
    const grossCapturedPaise = captured.reduce((s, p) => s + p.grossAmountPaise, 0);
    const commissionPaise = captured.reduce((s, p) => s + p.commissionPaise, 0);
    const heldEscrowGrossPaise = captured
      .filter((p) => p.settlementStatus !== 'settled')
      .reduce((s, p) => s + p.grossAmountPaise, 0);
    const settledNetPaise = captured
      .filter((p) => p.settlementStatus === 'settled')
      .reduce((s, p) => s + p.hostPayablePaise, 0);

    const avgRating =
      hostReviews.length > 0
        ? Number(
            (hostReviews.reduce((s, r) => s + r.rating, 0) / hostReviews.length).toFixed(2)
          )
        : sampleApt?.hostRating || liveUserHost?.rating || 4.9;

    return {
      hostId,
      hostName,
      initials,
      businessName:
        liveUserHost?.businessName ||
        seeded.businessName ||
        (sampleApt ? `${sampleApt.buildingName} Stays` : `${hostName} Residences`),
      bio:
        liveUserHost?.bio ||
        seeded.bio ||
        'Verified Bistro & Bed Owner offering serviced apartments with transparent house rules.',
      address:
        liveUserHost?.address ||
        seeded.address ||
        sampleApt?.address ||
        'Bengaluru, India',
      contactPhone:
        liveUserHost?.contactPhone ||
        (liveUserHost ? currentUser?.phone : undefined) ||
        seeded.contactPhone ||
        sampleApt?.hostPhone ||
        '+91 98201 44556',
      contactEmail:
        liveUserHost?.contactEmail ||
        (liveUserHost ? currentUser?.email : undefined) ||
        seeded.contactEmail ||
        `${hostId}@roamverly.example`,
      verificationStatus: liveUserHost?.verificationStatus || 'verified',
      payoutReady: liveUserHost?.payoutReady ?? true,
      payoutBankLabel:
        liveUserHost?.payoutBankLabel ||
        seeded.payoutBankLabel ||
        'HDFC Bank •••• 4821 (Verified Route Linked)',
      routeAccountId:
        liveUserHost?.routeAccountId || seeded.routeAccountId || `acc_route_${hostId}`,
      panNumber: liveUserHost?.panNumber || seeded.panNumber || 'VERIFIED_ON_FILE',
      aadhaarLast4: liveUserHost?.aadhaarLast4 || seeded.aadhaarLast4 || '4821',
      propertyDocName:
        liveUserHost?.propertyDocName ||
        seeded.propertyDocName ||
        'Property_Ownership_NOC.pdf',
      gstin: liveUserHost?.gstin || seeded.gstin,
      ifscCode: liveUserHost?.ifscCode || seeded.ifscCode || 'HDFC0001234',
      accountNumberMasked:
        liveUserHost?.accountNumberMasked || seeded.accountNumberMasked || '•••• 4821',
      rating: avgRating,
      reviewCount: hostReviews.length,
      responseRate: liveUserHost?.responseRate || seeded.responseRate || 98,
      joinedYear: liveUserHost?.joinedYear || seeded.joinedYear || 2025,
      listings,
      publishedCount: listings.filter((a) => a.status === 'published').length,
      bookings: hostBookings,
      activeStaysCount: hostBookings.filter((b) => b.status === 'checked_in').length,
      payments: hostPayments,
      reviews: hostReviews,
      grossCapturedPaise,
      commissionPaise,
      heldEscrowGrossPaise,
      settledNetPaise,
    };
  });
}

