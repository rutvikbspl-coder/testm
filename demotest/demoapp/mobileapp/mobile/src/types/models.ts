export type UserRole = 'guest' | 'host' | 'admin';

export type BookingStatus =
  | 'awaiting_host_approval'
  | 'awaiting_payment'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'completed'
  | 'declined'
  | 'expired'
  | 'cancelled_by_guest'
  | 'cancelled_by_host'
  | 'no_show';

export type PaymentStatus =
  | 'created'
  | 'pending'
  | 'captured'
  | 'failed'
  | 'partially_refunded'
  | 'refunded';

export type SettlementStatus =
  | 'held'
  | 'eligible'
  | 'processing'
  | 'settled'
  | 'failed';

export type RefundStatus = 'none' | 'pending' | 'processed' | 'failed';

export type PropertyCategory =
  | 'Serviced Loft'
  | 'Boutique Studio'
  | 'Family Suite'
  | 'Skyline Penthouse'
  | 'Heritage Home'
  | 'Workation Flat';

export type CancellationPolicy = 'Flexible' | 'Moderate' | 'Strict';

export type AccessMethod =
  | 'Smart Keyless Lock'
  | 'Keypad PIN'
  | 'Lockbox Key'
  | 'Concierge Key';

export interface KycVerificationInfo {
  idType: 'Aadhaar' | 'Passport' | 'Driving License';
  idNumberMasked: string;
  documentFileName?: string;
  documentUrl?: string;
  selfieVerified: boolean;
  status: 'verified' | 'pending';
  verifiedAt?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  avatarUrl?: string;
  avatarColor: string;
  initials: string;
  roles: UserRole[];
  isDemo: boolean;
  marketingOptIn: boolean;
  pushOptIn: boolean;
  kycVerification?: KycVerificationInfo;
  hostProfile?: HostProfile;
}

export interface HostProfile {
  id: string;
  businessName: string;
  bio: string;
  address: string;
  contactPhone?: string;
  contactEmail?: string;
  verificationStatus: 'verified' | 'pending_provider_verification';
  payoutBankLabel: string;
  routeAccountId: string;
  payoutReady: boolean;
  panNumber?: string;
  aadhaarLast4?: string;
  aadhaarDocName?: string;
  aadhaarDocUrl?: string;
  propertyDocName?: string;
  propertyDocUrl?: string;
  gstin?: string;
  ifscCode?: string;
  accountNumberMasked?: string;
  rating: number;
  reviewCount: number;
  responseRate: number;
  joinedYear: number;
}

export interface ApartmentUnit {
  id: string;
  apartmentId: string;
  unitCode: string; // e.g., "Tower B • 401"
  floor: string;
  status: 'active' | 'maintenance';
  unitLabel?: string;
  nightlyRatePaise?: number;
  photos?: string[];
  calendarOverrides?: Record<string, CalendarOverride>;
  checkInGuide?: {
    accessMethod?: AccessMethod;
    accessCode?: string;
    wifiName?: string;
    wifiPassword?: string;
    arrivalNotes?: string;
  };
}

export interface CalendarOverride {
  date: string; // YYYY-MM-DD
  status: 'available' | 'blocked' | 'booked';
  customNightlyPaise?: number;
  note?: string;
}

export interface ApartmentListing {
  id: string;
  hostId: string;
  hostName: string;
  hostInitials: string;
  hostPhone?: string;
  hostRating: number;
  title: string;
  subtitle: string;
  category: PropertyCategory;
  city: string;
  neighborhood: string;
  address: string;
  mapCoords: { xPercent: number; yPercent: number; lat: number; lng: number };
  buildingName: string;
  unitCategoryLabel: string;
  nightlyRatePaise: number;
  weekendRatePaise: number;
  cleaningFeePaise: number;
  securityDepositPaise: number;
  longStayDiscountPct: number;
  minNights: number;
  maxNights: number;
  advanceNoticeDays: number;
  instantBook: boolean;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  rooms: number;
  rating: number;
  reviewCount: number;
  cancellationPolicy: CancellationPolicy;
  checkInTime: string;
  checkOutTime: string;
  autoCheckInOut?: boolean;
  description: string;
  amenities: string[];
  houseRules: string[];
  checkInGuide: {
    accessMethod?: AccessMethod;
    accessCode: string;
    wifiName: string;
    wifiPassword: string;
    arrivalNotes: string;
  };
  galleryImages: string[];
  featured: boolean;
  offerBadge?: string;
  status: 'published' | 'paused' | 'draft';
  units: ApartmentUnit[];
  calendarOverrides: Record<string, CalendarOverride>;
}

