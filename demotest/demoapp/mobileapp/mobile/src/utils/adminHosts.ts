import { DEMO_ACCOUNTS } from '../data/seed';
import {
  ApartmentListing,
  BookingRecord,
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
  propertyDocName: string;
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
> = {
  host_01: {
    hostName: DEMO_ACCOUNTS.host.name,
    initials: DEMO_ACCOUNTS.host.initials,
    businessName: DEMO_ACCOUNTS.host.hostProfile?.businessName,
    bio: DEMO_ACCOUNTS.host.hostProfile?.bio,
    address: DEMO_ACCOUNTS.host.hostProfile?.address,
    contactPhone: DEMO_ACCOUNTS.host.phone,
    contactEmail: DEMO_ACCOUNTS.host.email,
    payoutBankLabel: DEMO_ACCOUNTS.host.hostProfile?.payoutBankLabel,
    routeAccountId: DEMO_ACCOUNTS.host.hostProfile?.routeAccountId,
    panNumber: DEMO_ACCOUNTS.host.hostProfile?.panNumber,
    aadhaarLast4: DEMO_ACCOUNTS.host.hostProfile?.aadhaarLast4,
    propertyDocName: DEMO_ACCOUNTS.host.hostProfile?.propertyDocName,
    ifscCode: DEMO_ACCOUNTS.host.hostProfile?.ifscCode,
    accountNumberMasked: DEMO_ACCOUNTS.host.hostProfile?.accountNumberMasked,
    joinedYear: 2024,
    responseRate: 98,
  },
  host_02: {
    hostName: 'Rohan Deshmukh',
    initials: 'RD',
    businessName: 'Palm Courtyard Hospitality',
    bio: 'Boutique coastal suites in North Goa with concierge check-in and pool maintenance.',
    address: 'Plot 14, Bairo Alto, Assagao, Goa 403507',
    contactPhone: '+91 98220 33119',
    contactEmail: 'rohan.palm@roamverly.example',
    payoutBankLabel: 'ICICI Bank •••• 3109 (Verified Route Linked)',
    routeAccountId: 'acc_route_demo_3109',
    panNumber: 'BBCPD3109K',
    aadhaarLast4: '3109',
    propertyDocName: 'Goa_Resort_TradeLicense.pdf',
    ifscCode: 'ICIC0000319',
    accountNumberMasked: '•••• 3109',
    joinedYear: 2024,
    responseRate: 96,
  },
  host_03: {
    hostName: 'Kavya Rathore',
    initials: 'KR',
    businessName: 'Hawa Terrace Residences',
    bio: 'Architectural skyline penthouses and heritage terraces in C-Scheme, Jaipur.',
    address: '88, Bhagwan Das Rd, C-Scheme, Jaipur 302001',
    contactPhone: '+91 98290 66778',
    contactEmail: 'kavya.terrace@roamverly.example',
    payoutBankLabel: 'Axis Bank •••• 7742 (Verified Route Linked)',
    routeAccountId: 'acc_route_demo_7742',
    panNumber: 'CCIPR7742M',
    aadhaarLast4: '7742',
    propertyDocName: 'Jaipur_Property_Deed.pdf',
    ifscCode: 'UTIB0000774',
    accountNumberMasked: '•••• 7742',
    joinedYear: 2025,
    responseRate: 99,
  },
  host_04: {
    hostName: 'Siddharth Joshi',
    initials: 'SJ',
    businessName: 'Oakridge Workation Homes',
    bio: 'Ergonomic workation flats in Koregaon Park, Pune built for remote engineers and founders.',
    address: '304, Oakridge Suites, Lane 7, Koregaon Park, Pune 411001',
    contactPhone: '+91 98230 55441',
    contactEmail: 'siddharth.oakridge@roamverly.example',
    payoutBankLabel: 'Kotak Mahindra •••• 5518 (Verified Route Linked)',
    routeAccountId: 'acc_route_demo_5518',
    panNumber: 'DDFPJ5518L',
    aadhaarLast4: '5518',
    propertyDocName: 'Pune_Society_NOC.pdf',
    ifscCode: 'KKBK0000551',
    accountNumberMasked: '•••• 5518',
    joinedYear: 2025,
    responseRate: 97,
  },
};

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