export interface BookingRecord {
  id: string;
  reference: string;
  apartmentId: string;
  apartmentTitle: string;
  apartmentCity: string;
  apartmentImage: string;
  unitId?: string;
  unitCode?: string;
  guestId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestCity?: string;
  guestAvatarUrl?: string;
  guestKyc?: KycVerificationInfo;
  hostId: string;
  hostName: string;
  hostBusinessName?: string;
  hostAvatarUrl?: string;
  hostKyc?: KycVerificationInfo;
  hostPanNumber?: string;
  hostAadhaarLast4?: string;
  hostAadhaarDocUrl?: string;
  hostPropertyDocName?: string;
  hostPropertyDocUrl?: string;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD (exclusive)
  nights: number;
  adults: number;
  children: number;
  specialRequests?: string;
  promoCode?: string;
  bookingMode: 'instant' | 'request';
  isOfflineWalkIn?: boolean;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  refundStatus: RefundStatus;
  settlementStatus: SettlementStatus;
  grossAmountPaise: number;
  nightlySubtotalPaise: number;
  cleaningFeePaise: number;
  discountPaise: number;
  guestServiceFeePaise: number;
  commissionPaise: number; // Fixed INR 1,000 (100000 paise) or INR 0
  gatewayFeePaise: number;
  hostPayablePaise: number;
  refundAmountPaise: number;
  cancellationPolicySnapshot: CancellationPolicy;
  checkInVerifiedAt?: string;
  checkOutVerifiedAt?: string;
  checkInSource?: 'auto_schedule' | 'guest_self' | 'host_manual';
  checkOutSource?: 'auto_schedule' | 'guest_self' | 'host_manual';
  autoCheckInOut?: boolean;
  settlementEligibleAt?: string; // checkOutVerifiedAt + 8 hours
  settledAt?: string;
  holdReason?: string;
  hostNotes?: string;
  roomAccessCode?: string;
  keyShareStatus?: 'locked' | 'unlocked';
  keySharedAt?: string;
  escrowHolder?: 'admin_account' | 'released_to_host';
  createdAt: string;
  arrivalPhotoUrl?: string;
  reviewed: boolean;
}

export interface PaymentTransaction {
  id: string;
  bookingId: string;
  bookingReference: string;
  guestId: string;
  guestName: string;
  guestEmail?: string;
  guestKyc?: KycVerificationInfo;
  hostId: string;
  hostName: string;
  hostEmail?: string;
  hostKyc?: KycVerificationInfo;
  method: 'UPI' | 'Card' | 'NetBanking' | 'Offline';
  status: PaymentStatus;
  grossAmountPaise: number;
  commissionPaise: number;
  gatewayFeePaise: number;
  hostPayablePaise: number;
  refundAmountPaise: number;
  refundStatus: RefundStatus;
  settlementStatus: SettlementStatus;
  releaseEligibilityLabel: string;
  escrowAccountLabel?: string;
  providerOrderId: string;
  providerPaymentId: string;
  providerTransferId?: string;
  providerRefundId?: string;
  createdAt: string;
  isDemo: boolean;
}

export interface ReviewCategoryRatings {
  cleanliness: number;
  checkIn: number;
  communication: number;
  wifiAndAccuracy: number;
}

export interface ReviewItem {
  id: string;
  apartmentId: string;
  bookingId: string;
  guestId?: string;
  unitCode?: string;
  guestName: string;
  guestInitials: string;
  rating: number;
  categories?: ReviewCategoryRatings;
  comment: string;
  photos?: string[];
  createdAt: string;
  updatedAt?: string;
  hostReply?: string;
  hostReplyUpdatedAt?: string;
  reported?: boolean;
  reportReason?: string;
  hiddenByAdmin?: boolean;
  adminNote?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderRole: 'guest' | 'host';
  senderName: string;
  text: string;
  attachmentLabel?: string;
  createdAt: string;
  read: boolean;
}

export interface ConversationThread {
  id: string;
  bookingReference?: string;
  apartmentId: string;
  apartmentTitle: string;
  guestId: string;
  guestName: string;
  guestEmail?: string;
  guestKyc?: KycVerificationInfo;
  hostId: string;
  hostName: string;
  hostEmail?: string;
  hostKyc?: KycVerificationInfo;
  unreadForGuest: number;
  unreadForHost: number;
  lastMessageAt: string;
  messages: ChatMessage[];
}

export interface NotificationItem {
  id: string;
  recipientRole: 'guest' | 'host';
  category: 'booking' | 'payment' | 'message' | 'payout' | 'offer' | 'reminder' | 'system';
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  deepLink: string;
}

export interface QuickReplyTemplate {
  id: string;
  title: string;
  body: string;
  category: 'arrival' | 'stay' | 'checkout' | 'custom';
}

export interface SavedCollection {
  id: string;
  name: string;
  apartmentIds: string[];
}

export type SupportTicketCategory =
  | 'payment_refund'
  | 'booking_issue'
  | 'payout_escrow'
  | 'property_safety'
  | 'account_general';

export interface SupportTicketItem {
  id: string;
  reference: string;
  role: 'guest' | 'host';
  category: SupportTicketCategory;
  bookingReference?: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  supportReply?: string;
  createdAt: string;
}

