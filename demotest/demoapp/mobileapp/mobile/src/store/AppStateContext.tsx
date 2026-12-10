import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import {
  clearAuthTokens,
  getStoredAccessToken,
  roamverlyApi,
  saveAuthTokens,
} from '../services/api';
import {
  connectRoamverlySocket,
  disconnectRoamverlySocket,
  joinConversationRoom,
} from '../services/socket';
import {
  PushPermissionState,
  registerForExpoPushTokenAsync,
  scheduleLocalOsNotification,
  subscribePushNotificationTaps,
} from '../utils/pushNotifications';
import {
  AccessMethod,
  ApartmentListing,
  BookingRecord,
  ConversationThread,
  HostProfile,
  KycVerificationInfo,
  NotificationItem,
  PaymentTransaction,
  QuickReplyTemplate,
  ReviewCategoryRatings,
  ReviewItem,
  SavedCollection,
  UserAccount,
  UserRole,
} from '../types/models';
import {
  DEMO_ACCOUNTS,
  INITIAL_APARTMENTS,
  INITIAL_BOOKINGS,
  INITIAL_COLLECTIONS,
  INITIAL_CONVERSATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYMENTS,
  INITIAL_REVIEWS,
} from '../data/seed';
import { BrandMeta } from '../theme/tokens';
import {
  calculateCommissionPaise,
  calculateNights,
  calculateStayQuote,
  formatInrFromPaise,
  getEachStayDate,
} from '../utils/format';
import {
  formatCheckInGuideText,
  generateRoomAccessCode,
  getStayScheduleInfo,
  resolveUnitGuide,
} from '../utils/checkIn';
import { getChatPrivacyState, validateChatMessage } from '../utils/chatPrivacy';
import {
  getPropertyBookingCountForGuest,
  PRO_GUEST_DISCOUNT_PCT,
  PRO_GUEST_REQUIRED_BOOKINGS,
} from '../utils/loyalty';
import { inferCoordinatesFromAddress } from '../utils/location';

const INITIAL_QUICK_TEMPLATES: QuickReplyTemplate[] = [
  {
    id: 'tpl_welcome',
    title: 'Welcome & Check-in Info',
    category: 'arrival',
    body: 'Hi! Looking forward to welcoming you. Self check-in opens at 14:00 — your door code and Wi-Fi details are unlocked in your Booking Guide. Let me know your ETA!',
  },
  {
    id: 'tpl_early',
    title: 'Flexible Early Arrival',
    category: 'arrival',
    body: 'Good news! We can arrange complimentary luggage drop or early check-in from 12:00 PM if housekeeping finishes early. Just ping me 1 hour before arrival.',
  },
  {
    id: 'tpl_checkout',
    title: 'Checkout & Reminder',
    category: 'checkout',
    body: 'Hope you enjoyed your stay! Quick reminder that check-out is at 11:00 AM. Please leave keys on the counter and lock the smart latch on your way out.',
  },
];

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
  deepLink?: string;
}

interface HostOnboardingConfig {
  businessName: string;
  address: string;
  payoutBankLabel: string;
  panNumber?: string;
  aadhaarLast4?: string;
  propertyDocName?: string;
  gstin?: string;
  ifscCode?: string;
  accountNumberMasked?: string;
}

interface CreateBookingInput {
  apartmentId: string;
  unitId?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  specialRequests?: string;
  promoCode?: string;
}

interface AppStateContextValue {
  appMode: 'demo' | 'live';
  setAppMode: (mode: 'demo' | 'live') => void;
  isLoadingApartments: boolean;
  isAuthHydrating: boolean;
  liveApiConnected: boolean;
  refreshLiveApartments: (params?: {
    city?: string;
    category?: string;
    q?: string;
    guests?: number;
    rooms?: number;
    maxPricePaise?: number;
    instantBook?: boolean;
    checkInDate?: string;
    checkOutDate?: string;
  }) => Promise<void>;
  fetchApartmentDetailsLive: (apartmentId: string) => Promise<void>;
  fetchConversationMessagesLive: (
    conversationId: string
  ) => Promise<{ canViewPhone: boolean; counterpartyPhone?: string } | null>;
  deleteAccountLive: () => Promise<void>;
  requireAccountForActivity: (actionLabel?: string, redirectPath?: string) => boolean;
  syncLiveData: (roleOverride?: UserRole) => Promise<void>;
  requestOtpLive: (email: string) => Promise<{ devOtpHint?: string; accountExists?: boolean }>;
  verifyOtpLive: (
    email: string,
    code: string,
    extra?: {
      name?: string;
      city?: string;
      phone?: string;
      avatarUrl?: string;
      kycVerification?: KycVerificationInfo;
    }
  ) => Promise<UserRole>;
  loginAdminLive: (email: string, password: string) => Promise<void>;
  currentUser: UserAccount | null;
  activeRole: UserRole;
  apartments: ApartmentListing[];
  bookings: BookingRecord[];
  payments: PaymentTransaction[];
  reviews: ReviewItem[];
  conversations: ConversationThread[];
  notifications: NotificationItem[];
  collections: SavedCollection[];
  savedIds: string[];
  quickTemplates: QuickReplyTemplate[];
  zeroCommissionDemo: boolean;
  setZeroCommissionDemo: (val: boolean) => void;
  hasSeenOnboarding: boolean;
  completeOnboarding: () => void;
  replayOnboarding: () => void;
  activeToast: ToastMessage | null;
  showToast: (
    title: string,
    message: string,
    tone?: ToastMessage['tone'],
    deepLink?: string
  ) => void;
  dismissToast: () => void;
  scheduleBackgroundTestNotification: (recipientRole?: 'guest' | 'host') => void;
  expoPushToken: string | null;
  pushPermissionStatus: PushPermissionState;
  enableBackgroundPushNotifications: () => Promise<PushPermissionState>;

  // Auth & Role
  loginAsDemoRole: (role: UserRole) => void;
  loginWithEmailOtp: (
    email: string,
    name?: string,
    city?: string,
    hostConfig?: HostOnboardingConfig,
    extra?: { phone?: string; avatarUrl?: string; kycVerification?: KycVerificationInfo }
  ) => void;
  logout: () => void;
  resetDemoData: () => void;
  switchRole: (role: 'guest' | 'host') => void;
  becomeHost: (
    businessName: string,
    address: string,
    payoutBankLabel: string,
    kyc?: Omit<HostOnboardingConfig, 'businessName' | 'address' | 'payoutBankLabel'>,
    options?: {
      bio?: string;
      contactPhone?: string;
      kycVerification?: KycVerificationInfo;
      firstListing?: Partial<ApartmentListing> & { unitCount?: number };
    }
  ) => Promise<boolean>;
  updateProfile: (patch: Partial<Pick<UserAccount, 'name' | 'phone' | 'city' | 'avatarUrl' | 'marketingOptIn' | 'pushOptIn' | 'kycVerification'>>) => void;
  updateHostProfile: (patch: Partial<Pick<HostProfile, 'businessName' | 'bio' | 'address' | 'payoutBankLabel'>>) => void;

  // Guest interactions
  toggleSaved: (apartmentId: string) => void;
  addToCollection: (collectionId: string, apartmentId: string) => void;
  removeFromCollection: (collectionId: string, apartmentId: string) => void;
  createCollection: (name: string) => void;
  createBooking: (input: CreateBookingInput) => BookingRecord;
  createBookingLive: (input: CreateBookingInput) => Promise<BookingRecord>;
  processRazorpayLive: (params: {
    bookingId: string;
    method: 'UPI' | 'Card' | 'NetBanking';
    outcome: 'captured' | 'pending' | 'failed';
    orderId?: string;
    paymentId?: string;
    signature?: string;
  }) => Promise<void>;
  simulateRazorpayPayment: (
    bookingId: string,
    method: 'UPI' | 'Card' | 'NetBanking',
    outcome: 'captured' | 'pending' | 'failed'
  ) => void;
  requestGuestBookingChange: (bookingId: string, newCheckIn: string, newCheckOut: string, adults: number) => Promise<void> | void;
  getCancelRefundPreviewPaise: (bookingId: string) => number;
  cancelGuestBooking: (bookingId: string) => Promise<void> | void;
  submitGuestReview: (
    bookingId: string,
    rating: number,
    comment: string,
    categories?: ReviewCategoryRatings,
    photos?: string[]
  ) => Promise<void> | void;
  editGuestReview: (
    reviewId: string,
    rating: number,
    comment: string,
    categories?: ReviewCategoryRatings,
    photos?: string[]
  ) => Promise<void> | void;
  deleteGuestReview: (reviewId: string) => Promise<void> | void;
  attachGuestBookingPhoto: (bookingId: string, photoUrl: string) => void;

  // Host interactions
  toggleListingStatus: (apartmentId: string) => { ok: boolean; reason?: string };
  saveListing: (listing: Partial<ApartmentListing> & { id?: string }) => ApartmentListing;
  duplicateListing: (apartmentId: string) => ApartmentListing | null;
  deleteListing: (apartmentId: string) => void;
  toggleUnitStatus: (apartmentId: string, unitId: string) => void;
  addUnitToApartment: (apartmentId: string, unitCode: string, floor: string) => void;
  updateUnitDetails: (
    apartmentId: string,
    unitId: string,
    patch: {
      unitCode?: string;
      floor?: string;
      unitLabel?: string;
      status?: 'active' | 'maintenance';
      nightlyRatePaise?: number | null;
      photos?: string[];
      checkInGuide?: {
        accessMethod?: AccessMethod;
        accessCode?: string;
        wifiName?: string;
        wifiPassword?: string;
        arrivalNotes?: string;
      };
    }
  ) => void;
  toggleCalendarDayBlock: (apartmentId: string, date: string) => void;
  updateCalendarDay: (
    apartmentId: string,
    date: string,
    patch: { status: 'available' | 'blocked'; customNightlyPaise?: number; note?: string; unitId?: string }
  ) => void;
  updateApartmentRates: (
    apartmentId: string,
    nightlyPaise: number,
    weekendPaise: number,
    cleaningPaise: number,
    minNights: number,
    extra?: {
      securityDepositPaise?: number;
      longStayDiscountPct?: number;
      maxNights?: number;
      instantBook?: boolean;
      checkInTime?: string;
      checkOutTime?: string;
      autoCheckInOut?: boolean;
    }
  ) => void;
  respondToBookingRequest: (bookingId: string, decision: 'accept' | 'decline') => void;
  assignUnitToBooking: (bookingId: string, unitId: string) => void;
  updateBookingRoomKey: (
    bookingId: string,
    patch: { roomAccessCode?: string; keyShareStatus?: 'locked' | 'unlocked'; regenerate?: boolean }
  ) => void;
  shareRoomKeyWithGuest: (bookingId: string) => void;
  toggleBookingAutoLifecycle: (bookingId: string) => void;
  updateHostBookingDetails: (
    bookingId: string,
    patch: {
      guestName?: string;
      guestPhone?: string;
      guestEmail?: string;
      checkInDate?: string;
      checkOutDate?: string;
      adults?: number;
      children?: number;
      specialRequests?: string;
      hostNotes?: string;
      grossAmountPaise?: number;
    }
  ) => void;
  verifyCheckIn: (
    bookingId: string,
    source?: 'host_manual' | 'guest_self' | 'auto_schedule'
  ) => void;
  verifyCheckOut: (
    bookingId: string,
    source?: 'host_manual' | 'guest_self' | 'auto_schedule'
  ) => void;
  markNoShow: (bookingId: string) => void;
  createOfflineWalkInBooking: (input: {
    apartmentId: string;
    unitId?: string;
    guestName: string;
    guestPhone: string;
    guestEmail?: string;
    checkInDate: string;
    checkOutDate: string;
    adults?: number;
    grossAmountPaise: number;
    hostNotes?: string;
    method?: 'UPI' | 'Card' | 'Offline';
  }) => BookingRecord;
  advanceDemoSettlementClock8h: (bookingId: string) => void;
  replyToReview: (reviewId: string, reply: string) => void;
  reportReview: (reviewId: string, reason?: string) => void;
  moderateReviewByAdmin: (
    reviewId: string,
    patch: {
      hiddenByAdmin?: boolean;
      reported?: boolean;
      adminNote?: string;
      rating?: number;
      comment?: string;
      categories?: ReviewCategoryRatings;
    }
  ) => void;

  // Shared messaging, templates & reminders
  addQuickReplyTemplate: (title: string, body: string, category?: QuickReplyTemplate['category']) => void;
  updateQuickReplyTemplate: (id: string, title: string, body: string) => void;
  deleteQuickReplyTemplate: (id: string) => void;
  sendHostReachOut: (bookingId: string, title: string, message: string, alsoMessageChat?: boolean) => void;
  triggerDemoReminder: (
    recipientRole: 'guest' | 'host',
    preset: 'checkin' | 'checkout' | 'payout_8h' | 'request'
  ) => void;
  sendMessage: (
    conversationId: string,
    text: string,
    attachmentLabel?: string,
    explicitRole?: 'guest' | 'host'
  ) => { ok: boolean; error?: string };
  startConversationWithHost: (apartmentId: string) => Promise<string>;
  startConversationForBooking: (bookingId: string) => Promise<string>;
  markConversationRead: (conversationId: string, explicitRole?: 'guest' | 'host') => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: (role: 'guest' | 'host') => void;
  clearNotification: (notificationId: string) => void;
  clearAllNotifications: (role: 'guest' | 'host') => void;
  notifyOwnerOfGuestInterest: (params: {
    type: 'view' | 'search';
    apartmentId: string;
    query?: string;
  }) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [appMode, setAppMode] = useState<'demo' | 'live'>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? 'demo' : 'live'
  );
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('guest');
  const [apartments, setApartments] = useState<ApartmentListing[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? INITIAL_APARTMENTS : []
  );
  const [bookings, setBookings] = useState<BookingRecord[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? INITIAL_BOOKINGS : []
  );
  const [payments, setPayments] = useState<PaymentTransaction[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? INITIAL_PAYMENTS : []
  );
  const [reviews, setReviews] = useState<ReviewItem[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? INITIAL_REVIEWS : []
  );
  const [conversations, setConversations] = useState<ConversationThread[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? INITIAL_CONVERSATIONS : []
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? INITIAL_NOTIFICATIONS : []
  );
  const [collections, setCollections] = useState<SavedCollection[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? INITIAL_COLLECTIONS : []
  );
  const [savedIds, setSavedIds] = useState<string[]>(
    process.env.EXPO_PUBLIC_APP_MODE === 'demo' ? ['apt_01', 'apt_03', 'apt_06'] : []
  );
  const [quickTemplates, setQuickTemplates] = useState<QuickReplyTemplate[]>(INITIAL_QUICK_TEMPLATES);
  const [zeroCommissionDemo, setZeroCommissionDemo] = useState<boolean>(false);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean>(false);
  const [activeToast, setActiveToast] = useState<ToastMessage | null>(null);
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [pushPermissionStatus, setPushPermissionStatus] = useState<PushPermissionState>('unavailable');
  const [isLoadingApartments, setIsLoadingApartments] = useState<boolean>(
    process.env.EXPO_PUBLIC_APP_MODE !== 'demo'
  );
  const [isAuthHydrating, setIsAuthHydrating] = useState<boolean>(
    process.env.EXPO_PUBLIC_APP_MODE !== 'demo'
  );
  const [liveApiConnected, setLiveApiConnected] = useState<boolean>(false);
  const interestCooldownRef = useRef<Record<string, number>>({});

  const mapApiApartmentToListing = (a: Record<string, any>): ApartmentListing => {
    const ownerName =
      a.hostUserId?.name ||
      a.hostProfileId?.businessName ||
      'Verified Bistro & Bed Owner';
    const initials = String(ownerName)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0]?.toUpperCase() || '')
      .join('') || 'BB';
    const inferred = inferCoordinatesFromAddress(a.address, a.neighborhood, a.city);

    const rawAvail: Array<Record<string, any>> = Array.isArray(a.availabilityDays)
      ? a.availabilityDays
      : [];
    const unitAvailMap: Record<string, Record<string, { date: string; status: 'booked' | 'blocked'; note?: string }>> = {};
    for (const day of rawAvail) {
      const uid = String(day.unitId || '');
      if (!uid || !day.date) continue;
      if (!unitAvailMap[uid]) unitAvailMap[uid] = {};
      unitAvailMap[uid][day.date] = {
        date: day.date,
        status: day.state === 'blocked' ? 'blocked' : 'booked',
        note: day.note,
      };
    }

    const units = (a.units || []).map((u: Record<string, any>) => ({
      id: String(u._id),
      apartmentId: String(a._id),
      unitCode: u.unitCode,
      floor: u.floor || '1st Floor',
      unitLabel: u.unitLabel,
      nightlyRatePaise: u.nightlyRatePaise,
      photos: Array.isArray(u.photos) ? u.photos : undefined,
      checkInGuide: u.checkInGuide,
      calendarOverrides: unitAvailMap[String(u._id)] || {},
      status: u.status || 'active',
    }));

    const calendarOverrides: Record<string, { date: string; status: 'booked' | 'blocked'; note?: string }> = {};
    const activeUnits = units.filter((u: { status: string }) => u.status === 'active');
    const allDates = Array.from(new Set(rawAvail.map((d) => String(d.date)).filter(Boolean)));
    for (const d of allDates) {
      const allActiveBusy =
        activeUnits.length > 0 &&
        activeUnits.every((u: { calendarOverrides?: Record<string, unknown> }) => Boolean(u.calendarOverrides?.[d]));
      if (allActiveBusy) {
        const sample = rawAvail.find((r) => String(r.date) === d);
        calendarOverrides[d] = {
          date: d,
          status: sample?.state === 'blocked' ? 'blocked' : 'booked',
          note: sample?.note,
        };
      }
    }

    return {
      id: String(a._id),
      hostId: String(a.hostProfileId?._id || a.hostProfileId || 'host_01'),
      hostName: ownerName,
      hostInitials: initials,
      hostPhone: a.hostUserId?.phone,
      hostRating: Number(a.hostProfileId?.rating || a.rating || 4.9),
      title: a.title,
      subtitle: a.subtitle || '',
      category: a.category || 'Serviced Loft',
      city: a.city || 'Bengaluru',
      neighborhood: a.neighborhood || '',
      address: a.address || '',
      mapCoords: {
        xPercent: inferred.xPercent,
        yPercent: inferred.yPercent,
        lat: a.location?.lat || inferred.lat,
        lng: a.location?.lng || inferred.lng,
      },
      buildingName: a.buildingName || 'Bistro & Bed Suites',
      unitCategoryLabel: a.unitCategoryLabel || 'Apartment',
      nightlyRatePaise: Number(a.nightlyRatePaise || 450000),
      weekendRatePaise: Number(a.weekendRatePaise || a.nightlyRatePaise || 500000),
      cleaningFeePaise: Number(a.cleaningFeePaise || 0),
      securityDepositPaise: Number(a.securityDepositPaise || 0),
      longStayDiscountPct: Number(a.longStayDiscountPct || 0),
      minNights: Number(a.minNights || 1),
      maxNights: Number(a.maxNights || 30),
      advanceNoticeDays: Number(a.advanceNoticeDays || 0),
      instantBook: Boolean(a.instantBook),
      maxGuests: Number(a.maxGuests || 2),
      bedrooms: Number(a.bedrooms || 1),
      bathrooms: Number(a.bathrooms || 1),
      rooms: Number(a.rooms || 2),
      rating: Number(a.rating || 4.9),
      reviewCount: Number(a.reviewCount || 0),
      cancellationPolicy: a.cancellationPolicy || 'Flexible',
      checkInTime: a.checkInTime || '14:00',
      checkOutTime: a.checkOutTime || '11:00',
      description: a.description || '',
      amenities: Array.isArray(a.amenities) ? a.amenities : [],
      houseRules: Array.isArray(a.houseRules) ? a.houseRules : [],
      checkInGuide: a.checkInGuide || {
        accessCode: '1234#',
        wifiName: 'BistroBed_WiFi',
        wifiPassword: 'Welcome2026',
        arrivalNotes: 'Check-in details provided.',
      },
      galleryImages: Array.isArray(a.galleryImages) ? a.galleryImages : [],
      featured: Boolean(a.featured),
      offerBadge: a.offerBadge,
      status: a.status || 'published',
      units,
      calendarOverrides,
    };
  };

  const mapApiBookingToRecord = (
    b: Record<string, any>,
    aptFallback?: ApartmentListing
  ): BookingRecord => {
    const aptObj = typeof b.apartmentId === 'object' && b.apartmentId ? b.apartmentId : null;
    const aptId = String(aptObj?._id || b.apartmentId);
    const matchedApt = aptFallback || apartments.find((a) => a.id === aptId);
    const guideCode = aptObj?.checkInGuide?.accessCode || matchedApt?.checkInGuide?.accessCode;
    return {
      id: String(b._id),
      reference: b.reference,
      apartmentId: aptId,
      apartmentTitle: aptObj?.title || matchedApt?.title || 'Bistro & Bed Stay',
      apartmentCity: aptObj?.city || matchedApt?.city || 'Bengaluru',
      apartmentImage:
        aptObj?.galleryImages?.[0] ||
        matchedApt?.galleryImages?.[0] ||
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
      unitId: b.unitId ? String(b.unitId) : undefined,
      unitCode: b.unitCode,
      guestId: String(b.guestUserId?._id || b.guestUserId),
      guestName: b.guestSnapshot?.name || currentUser?.name || 'Guest',
      guestEmail: b.guestSnapshot?.email || currentUser?.email || '',
      guestPhone: b.guestSnapshot?.phone || currentUser?.phone || '+91 98450 11223',
      guestCity: currentUser?.city || 'Bengaluru',
      guestKyc: currentUser?.kycVerification,
      hostId: String(b.hostProfileId || matchedApt?.hostId || b.hostUserId),
      hostName: matchedApt?.hostName || 'Verified Owner',
      checkInDate: b.checkInDate,
      checkOutDate: b.checkOutDate,
      nights: b.nights || 1,
      adults: b.adults || 1,
      children: b.children || 0,
      specialRequests: b.specialRequests,
      promoCode: b.promoCode,
      bookingMode: b.bookingMode || 'instant',
      status: b.status,
      paymentStatus: b.paymentStatus,
      refundStatus: b.refundStatus || 'none',
      settlementStatus: b.settlementStatus || 'held',
      grossAmountPaise: b.grossAmountPaise,
      nightlySubtotalPaise: b.nightlySubtotalPaise || b.grossAmountPaise,
      cleaningFeePaise: b.cleaningFeePaise || 0,
      discountPaise: b.discountPaise || 0,
      guestServiceFeePaise: b.guestServiceFeePaise || 0,
      commissionPaise: b.commissionPaise || 0,
      gatewayFeePaise: b.gatewayFeePaise || 0,
      hostPayablePaise: b.hostPayablePaise || 0,
      refundAmountPaise: b.refundAmountPaise || 0,
      cancellationPolicySnapshot: b.cancellationPolicySnapshot || 'Flexible',
      roomAccessCode: b.paymentStatus === 'captured' ? guideCode || '4829#' : undefined,
      keyShareStatus: b.paymentStatus === 'captured' ? 'unlocked' : 'locked',
      checkInVerifiedAt: b.checkInVerifiedAt,
      checkOutVerifiedAt: b.checkOutVerifiedAt,
      checkInSource: b.checkInSource,
      checkOutSource: b.checkOutSource,
      arrivalPhotoUrl: b.arrivalPhotoUrl,
      settlementEligibleAt: b.settlementEligibleAt,
      settledAt: b.settledAt,
      createdAt: b.createdAt,
      reviewed: Boolean(b.reviewed),
    };
  };

  const mapApiReviewToItem = (r: Record<string, any>): ReviewItem => {
    const gName = r.guestName || 'Guest';
    const gInitials = String(gName)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s: string) => s[0]?.toUpperCase() || '')
      .join('') || 'G';
    return {
      id: String(r._id),
      apartmentId: String(r.apartmentId),
      bookingId: String(r.bookingId),
      guestId: String(r.guestUserId),
      guestName: gName,
      guestInitials: gInitials,
      rating: Number(r.rating || 5),
      categories: r.categories,
      comment: r.comment || '',
      photos: Array.isArray(r.photos) ? r.photos : undefined,
      hostReply: r.hostReply,
      reported: Boolean(r.reported),
      reportReason: r.reportReason,
      createdAt: r.createdAt ? String(r.createdAt).slice(0, 10) : new Date().toISOString().slice(0, 10),
      updatedAt: r.updatedAt && r.updatedAt !== r.createdAt ? String(r.updatedAt).slice(0, 10) : undefined,
    };
  };

  const mapApiConversationToThread = (c: Record<string, any>): ConversationThread => {
    const aptObj = typeof c.apartmentId === 'object' && c.apartmentId ? c.apartmentId : null;
    const guestObj = typeof c.guestUserId === 'object' && c.guestUserId ? c.guestUserId : null;
    const hostObj = typeof c.hostUserId === 'object' && c.hostUserId ? c.hostUserId : null;
    const gName = guestObj?.name || currentUser?.name || 'Guest';
    const hName = hostObj?.name || 'Property Owner';
    return {
      id: String(c._id),
      bookingReference: c.bookingReference,
      apartmentId: String(aptObj?._id || c.apartmentId),
      apartmentTitle: aptObj?.title || 'Bistro & Bed Stay',
      guestId: String(guestObj?._id || c.guestUserId),
      guestName: gName,
      hostId: String(hostObj?._id || c.hostUserId),
      hostName: hName,
      unreadForGuest: Number(c.unreadForGuest || 0),
      unreadForHost: Number(c.unreadForHost || 0),
      lastMessageAt: c.lastMessageAt || new Date().toISOString(),
      messages: Array.isArray(c.messages)
        ? c.messages.map((m: Record<string, any>) => ({
            id: String(m._id),
            conversationId: String(m.conversationId || c._id),
            senderRole: m.senderRole || 'guest',
            senderName: m.senderRole === 'host' ? hName : gName,
            text: m.text || '',
            attachmentLabel: m.attachmentUrl,
            createdAt: m.createdAt || new Date().toISOString(),
            read: Boolean(m.read),
          }))
        : [],
    };
  };

  const requireAccountForActivity = (actionLabel?: string, redirectPath?: string): boolean => {
    if (currentUser) return true;
    showToast(
      'Create Account or Sign In',
      `Please register or log in first to ${actionLabel || 'perform this action'}.`,
      'warning'
    );
    router.push({
      pathname: '/(auth)/login',
      params: {
        tab: 'signup',
        ...(redirectPath ? { redirect: redirectPath } : {}),
      },
    });
    return false;
  };

  const triggerMobileBrowserPush = (title: string, body: string) => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (window.Notification.permission === 'granted') {
          new window.Notification(title, { body });
        }
      }
    } catch {
      // Ignore if browser notifications are restricted
    }
  };

  const showToast = (
    title: string,
    message: string,
    tone: ToastMessage['tone'] = 'success',
    deepLink?: string
  ) => {
    setActiveToast({
      id: `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      message,
      tone,
      deepLink,
    });
  };

  const dismissToast = () => setActiveToast(null);

  const completeOnboarding = () => setHasSeenOnboarding(true);
  const replayOnboarding = () => setHasSeenOnboarding(false);

  const scheduleBackgroundTestNotification = (recipientRole?: 'guest' | 'host') => {
    const role: 'guest' | 'host' = recipientRole || (activeRole === 'host' ? 'host' : 'guest');
    showToast(
      'Background Push Scheduled',
      'Simulating mobile OS background notification in 2.5 seconds...',
      'info'
    );
    setTimeout(() => {
      const sample = bookings[0];
      const title =
        role === 'host'
          ? `Owner Push • ${sample?.reference || 'RV-2026'}`
          : `Guest Push • ${sample?.apartmentTitle || 'Bistro & Bed Stay'}`;
      const body =
        role === 'host'
          ? `Reminder: ${sample?.guestName || 'Guest'} check-in / 8h Admin Escrow status update ready.`
          : `Reminder: Your check-in guide & door code are ready. Payment protected in Admin Escrow.`;
      const deepLink =
        role === 'host'
          ? sample
            ? `/(host)/booking/${sample.id}`
            : '/(host)/notifications'
          : sample
          ? `/(guest)/booking/${sample.id}`
          : '/(guest)/notifications';

      setNotifications((prev) => [
        {
          id: `notif_bg_${Date.now()}`,
          recipientRole: role,
          category: 'reminder',
          title,
          body,
          createdAt: 'Just now (Background Push)',
          read: false,
          deepLink,
        },
        ...prev,
      ]);

      showToast(title, body, 'warning', deepLink);

      void scheduleLocalOsNotification({
        title,
        body,
        deepLink,
        channelId: role === 'host' ? 'bookings' : 'default',
      });

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(title, { body });
        } catch {
          // Ignore browser Notification restrictions
        }
      }
    }, 2500);
    if (Platform.OS !== 'web') {
      const sample = bookings[0];
      const deepLink =
        role === 'host'
          ? sample
            ? `/(host)/booking/${sample.id}`
            : '/(host)/notifications'
          : sample
          ? `/(guest)/booking/${sample.id}`
          : '/(guest)/notifications';
      void scheduleLocalOsNotification({
        title:
          role === 'host'
            ? `Owner Alert • ${sample?.reference || 'Bistro & Bed'}`
            : `Guest Stay Alert • ${sample?.apartmentTitle || 'Bistro & Bed'}`,
        body:
          role === 'host'
            ? 'Background notification check: Owner stay & payout updates work even when minimized.'
            : 'Background notification check: Your booking & chat updates work even when closed.',
        deepLink,
        delaySeconds: 3,
        channelId: 'bookings',
      });
    }
  };

  const enableBackgroundPushNotifications = async (): Promise<PushPermissionState> => {
    const res = await registerForExpoPushTokenAsync();
    setPushPermissionStatus(res.status);
    if (res.token) {
      setExpoPushToken(res.token);
      if (appMode === 'live' && currentUser && !currentUser.isDemo) {
        void roamverlyApi.registerPushToken(res.token, res.platform).catch(() => undefined);
      }
    }
    return res.status;
  };

  const refreshLiveApartments = async (params?: {
    city?: string;
    category?: string;
    q?: string;
    guests?: number;
    rooms?: number;
    maxPricePaise?: number;
    instantBook?: boolean;
    checkInDate?: string;
    checkOutDate?: string;
  }) => {
    if (appMode !== 'live') {
      setApartments(INITIAL_APARTMENTS);
      setIsLoadingApartments(false);
      return;
    }
    setIsLoadingApartments(true);
    try {
      const hasFilters = Boolean(
        params?.city ||
          params?.category ||
          params?.q ||
          params?.guests ||
          params?.rooms ||
          params?.maxPricePaise ||
          params?.instantBook ||
          (params?.checkInDate && params?.checkOutDate)
      );
      const aptRes = hasFilters
        ? await roamverlyApi.searchApartments({
            ...(params?.city ? { city: params.city } : {}),
            ...(params?.category ? { category: params.category } : {}),
            ...(params?.q ? { q: params.q } : {}),
            ...(params?.guests ? { guests: params.guests } : {}),
            ...(params?.rooms ? { rooms: params.rooms } : {}),
            ...(params?.maxPricePaise ? { maxPricePaise: params.maxPricePaise } : {}),
            ...(params?.instantBook ? { instantBook: true } : {}),
            ...(params?.checkInDate && params?.checkOutDate
              ? { checkInDate: params.checkInDate, checkOutDate: params.checkOutDate }
              : {}),
          })
        : await roamverlyApi.getApartments();
      const apiApartments = aptRes.data?.items || [];
      setApartments(apiApartments.map(mapApiApartmentToListing));
      setLiveApiConnected(true);
    } catch {
      setLiveApiConnected(false);
      setApartments((prev) => (prev.length > 0 ? prev : INITIAL_APARTMENTS));
    } finally {
      setIsLoadingApartments(false);
    }
  };

  const fetchApartmentDetailsLive = async (apartmentId: string) => {
    if (appMode !== 'live' || !/^[a-f\d]{24}$/i.test(apartmentId)) return;
    try {
      const { data } = await roamverlyApi.getApartmentDetails(apartmentId);
      if (data?.apartment) {
        const mappedApt = mapApiApartmentToListing(data.apartment);
        setApartments((prev) => {
          const exists = prev.some((a) => a.id === mappedApt.id);
          return exists ? prev.map((a) => (a.id === mappedApt.id ? mappedApt : a)) : [mappedApt, ...prev];
        });
      }
      if (Array.isArray(data?.reviews)) {
        const mappedReviews = data.reviews.map(mapApiReviewToItem);
        setReviews((prev) => {
          const other = prev.filter((r) => r.apartmentId !== apartmentId);
          return [...mappedReviews, ...other];
        });
      }
    } catch {
      // Ignore if offline or deleted
    }
  };

  const fetchConversationMessagesLive = async (
    conversationId: string
  ): Promise<{ canViewPhone: boolean; counterpartyPhone?: string } | null> => {
    if (appMode !== 'live' || !/^[a-f\d]{24}$/i.test(conversationId)) return null;
    try {
      const { data } = await roamverlyApi.getMessages(conversationId);
      if (data?.conversation && Array.isArray(data?.messages)) {
        const mapped = mapApiConversationToThread({
          ...data.conversation,
          messages: data.messages,
        });
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === mapped.id);
          return exists ? prev.map((c) => (c.id === mapped.id ? mapped : c)) : [mapped, ...prev];
        });
      }
      return data?.privacy || null;
    } catch {
      return null;
    }
  };

  const syncLiveData = async (roleOverride?: UserRole) => {
    const role = roleOverride || activeRole;
    try {
      await refreshLiveApartments();

      const token = await getStoredAccessToken();
      if (!token) return;

      const [wishlistRes, notifRes, convRes] = await Promise.all([
        roamverlyApi.getWishlists().catch(() => null),
        roamverlyApi.getNotifications().catch(() => null),
        roamverlyApi.getConversations().catch(() => null),
      ]);
      if (wishlistRes?.data?.savedApartmentIds) {
        setSavedIds(wishlistRes.data.savedApartmentIds.map((id: unknown) => String(id)));
      }
      if (Array.isArray(wishlistRes?.data?.collections)) {
        setCollections(
          wishlistRes.data.collections.map((c: Record<string, any>) => ({
            id: String(c._id || c.name),
            name: String(c.name || 'Saved'),
            apartmentIds: Array.isArray(c.apartmentIds)
              ? c.apartmentIds.map((id: unknown) => String(id))
              : [],
          }))
        );
      }
      if (Array.isArray(notifRes?.data?.items)) {
        setNotifications(
          notifRes.data.items.map((n: Record<string, any>) => ({
            id: String(n._id),
            recipientRole: n.recipientRole || 'guest',
            category: n.category || 'booking',
            title: n.title || 'Notification',
            body: n.body || '',
            createdAt: n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : 'Recent',
            read: Boolean(n.read),
            deepLink: n.deepLink || '/(guest)/explore',
          }))
        );
      }
      if (Array.isArray(convRes?.data?.items)) {
        setConversations(convRes.data.items.map(mapApiConversationToThread));
      }

      if (role === 'guest') {
        const [bkgRes, payHistRes, myRevRes] = await Promise.all([
          roamverlyApi.getGuestBookings().catch(() => null),
          roamverlyApi.getGuestPaymentsHistory().catch(() => null),
          roamverlyApi.getMyReviews().catch(() => null),
        ]);
        if (Array.isArray(bkgRes?.data?.items)) {
          setBookings(bkgRes.data.items.map((b: Record<string, any>) => mapApiBookingToRecord(b)));
        }
        if (Array.isArray(payHistRes?.data?.items)) {
          setPayments(
            payHistRes.data.items.map((p: Record<string, any>) => ({
              id: String(p._id),
              bookingId: String(p.bookingId),
              bookingReference: p.bookingReference,
              guestId: String(p.guestUserId),
              guestName: currentUser?.name || 'Guest',
              hostId: String(p.hostUserId),
              hostName: 'Verified Owner',
              method: p.method || 'UPI',
              status: p.status,
              grossAmountPaise: p.grossAmountPaise,
              commissionPaise: p.commissionPaise || 0,
              gatewayFeePaise: p.gatewayFeePaise || 0,
              hostPayablePaise: p.hostPayablePaise || 0,
              refundAmountPaise: p.refundAmountPaise || 0,
              refundStatus: p.refundStatus || 'none',
              settlementStatus: p.settlementStatus || 'held',
              releaseEligibilityLabel:
                p.settlementStatus === 'settled' ? 'Settled' : 'Held • Checkout + 8h',
              providerOrderId: p.providerOrderId,
              providerPaymentId: p.providerPaymentId || '',
              providerRefundId: p.providerRefundId,
              createdAt: p.createdAt,
              isDemo: Boolean(p.isDemo),
            }))
          );
        }
        if (Array.isArray(myRevRes?.data?.items)) {
          const myReviews = myRevRes.data.items.map(mapApiReviewToItem);
          setReviews((prev) => {
            const myIds = new Set(myReviews.map((r: ReviewItem) => r.id));
            return [...myReviews, ...prev.filter((r) => !myIds.has(r.id))];
          });
        }
      }

      if (role === 'admin') {
        const payRes = await roamverlyApi.getAdminPaymentsList();
        const items = payRes.data?.items || [];
        setPayments(
          items.map((p: Record<string, any>) => ({
            id: String(p._id),
            bookingId: String(p.bookingId),
            bookingReference: p.bookingReference,
            guestId: String(p.guestUserId?._id || p.guestUserId),
            guestName: p.guestUserId?.name || 'Guest',
            hostId: String(p.hostUserId?._id || p.hostUserId),
            hostName: p.hostUserId?.name || 'Host',
            method: p.method || 'UPI',
            status: p.status,
            grossAmountPaise: p.grossAmountPaise,
            commissionPaise: p.commissionPaise,
            gatewayFeePaise: p.gatewayFeePaise || 0,
            hostPayablePaise: p.hostPayablePaise,
            refundAmountPaise: p.refundAmountPaise || 0,
            refundStatus: p.refundStatus || 'none',
            settlementStatus: p.settlementStatus || 'held',
            releaseEligibilityLabel:
              p.settlementStatus === 'settled' ? 'Settled' : 'Held • Checkout + 8h',
            providerOrderId: p.providerOrderId,
            providerPaymentId: p.providerPaymentId || '',
            providerTransferId: p.providerTransferId,
            providerRefundId: p.providerRefundId,
            createdAt: p.createdAt,
            isDemo: Boolean(p.isDemo),
          }))
        );
      }
    } catch {
      // Keep local view state if offline/unreachable
    }
  };

  useEffect(() => {
    return subscribePushNotificationTaps((deepLink) => {
      try {
        router.push(deepLink as never);
      } catch {
        // Ignore invalid deep link
      }
    });
  }, []);

  useEffect(() => {
    if (!currentUser || appMode !== 'live' || currentUser.isDemo || currentUser.pushOptIn === false) {
      return;
    }
    let active = true;
    void registerForExpoPushTokenAsync().then((res) => {
      if (!active) return;
      setPushPermissionStatus(res.status);
      if (res.token) {
        setExpoPushToken(res.token);
        void roamverlyApi.registerPushToken(res.token, res.platform).catch(() => undefined);
      }
    });
    return () => {
      active = false;
    };
  }, [appMode, currentUser?.id, currentUser?.pushOptIn]);

  useEffect(() => {
    conversations.forEach((c) => {
      if (/^[a-f\d]{24}$/i.test(c.id)) {
        joinConversationRoom(c.id);
      }
    });
  }, [conversations.length]);

  useEffect(() => {
    if (appMode !== 'live' || !currentUser) {
      disconnectRoamverlySocket();
      return;
    }

    let mounted = true;
    (async () => {
      const token = await getStoredAccessToken();
      if (!token || !mounted) return;
      const sock = connectRoamverlySocket(token);
      conversations.forEach((c) => joinConversationRoom(c.id));

      const handleIncomingNotif = (
        incoming: Record<string, any>,
        defaultRole: 'guest' | 'host'
      ) => {
        const notifId = String(incoming._id || `notif_sock_${Date.now()}`);
        const role: 'guest' | 'host' =
          incoming.recipientRole === 'host' || defaultRole === 'host' ? 'host' : 'guest';
        const mapped: NotificationItem = {
          id: notifId,
          recipientRole: role,
          category: incoming.category || 'booking',
          title: incoming.title || 'New Alert',
          body: incoming.body || 'You have a new update.',
          createdAt: 'Just now',
          read: false,
          deepLink:
            incoming.deepLink ||
            (role === 'host' ? '/(host)/notifications' : '/(guest)/notifications'),
        };
        setNotifications((prev) => {
          if (prev.some((n) => n.id === notifId)) return prev;
          return [mapped, ...prev];
        });
        showToast(mapped.title, mapped.body, 'info', mapped.deepLink);
        triggerMobileBrowserPush(mapped.title, mapped.body);
      };

      sock.off('owner:notification');
      sock.off('notification:new');
      sock.off('chat:message');
      sock.on('connect', () => {
        conversations.forEach((c) => joinConversationRoom(c.id));
      });
      sock.on('owner:notification', (incoming: Record<string, any>) => {
        handleIncomingNotif(incoming, 'host');
      });
      sock.on('notification:new', (incoming: Record<string, any>) => {
        handleIncomingNotif(incoming, activeRole === 'host' ? 'host' : 'guest');
      });
      sock.on('chat:message', (incoming: Record<string, any>) => {
        const convId = String(incoming.conversationId || '');
        if (!convId) return;
        const msgId = String(incoming._id || Date.now());
        setConversations((prev) => {
          const existsConv = prev.some((c) => c.id === convId);
          if (!existsConv) {
            void roamverlyApi.getConversations().then((res) => {
              if (Array.isArray(res?.data?.items)) {
                setConversations(res.data.items.map(mapApiConversationToThread));
              }
            }).catch(() => undefined);
            return prev;
          }
          return prev.map((c) => {
            if (c.id !== convId) return c;
            if (c.messages.some((m) => m.id === msgId)) return c;
            const senderRole: 'guest' | 'host' =
              incoming.senderRole === 'host' ? 'host' : 'guest';
            return {
              ...c,
              lastMessageAt: incoming.createdAt || new Date().toISOString(),
              unreadForGuest: senderRole === 'host' ? c.unreadForGuest + 1 : c.unreadForGuest,
              unreadForHost: senderRole === 'guest' ? c.unreadForHost + 1 : c.unreadForHost,
              messages: [
                ...c.messages,
                {
                  id: msgId,
                  conversationId: convId,
                  senderRole,
                  senderName: senderRole === 'host' ? c.hostName : c.guestName,
                  text: incoming.text || '',
                  attachmentLabel: incoming.attachmentUrl,
                  createdAt: incoming.createdAt || new Date().toISOString(),
                  read: false,
                },
              ],
            };
          });
        });
      });
    })();

    return () => {
      mounted = false;
    };
  }, [appMode, currentUser]);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      if (appMode !== 'live') {
        setApartments(INITIAL_APARTMENTS);
        setIsLoadingApartments(false);
        setIsAuthHydrating(false);
        return;
      }

      await refreshLiveApartments();
      try {
        const token = await getStoredAccessToken();
        if (token && active) {
          const { data } = await roamverlyApi.getMe();
          const u = data?.user;
          if (u && active) {
            const initials =
              String(u.name || 'BB')
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((s: string) => s[0]?.toUpperCase() || '')
                .join('') || 'BB';
            setCurrentUser({
              id: String(u._id || u.id),
              name: u.name,
              email: u.email,
              phone: u.phone || '+91 98000 12345',
              city: u.city || 'Bengaluru',
              avatarUrl: u.avatarUrl || '',
              avatarColor: '#0B0D11',
              initials,
              roles: u.roles || ['guest'],
              isDemo: false,
              marketingOptIn: u.marketingOptIn ?? true,
              pushOptIn: u.pushOptIn ?? true,
              kycVerification: u.kycVerification,
              hostProfile: (data?.hostProfile || u.hostProfile)
                ? (() => {
                    const hp = data?.hostProfile || u.hostProfile;
                    return {
                      id: String(hp._id || hp.id),
                      businessName: hp.businessName,
                      bio: hp.bio || '',
                      address: hp.address,
                      contactPhone: hp.contactPhone,
                      contactEmail: u.email,
                      verificationStatus: hp.verificationStatus || 'verified',
                      payoutBankLabel: hp.payoutBankLabel || '',
                      routeAccountId: hp.routeAccountId || '',
                      payoutReady: Boolean(hp.payoutReady),
                      rating: hp.rating || 4.9,
                      reviewCount: hp.reviewCount || 0,
                      responseRate: hp.responseRate || 98,
                      joinedYear: hp.joinedYear || 2026,
                    };
                  })()
                : undefined,
            });
            const restoredRole: UserRole = u.roles?.includes('admin')
              ? 'admin'
              : u.roles?.includes('host')
              ? 'host'
              : 'guest';
            setActiveRole(restoredRole);
            setHasSeenOnboarding(true);
            await syncLiveData(restoredRole);
          }
        }
      } catch {
        await clearAuthTokens();
      } finally {
        if (active) setIsAuthHydrating(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [appMode]);

  const requestOtpLive = async (email: string) => {
    const { data } = await roamverlyApi.requestEmailOtp(email);
    return { devOtpHint: data?.devOtpHint, accountExists: Boolean(data?.accountExists) };
  };

  const verifyOtpLive = async (
    email: string,
    code: string,
    extra?: {
      name?: string;
      city?: string;
      phone?: string;
      avatarUrl?: string;
      kycVerification?: KycVerificationInfo;
    }
  ): Promise<UserRole> => {
    const { data } = await roamverlyApi.verifyEmailOtp({
      email,
      code,
      name: extra?.name,
      city: extra?.city,
      phone: extra?.phone,
      avatarUrl: extra?.avatarUrl,
      kycVerification: extra?.kycVerification as Record<string, unknown> | undefined,
    });
    await saveAuthTokens(data.accessToken, data.refreshToken);
    const u = data.user;
    const initials = String(u.name || 'RV')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s: string) => s[0].toUpperCase())
      .join('');
    setCurrentUser({
      id: String(u.id),
      name: u.name,
      email: u.email,
      phone: u.phone || extra?.phone || '+91 98000 12345',
      city: u.city || extra?.city || 'Bengaluru',
      avatarUrl: u.avatarUrl || extra?.avatarUrl || '',
      avatarColor: '#14213D',
      initials,
      roles: u.roles || ['guest'],
      isDemo: false,
      marketingOptIn: u.marketingOptIn ?? true,
      pushOptIn: u.pushOptIn ?? true,
      kycVerification: u.kycVerification || extra?.kycVerification,
      hostProfile: u.hostProfile
        ? {
            id: String(u.hostProfile._id || u.hostProfile.id),
            businessName: u.hostProfile.businessName,
            bio: u.hostProfile.bio || '',
            address: u.hostProfile.address,
            contactPhone: u.hostProfile.contactPhone,
            contactEmail: u.email,
            verificationStatus: u.hostProfile.verificationStatus || 'verified',
            payoutBankLabel: u.hostProfile.payoutBankLabel || '',
            routeAccountId: u.hostProfile.routeAccountId || '',
            payoutReady: Boolean(u.hostProfile.payoutReady),
            rating: u.hostProfile.rating || 4.9,
            reviewCount: u.hostProfile.reviewCount || 0,
            responseRate: 98,
            joinedYear: 2026,
          }
        : undefined,
    });
    const nextRole: UserRole = u.roles?.includes('host') ? 'host' : 'guest';
    setActiveRole(nextRole);
    setHasSeenOnboarding(true);
    await syncLiveData(nextRole);
    return nextRole;
  };

  const loginAdminLive = async (email: string, password: string) => {
    const { data } = await roamverlyApi.adminLogin(email, password);
    await saveAuthTokens(data.accessToken, data.refreshToken);
    const u = data.user;
    setCurrentUser({
      id: String(u.id),
      name: u.name,
      email: u.email,
      phone: '',
      city: 'Bengaluru',
      avatarColor: '#182230',
      initials: 'FV',
      roles: ['admin'],
      isDemo: false,
      marketingOptIn: false,
      pushOptIn: false,
    });
    setActiveRole('admin');
    await syncLiveData('admin');
  };

  const loginAsDemoRole = (role: UserRole) => {
    const template = DEMO_ACCOUNTS[role];
    setApartments(INITIAL_APARTMENTS);
    setBookings(INITIAL_BOOKINGS);
    setPayments(INITIAL_PAYMENTS);
    setSavedIds(['apt_01', 'apt_03', 'apt_06']);
    setIsLoadingApartments(false);
    setCurrentUser({ ...template });
    setActiveRole(role);
    setHasSeenOnboarding(true);
    showToast(
      `Signed in as ${template.name}`,
      `Active Demo Role: ${role.toUpperCase()}`,
      'success'
    );
  };

  const loginWithEmailOtp = (
    email: string,
    name?: string,
    city?: string,
    hostConfig?: HostOnboardingConfig,
    extra?: { phone?: string; avatarUrl?: string; kycVerification?: KycVerificationInfo }
  ) => {
    const cleanName = name?.trim() || email.split('@')[0].replace(/[._]/g, ' ');
    const initials = cleanName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') || 'RV';

    setCurrentUser({
      id: `usr_${Date.now()}`,
      name: cleanName,
      email: email.trim().toLowerCase(),
      phone: extra?.phone?.trim() || '+91 98000 12345',
      city: city?.trim() || 'Bengaluru',
      avatarUrl: extra?.avatarUrl || '',
      avatarColor: '#14213D',
      initials,
      roles: hostConfig ? ['guest', 'host'] : ['guest'],
      isDemo: true,
      marketingOptIn: true,
      pushOptIn: true,
      kycVerification: extra?.kycVerification || {
        idType: 'Aadhaar',
        idNumberMasked: 'XXXX-XXXX-4829',
        documentFileName: 'Aadhaar_KYC_Demo.pdf',
        selfieVerified: true,
        status: 'verified',
        verifiedAt: new Date().toISOString(),
      },
      hostProfile: hostConfig
        ? {
            id: 'host_01',
            businessName: hostConfig.businessName.trim() || `${cleanName} Residences`,
            bio: 'Bistro & Bed Owner offering verified apartments with clear house rules and reliable check-in.',
            address: hostConfig.address.trim() || `${city?.trim() || 'Bengaluru'}, India`,
            verificationStatus: 'verified',
            payoutBankLabel:
              hostConfig.payoutBankLabel.trim() || 'ICICI Bank •••• 1044 (Demo Route)',
            routeAccountId: 'acc_route_demo_new',
            payoutReady: true,
            panNumber: hostConfig.panNumber,
            aadhaarLast4: hostConfig.aadhaarLast4,
            propertyDocName: hostConfig.propertyDocName,
            gstin: hostConfig.gstin,
            ifscCode: hostConfig.ifscCode,
            accountNumberMasked: hostConfig.accountNumberMasked,
            rating: 4.9,
            reviewCount: 0,
            responseRate: 100,
            joinedYear: 2026,
          }
        : undefined,
    });
    setHasSeenOnboarding(true);
    setActiveRole(hostConfig ? 'host' : 'guest');
    showToast(
      hostConfig ? 'Owner Account Verified & Ready' : 'Guest Account Verified',
      hostConfig
        ? `Welcome ${cleanName}! KYC & payout account linked.`
        : `Welcome ${cleanName}! Ready to explore verified stays.`,
      'success'
    );
  };

  const logout = () => {
    const tokenToRemove = expoPushToken;
    if (appMode === 'live') {
      void roamverlyApi
        .logoutSession(tokenToRemove)
        .catch(() => undefined)
        .finally(() => {
          void clearAuthTokens();
        });
      disconnectRoamverlySocket();
      setBookings([]);
      setPayments([]);
      setSavedIds([]);
      setReviews([]);
      setConversations([]);
      setNotifications([]);
      setCollections([]);
    }
    setExpoPushToken(null);
    setCurrentUser(null);
    setActiveRole('guest');
  };

  const deleteAccountLive = async () => {
    if (appMode === 'live' && !currentUser?.isDemo) {
      await roamverlyApi.deleteMe();
    }
    logout();
    showToast('Account Deleted', 'Your account has been deactivated.', 'info');
  };

  const resetDemoData = () => {
    setApartments(INITIAL_APARTMENTS);
    setBookings(INITIAL_BOOKINGS);
    setPayments(INITIAL_PAYMENTS);
    setReviews(INITIAL_REVIEWS);
    setConversations(INITIAL_CONVERSATIONS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setCollections(INITIAL_COLLECTIONS);
    setSavedIds(['apt_01', 'apt_03', 'apt_06']);
    setQuickTemplates(INITIAL_QUICK_TEMPLATES);
    setZeroCommissionDemo(false);
  };

  const switchRole = (role: 'guest' | 'host') => {
    if (!currentUser) return;
    if (role === 'host' && !currentUser.roles.includes('host')) return;
    setActiveRole(role);
    if (role === 'host') {
      const latestGuestAlert = notifications.find(
        (n) =>
          n.recipientRole === 'host' &&
          !n.read &&
          (n.title.includes('Guest Viewing') || n.title.includes('Guest Searched'))
      );
      if (latestGuestAlert) {
        showToast(latestGuestAlert.title, latestGuestAlert.body, 'info', latestGuestAlert.deepLink);
      }
    }
  };

  const becomeHost = async (
    businessName: string,
    address: string,
    payoutBankLabel: string,
    kyc?: Omit<HostOnboardingConfig, 'businessName' | 'address' | 'payoutBankLabel'>,
    options?: {
      bio?: string;
      contactPhone?: string;
      kycVerification?: KycVerificationInfo;
      firstListing?: Partial<ApartmentListing> & { unitCount?: number };
    }
  ): Promise<boolean> => {
    const resolvedHostId = currentUser?.hostProfile?.id || `host_${currentUser?.id || Date.now()}`;
    const resolvedHostName = currentUser?.name || 'Bistro & Bed Owner';
    const resolvedInitials = currentUser?.initials || 'BB';
    const resolvedPhone = options?.contactPhone?.trim() || currentUser?.phone || '+91 98450 11223';

    if (appMode === 'live' && !currentUser?.isDemo) {
      try {
        if (options?.kycVerification) {
          await roamverlyApi.updateMe({ kycVerification: options.kycVerification });
        }
        const onboardRes = await roamverlyApi.hostOnboarding({
          businessName: businessName.trim(),
          address: address.trim(),
          contactPhone: resolvedPhone,
          bio: options?.bio?.trim() || '',
          routeAccountId: `acc_route_live_${kyc?.accountNumberMasked?.slice(-4) || '4821'}`,
          payoutBankLabel: payoutBankLabel.trim(),
          panNumber: kyc?.panNumber,
          aadhaarLast4: kyc?.aadhaarLast4,
          propertyDocName: kyc?.propertyDocName,
          gstin: kyc?.gstin,
          ifscCode: kyc?.ifscCode,
          accountNumberMasked: kyc?.accountNumberMasked,
        });
        if (onboardRes.data?.accessToken) {
          await saveAuthTokens(onboardRes.data.accessToken);
        }
        const hp = onboardRes.data?.hostProfile;
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                roles: Array.from(new Set([...prev.roles, 'host'])),
                kycVerification: options?.kycVerification || prev.kycVerification,
                hostProfile: hp
                  ? {
                      id: String(hp._id || hp.id),
                      businessName: hp.businessName,
                      bio: hp.bio || '',
                      address: hp.address,
                      contactPhone: hp.contactPhone,
                      contactEmail: prev.email,
                      verificationStatus: hp.verificationStatus || 'verified',
                      payoutBankLabel: hp.payoutBankLabel || payoutBankLabel.trim(),
                      routeAccountId: hp.routeAccountId || '',
                      payoutReady: Boolean(hp.payoutReady),
                      panNumber: hp.panNumber || kyc?.panNumber,
                      aadhaarLast4: hp.aadhaarLast4 || kyc?.aadhaarLast4,
                      propertyDocName: hp.propertyDocName || kyc?.propertyDocName,
                      gstin: hp.gstin || kyc?.gstin,
                      ifscCode: hp.ifscCode || kyc?.ifscCode,
                      accountNumberMasked: hp.accountNumberMasked || kyc?.accountNumberMasked,
                      rating: hp.rating || 5.0,
                      reviewCount: hp.reviewCount || 0,
                      responseRate: hp.responseRate || 100,
                      joinedYear: hp.joinedYear || 2026,
                    }
                  : prev.hostProfile,
              }
            : prev
        );

        if (options?.firstListing) {
          const l = options.firstListing;
          const unitCount = Math.max(1, Math.min(12, l.unitCount || 1));
          const building = l.buildingName?.trim() || businessName.trim() || 'Bistro & Bed Suites';
          const unitCodes = Array.from({ length: unitCount }, (_, idx) => `${building} • ${101 + idx}`);
          const createdRes = await roamverlyApi.createHostApartment({
            title: l.title?.trim() || `${businessName.trim() || resolvedHostName} Suite`,
            subtitle:
              l.subtitle?.trim() || `${l.category || 'Serviced Loft'} in ${l.neighborhood || l.city || 'Bengaluru'}`,
            category: l.category || 'Serviced Loft',
            city: l.city?.trim() || 'Bengaluru',
            neighborhood: l.neighborhood?.trim() || 'Central',
            address: l.address?.trim() || address.trim(),
            buildingName: building,
            unitCategoryLabel: l.unitCategoryLabel?.trim() || 'Serviced Apartment',
            nightlyRatePaise: l.nightlyRatePaise || 450000,
            weekendRatePaise: l.weekendRatePaise || 520000,
            cleaningFeePaise: l.cleaningFeePaise ?? 50000,
            securityDepositPaise: l.securityDepositPaise ?? 0,
            longStayDiscountPct: l.longStayDiscountPct ?? 10,
            minNights: l.minNights || 1,
            maxNights: l.maxNights || 30,
            maxGuests: l.maxGuests || 2,
            bedrooms: l.bedrooms || 1,
            bathrooms: l.bathrooms || 1,
            rooms: l.rooms || (l.bedrooms || 1) + 1,
            instantBook: l.instantBook ?? true,
            cancellationPolicy: l.cancellationPolicy || 'Flexible',
            checkInTime: l.checkInTime || '14:00',
            checkOutTime: l.checkOutTime || '11:00',
            description:
              l.description?.trim() ||
              'Verified Bistro & Bed apartment with high-speed Wi-Fi, curated essentials, and keyless check-in.',
            amenities:
              l.amenities && l.amenities.length > 0
                ? l.amenities
                : ['300 Mbps Fiber Wi-Fi', 'Air Conditioning', 'Full Kitchen', 'Smart Keyless Lock'],
            houseRules:
              l.houseRules && l.houseRules.length > 0
                ? l.houseRules
                : ['No smoking indoors', 'Quiet hours after 22:30'],
            checkInGuide: l.checkInGuide,
            galleryImages:
              l.galleryImages && l.galleryImages.length > 0
                ? l.galleryImages
                : ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80'],
            unitCodes,
          });
          const createdId = createdRes.data?.apartment?._id;
          if (createdId && l.status === 'published') {
            await roamverlyApi.updateHostApartmentStatus(String(createdId), 'published');
          }
        }

        await syncLiveData('host');
        setActiveRole('host');
        showToast(
          'Owner Account Activated',
          options?.firstListing
            ? `Welcome Owner! "${options.firstListing.title || businessName}" saved to MongoDB.`
            : 'Your KYC, property docs & payout bank are now active.',
          'success',
          '/(host)/dashboard'
        );
        return true;
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message || 'Unable to complete live owner onboarding.';
        showToast('Onboarding Failed', msg, 'danger');
        return false;
      }
    }

    setCurrentUser((prev) => {
      if (!prev) return prev;
      const hostId = prev.hostProfile?.id || resolvedHostId;
      return {
        ...prev,
        roles: Array.from(new Set([...prev.roles, 'host'])),
        kycVerification: options?.kycVerification || prev.kycVerification,
        hostProfile: {
          id: hostId,
          businessName: businessName.trim() || `${prev.name} Residences`,
          bio:
            options?.bio?.trim() ||
            'Bistro & Bed Owner offering verified apartments with clear house rules and reliable check-in.',
          address: address.trim(),
          contactPhone: resolvedPhone,
          contactEmail: prev.email,
          verificationStatus: 'verified',
          payoutBankLabel: payoutBankLabel.trim() || 'HDFC Bank •••• 4821 (Demo Route)',
          routeAccountId: 'acc_route_demo_new',
          payoutReady: true,
          panNumber: kyc?.panNumber,
          aadhaarLast4: kyc?.aadhaarLast4,
          propertyDocName: kyc?.propertyDocName,
          gstin: kyc?.gstin,
          ifscCode: kyc?.ifscCode,
          accountNumberMasked: kyc?.accountNumberMasked,
          rating: 4.9,
          reviewCount: 0,
          responseRate: 100,
          joinedYear: 2026,
        },
      };
    });

    if (options?.firstListing) {
      const l = options.firstListing;
      const aptId = `apt_${Date.now()}`;
      const unitCount = Math.max(1, Math.min(12, l.unitCount || 1));
      const building = l.buildingName?.trim() || businessName.trim() || 'Bistro & Bed Suites';
      const units = Array.from({ length: unitCount }, (_, idx) => ({
        id: `unit_${Date.now()}_${idx + 1}`,
        apartmentId: aptId,
        unitCode: `${building} • ${101 + idx}`,
        floor: `${Math.floor(idx / 4) + 1}st Floor`,
        status: 'active' as const,
      }));
      const newApt: ApartmentListing = {
        id: aptId,
        hostId: resolvedHostId,
        hostName: resolvedHostName,
        hostInitials: resolvedInitials,
        hostPhone: resolvedPhone,
        hostRating: 5.0,
        title: l.title?.trim() || `${businessName.trim() || resolvedHostName} Suite`,
        subtitle: l.subtitle?.trim() || `${l.category || 'Serviced Loft'} in ${l.neighborhood || l.city || 'Bengaluru'}`,
        category: l.category || 'Serviced Loft',
        city: l.city?.trim() || 'Bengaluru',
        neighborhood: l.neighborhood?.trim() || 'Central',
        address: l.address?.trim() || address.trim(),
        mapCoords:
          l.mapCoords ||
          inferCoordinatesFromAddress(l.address || address, l.neighborhood, l.city),
        buildingName: building,
        unitCategoryLabel: l.unitCategoryLabel?.trim() || 'Serviced Apartment',
        nightlyRatePaise: l.nightlyRatePaise || 450000,
        weekendRatePaise: l.weekendRatePaise || 520000,
        cleaningFeePaise: l.cleaningFeePaise ?? 50000,
        securityDepositPaise: l.securityDepositPaise ?? 0,
        longStayDiscountPct: l.longStayDiscountPct ?? 10,
        minNights: l.minNights || 1,
        maxNights: l.maxNights || 30,
        advanceNoticeDays: l.advanceNoticeDays ?? 0,
        instantBook: l.instantBook ?? true,
        maxGuests: l.maxGuests || 2,
        bedrooms: l.bedrooms || 1,
        bathrooms: l.bathrooms || 1,
        rooms: l.rooms || (l.bedrooms || 1) + 1,
        rating: 5.0,
        reviewCount: 0,
        cancellationPolicy: l.cancellationPolicy || 'Flexible',
        checkInTime: l.checkInTime || '14:00',
        checkOutTime: l.checkOutTime || '11:00',
        autoCheckInOut: l.autoCheckInOut ?? true,
        description:
          l.description?.trim() ||
          'Verified Bistro & Bed apartment with high-speed Wi-Fi, curated essentials, and keyless check-in.',
        amenities:
          l.amenities && l.amenities.length > 0
            ? l.amenities
            : ['300 Mbps Fiber Wi-Fi', 'Air Conditioning', 'Full Kitchen', 'Smart Keyless Lock'],
        houseRules:
          l.houseRules && l.houseRules.length > 0
            ? l.houseRules
            : ['No smoking indoors', 'Quiet hours after 22:30', 'Government ID verified via Bistro & Bed KYC'],
        checkInGuide: l.checkInGuide || {
          accessMethod: 'Smart Keyless Lock',
          accessCode: '1408#',
          wifiName: 'Roamverly_Host_WiFi',
          wifiPassword: 'StayWelcome26',
          arrivalNotes: 'Self check-in details unlock automatically after payment confirmation.',
        },
        galleryImages:
          l.galleryImages && l.galleryImages.length > 0
            ? l.galleryImages
            : ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80'],
        featured: false,
        status: l.status || 'published',
        units,
        calendarOverrides: {},
      };
      setApartments((prev) => [newApt, ...prev]);
    }

    setActiveRole('host');
    showToast(
      'Owner Account Activated',
      options?.firstListing
        ? `Welcome Owner! "${options.firstListing.title || businessName}" is ${options.firstListing.status === 'draft' ? 'saved as draft' : 'now live'}.`
        : 'Your KYC, property docs & payout bank are now active.',
      'success',
      '/(host)/dashboard'
    );
    return true;
  };

  const updateProfile = (
    patch: Partial<Pick<UserAccount, 'name' | 'phone' | 'city' | 'avatarUrl' | 'marketingOptIn' | 'pushOptIn' | 'kycVerification'>>
  ) => {
    setCurrentUser((prev) => {
      if (!prev) return prev;
      const nextName = patch.name !== undefined ? patch.name : prev.name;
      const initials =
        String(nextName || 'BB')
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((s) => s[0]?.toUpperCase() || '')
          .join('') || prev.initials;
      return { ...prev, ...patch, initials };
    });
    if (appMode === 'live' && !currentUser?.isDemo) {
      void roamverlyApi.updateMe(patch).catch(() => undefined);
    }
    showToast('Profile Updated', 'Your personal preferences have been saved.', 'success');
  };

  const updateHostProfile = (
    patch: Partial<Pick<HostProfile, 'businessName' | 'bio' | 'address' | 'payoutBankLabel'>>
  ) => {
    setCurrentUser((prev) => {
      if (!prev || !prev.hostProfile) return prev;
      return {
        ...prev,
        hostProfile: {
          ...prev.hostProfile,
          ...patch,
        },
      };
    });
    showToast('Owner Profile Updated', 'Business & payout settings saved.', 'success');
  };

  const toggleSaved = (apartmentId: string) => {
    setSavedIds((prev) => {
      const removing = prev.includes(apartmentId);
      if (removing) {
        setCollections((cols) =>
          cols.map((c) => ({
            ...c,
            apartmentIds: c.apartmentIds.filter((id) => id !== apartmentId),
          }))
        );
        return prev.filter((id) => id !== apartmentId);
      }
      return [...prev, apartmentId];
    });
    if (appMode === 'live') {
      void roamverlyApi.toggleWishlist(apartmentId).catch(() => undefined);
    }
  };

  const addToCollection = (collectionId: string, apartmentId: string) => {
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              apartmentIds: c.apartmentIds.includes(apartmentId)
                ? c.apartmentIds
                : [...c.apartmentIds, apartmentId],
            }
          : c
      )
    );
    setSavedIds((prev) => (prev.includes(apartmentId) ? prev : [...prev, apartmentId]));
    if (appMode === 'live' && !currentUser?.isDemo) {
      void roamverlyApi
        .toggleWishlistCollection(collectionId, apartmentId)
        .then((res) => {
          if (Array.isArray(res.data?.collections)) {
            setCollections(
              res.data.collections.map((c: Record<string, any>) => ({
                id: String(c._id || c.name),
                name: String(c.name),
                apartmentIds: (c.apartmentIds || []).map(String),
              }))
            );
          }
        })
        .catch(() => undefined);
    }
  };

  const removeFromCollection = (collectionId: string, apartmentId: string) => {
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? { ...c, apartmentIds: c.apartmentIds.filter((id) => id !== apartmentId) }
          : c
      )
    );
    if (appMode === 'live' && !currentUser?.isDemo) {
      void roamverlyApi.toggleWishlistCollection(collectionId, apartmentId).catch(() => undefined);
    }
  };

  const createCollection = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (appMode === 'live' && !currentUser?.isDemo) {
      void roamverlyApi
        .createWishlistCollection(trimmed)
        .then((res) => {
          if (Array.isArray(res.data?.collections)) {
            setCollections(
              res.data.collections.map((c: Record<string, any>) => ({
                id: String(c._id || c.name),
                name: String(c.name),
                apartmentIds: (c.apartmentIds || []).map(String),
              }))
            );
          }
        })
        .catch(() => undefined);
      return;
    }
    setCollections((prev) => [
      ...prev,
      { id: `col_${Date.now()}`, name: trimmed, apartmentIds: [] },
    ]);
  };

  const createBooking = (input: CreateBookingInput): BookingRecord => {
    const apt = apartments.find((a) => a.id === input.apartmentId) || apartments[0];
    const chosenUnit =
      (input.unitId ? apt.units.find((u) => u.id === input.unitId) : undefined) ||
      apt.units.find((u) => u.status === 'active') ||
      apt.units[0];
    const guestBookingsForApt = getPropertyBookingCountForGuest(
      bookings,
      currentUser?.id,
      currentUser?.email,
      apt.id
    );
    const proGuestDiscountPct =
      guestBookingsForApt >= PRO_GUEST_REQUIRED_BOOKINGS ? PRO_GUEST_DISCOUNT_PCT : 0;
    const quote = calculateStayQuote(
      apt,
      input.checkInDate,
      input.checkOutDate,
      input.promoCode,
      chosenUnit?.id,
      proGuestDiscountPct
    );
    const { nights, nightlySubtotalPaise, cleaningFeePaise, discountPaise, totalPaise: grossAmountPaise } = quote;
    const promo = input.promoCode?.trim().toUpperCase();
    const configuredCommission = zeroCommissionDemo ? 0 : BrandMeta.commissionFixedPaise;
    const commissionPaise = calculateCommissionPaise(grossAmountPaise, configuredCommission);
    const gatewayFeePaise = Math.round(grossAmountPaise * 0.02);
    const hostPayablePaise = Math.max(0, grossAmountPaise - commissionPaise);

    const newBooking: BookingRecord = {
      id: `bkg_${Date.now()}`,
      reference: `RV-2026-${Math.floor(2000 + Math.random() * 7999)}`,
      apartmentId: apt.id,
      apartmentTitle: apt.title,
      apartmentCity: apt.city,
      apartmentImage: apt.galleryImages[0],
      unitId: chosenUnit?.id,
      unitCode: chosenUnit?.unitCode,
      guestId: currentUser?.id || 'usr_guest_01',
      guestName: currentUser?.name || 'Demo Guest',
      guestEmail: currentUser?.email || 'guest.demo@roamverly.example',
      guestPhone: currentUser?.phone || '+91 98450 11223',
      guestCity: currentUser?.city || 'Bengaluru',
      guestKyc: currentUser?.kycVerification || {
        idType: 'Aadhaar',
        idNumberMasked: 'XXXX-XXXX-4829',
        documentFileName: 'Aadhaar_KYC_Verified.pdf',
        selfieVerified: true,
        status: 'verified',
        verifiedAt: new Date().toISOString(),
      },
      hostId: apt.hostId,
      hostName: apt.hostName,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      nights,
      adults: input.adults,
      children: input.children,
      specialRequests: input.specialRequests,
      promoCode: promo || undefined,
      bookingMode: apt.instantBook ? 'instant' : 'request',
      autoCheckInOut: apt.autoCheckInOut ?? true,
      status: apt.instantBook ? 'awaiting_payment' : 'awaiting_host_approval',
      paymentStatus: 'created',
      refundStatus: 'none',
      settlementStatus: 'held',
      grossAmountPaise,
      nightlySubtotalPaise,
      cleaningFeePaise,
      discountPaise,
      guestServiceFeePaise: 0,
      commissionPaise,
      gatewayFeePaise,
      hostPayablePaise,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: apt.cancellationPolicy,
      holdReason: apt.instantBook
        ? '15-min inventory hold pending payment'
        : 'Inventory held awaiting owner confirmation',
      createdAt: new Date().toISOString(),
      reviewed: false,
    };

    setBookings((prev) => [newBooking, ...prev]);

    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        recipientRole: 'host',
        category: 'booking',
        title: apt.instantBook
          ? `New Instant Booking Hold • ${newBooking.reference}`
          : `New Request to Book • ${newBooking.reference}`,
        body: `${newBooking.guestName} selected ${apt.title} (${nights} nights).`,
        createdAt: 'Just now',
        read: false,
        deepLink: `/(host)/booking/${newBooking.id}`,
      },
      ...prev,
    ]);

    showToast(
      apt.instantBook ? `Hold Created • ${newBooking.reference}` : `Request Sent • ${newBooking.reference}`,
      `${apt.title} (${nights} nights) • Total ${formatInrFromPaise(grossAmountPaise)}`,
      'info'
    );

    return newBooking;
  };

  const createBookingLive = async (input: CreateBookingInput): Promise<BookingRecord> => {
    if (appMode === 'live' && !currentUser?.isDemo) {
      const apt = apartments.find((a) => a.id === input.apartmentId) || apartments[0];
      try {
        const { data } = await roamverlyApi.createBooking({
          apartmentId: input.apartmentId,
          checkInDate: input.checkInDate,
          checkOutDate: input.checkOutDate,
          adults: input.adults,
          children: input.children,
          specialRequests: input.specialRequests,
          promoCode: input.promoCode,
          preferredUnitId: input.unitId,
        });
        const b = data?.booking;
        if (b?._id) {
          const mapped = mapApiBookingToRecord(b, apt);
          setBookings((prev) => [mapped, ...prev]);
          showToast(
            mapped.bookingMode === 'instant'
              ? `Hold Created • ${mapped.reference}`
              : `Request Sent • ${mapped.reference}`,
            `${apt.title} (${mapped.nights} nights) • Total ${formatInrFromPaise(mapped.grossAmountPaise)}`,
            'info'
          );
          return mapped;
        }
      } catch (err: any) {
        const apiMessage = err?.response?.data?.error?.message;
        if (apiMessage) {
          throw new Error(apiMessage);
        }
        throw err;
      }
    }
    return createBooking(input);
  };

  const processRazorpayLive = async (params: {
    bookingId: string;
    method: 'UPI' | 'Card' | 'NetBanking';
    outcome: 'captured' | 'pending' | 'failed';
    orderId?: string;
    paymentId?: string;
    signature?: string;
  }) => {
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(params.bookingId)) {
      let orderId = params.orderId;
      if (!orderId) {
        const orderRes = await roamverlyApi.createPaymentOrder(params.bookingId, params.method);
        orderId = orderRes.data?.orderId;
      }
      if (orderId) {
        const paymentId =
          params.paymentId || `pay_rzp_test_${Date.now()}_${Math.floor(1000 + Math.random() * 8999)}`;
        const signature = params.signature || `rzp_test_sig_${Date.now()}`;
        await roamverlyApi.verifyPayment({
          orderId,
          paymentId,
          signature,
          outcome: params.outcome,
          method: params.method,
        });
      }
      await syncLiveData('guest');
      if (params.outcome === 'captured') {
        showToast(
          'Payment Confirmed • Admin Escrow',
          'Payment captured on server and check-in guide unlocked.',
          'success',
          `/(guest)/booking/${params.bookingId}`
        );
      } else if (params.outcome === 'pending') {
        showToast('Payment Pending', 'Awaiting gateway webhook confirmation.', 'warning');
      } else {
        showToast('Payment Failed', 'Please retry payment safely.', 'danger');
      }
      return;
    }
    simulateRazorpayPayment(params.bookingId, params.method, params.outcome);
  };

  const simulateRazorpayPayment = (
    bookingId: string,
    method: 'UPI' | 'Card' | 'NetBanking',
    outcome: 'captured' | 'pending' | 'failed'
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    const apt = apartments.find((a) => a.id === target.apartmentId);
    const unitGuide = apt ? resolveUnitGuide(apt, target.unitId) : null;
    const nowIso = new Date().toISOString();

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              paymentStatus: outcome,
              status: outcome === 'captured' ? 'confirmed' : b.status,
              escrowHolder: outcome === 'captured' ? 'admin_account' : b.escrowHolder,
              roomAccessCode:
                outcome === 'captured'
                  ? b.roomAccessCode ||
                    unitGuide?.accessCode ||
                    generateRoomAccessCode(apt?.checkInGuide.accessCode)
                  : b.roomAccessCode,
              keyShareStatus:
                outcome === 'captured' ? b.keyShareStatus || 'unlocked' : b.keyShareStatus,
              keySharedAt: outcome === 'captured' ? b.keySharedAt || nowIso : b.keySharedAt,
              holdReason:
                outcome === 'captured'
                  ? 'Held in Admin Escrow Account • Releases to Owner (Net - Commission) 8h post check-out'
                  : outcome === 'pending'
                  ? 'Awaiting gateway webhook confirmation'
                  : 'Payment failed — retry required',
            }
          : b
      )
    );

    const tx: PaymentTransaction = {
      id: `pay_${Date.now()}`,
      bookingId: target.id,
      bookingReference: target.reference,
      guestId: target.guestId,
      guestName: target.guestName,
      hostId: target.hostId,
      hostName: target.hostName,
      method,
      status: outcome,
      grossAmountPaise: target.grossAmountPaise,
      commissionPaise: target.commissionPaise,
      gatewayFeePaise: target.gatewayFeePaise,
      hostPayablePaise: target.hostPayablePaise,
      refundAmountPaise: 0,
      refundStatus: 'none',
      settlementStatus: 'held',
      releaseEligibilityLabel:
        outcome === 'captured'
          ? 'Held in Admin Escrow • Releases Checkout + 8h'
          : outcome === 'pending'
          ? 'Pending Provider Webhook'
          : 'Failed Attempt',
      escrowAccountLabel:
        outcome === 'captured'
          ? 'Bistro & Bed Admin Escrow Account (Held)'
          : undefined,
      providerOrderId: `order_demo_${target.reference}`,
      providerPaymentId: `pay_demo_${method}_${Math.floor(1000 + Math.random() * 8999)}`,
      createdAt: new Date().toISOString(),
      isDemo: true,
    };

    setPayments((prev) => [tx, ...prev]);

    if (outcome === 'captured') {
      const bookedDates = getEachStayDate(target.checkInDate, target.checkOutDate);
      if (bookedDates.length > 0) {
        setApartments((prev) =>
          prev.map((a) => {
            if (a.id !== target.apartmentId) return a;
            if (target.unitId && a.units.length > 0) {
              const updatedUnits = a.units.map((u) => {
                if (u.id !== target.unitId) return u;
                const uOverrides = { ...(u.calendarOverrides || {}) };
                for (const d of bookedDates) {
                  uOverrides[d] = { date: d, status: 'booked', note: target.reference };
                }
                return { ...u, calendarOverrides: uOverrides };
              });
              const nextPropOverrides = { ...a.calendarOverrides };
              for (const d of bookedDates) {
                const allUnitsBusy = updatedUnits
                  .filter((u) => u.status === 'active')
                  .every((u) => {
                    const ov = u.calendarOverrides?.[d];
                    return ov && (ov.status === 'booked' || ov.status === 'blocked');
                  });
                if (allUnitsBusy) {
                  nextPropOverrides[d] = { date: d, status: 'booked', note: target.reference };
                }
              }
              return { ...a, units: updatedUnits, calendarOverrides: nextPropOverrides };
            }
            const nextOverrides = { ...a.calendarOverrides };
            for (const d of bookedDates) {
              nextOverrides[d] = { date: d, status: 'booked', note: target.reference };
            }
            return { ...a, calendarOverrides: nextOverrides };
          })
        );
      }
      const ts = Date.now();
      setNotifications((prev) => [
        {
          id: `notif_${ts}_g`,
          recipientRole: 'guest',
          category: 'payment',
          title: `Booking Confirmed • ${target.reference}`,
          body: `${formatInrFromPaise(target.grossAmountPaise)} held safely in Roamverly Admin Escrow. Check-in guide unlocked.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(guest)/booking/${target.id}`,
        },
        {
          id: `notif_${ts}_h`,
          recipientRole: 'host',
          category: 'payout',
          title: `Payment Held in Admin Account • ${target.reference}`,
          body: `${target.guestName} paid ${formatInrFromPaise(target.grossAmountPaise)}. Held in Admin Escrow; ${formatInrFromPaise(target.hostPayablePaise)} (net of ${formatInrFromPaise(target.commissionPaise)} fee) releases 8h post check-out.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(host)/earnings`,
        },
        ...prev,
      ]);
      showToast(
        `Paid ${formatInrFromPaise(target.grossAmountPaise)} • Held in Admin Escrow`,
        `${target.reference} confirmed! Check-in guide unlocked.`,
        'success',
        `/(guest)/booking/${target.id}`
      );
    } else if (outcome === 'pending') {
      showToast(`Payment Pending • ${target.reference}`, 'Awaiting gateway webhook.', 'warning');
    } else {
      showToast(`Payment Failed • ${target.reference}`, 'Please retry payment safely.', 'danger');
    }
  };

  const requestGuestBookingChange = async (
    bookingId: string,
    newCheckIn: string,
    newCheckOut: string,
    adults: number
  ) => {
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(bookingId)) {
      try {
        await roamverlyApi.changeGuestBookingDates(bookingId, {
          checkInDate: newCheckIn,
          checkOutDate: newCheckOut,
          adults,
        });
        await syncLiveData('guest');
        showToast('Stay Dates Updated', `Updated to ${newCheckIn} → ${newCheckOut}.`, 'success');
        return;
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message || 'Unable to change dates on server.';
        showToast('Date Change Failed', msg, 'danger');
        throw new Error(msg);
      }
    }
    const target = bookings.find((b) => b.id === bookingId);
    const apt = apartments.find((a) => a.id === target?.apartmentId);
    if (!target || !apt) return;
    const quote = calculateStayQuote(apt, newCheckIn, newCheckOut, target.promoCode, target.unitId);
    const { nights, nightlySubtotalPaise, discountPaise, totalPaise: grossAmountPaise } = quote;
    const commissionPaise = calculateCommissionPaise(grossAmountPaise, target.commissionPaise);
    const gatewayFeePaise = Math.round(grossAmountPaise * 0.02);
    const hostPayablePaise = Math.max(0, grossAmountPaise - commissionPaise);

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              checkInDate: newCheckIn,
              checkOutDate: newCheckOut,
              nights,
              adults,
              nightlySubtotalPaise,
              discountPaise,
              grossAmountPaise,
              commissionPaise,
              gatewayFeePaise,
              hostPayablePaise,
            }
          : b
      )
    );

    if (target.paymentStatus === 'captured') {
      setPayments((prev) =>
        prev.map((p) =>
          p.bookingId === bookingId && p.status === 'captured'
            ? {
                ...p,
                grossAmountPaise,
                commissionPaise,
                gatewayFeePaise,
                hostPayablePaise,
              }
            : p
        )
      );
      const oldDates = getEachStayDate(target.checkInDate, target.checkOutDate);
      const newDates = getEachStayDate(newCheckIn, newCheckOut);
      setApartments((prev) =>
        prev.map((a) => {
          if (a.id !== target.apartmentId) return a;
          const nextOverrides = { ...a.calendarOverrides };
          for (const d of oldDates) {
            if (nextOverrides[d]?.status === 'booked' && nextOverrides[d]?.note === target.reference) {
              delete nextOverrides[d];
            }
          }
          for (const d of newDates) {
            nextOverrides[d] = { date: d, status: 'booked', note: target.reference };
          }
          return { ...a, calendarOverrides: nextOverrides };
        })
      );
    }

    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        recipientRole: 'host',
        category: 'booking',
        title: `Dates Updated • ${target.reference}`,
        body: `${target.guestName} updated stay to ${newCheckIn} → ${newCheckOut} (${nights} nights).`,
        createdAt: 'Just now',
        read: false,
        deepLink: `/(host)/booking/${target.id}`,
      },
      ...prev,
    ]);
    showToast('Stay Dates Updated', `Updated to ${newCheckIn} → ${newCheckOut}.`, 'success');
  };

  const getCancelRefundPreviewPaise = (bookingId: string): number => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target || target.paymentStatus !== 'captured') return 0;
    if (target.cancellationPolicySnapshot === 'Flexible') return target.grossAmountPaise;
    if (target.cancellationPolicySnapshot === 'Moderate') {
      return Math.round(target.grossAmountPaise * 0.5);
    }
    return 0;
  };

  const cancelGuestBooking = async (bookingId: string) => {
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(bookingId)) {
      try {
        const res = await roamverlyApi.cancelGuestBooking(bookingId);
        const updated = res.data?.booking;
        await syncLiveData('guest');
        const refundPaise = Number(updated?.refundAmountPaise || 0);
        showToast(
          `Booking Cancelled • ${updated?.reference || ''}`,
          refundPaise > 0
            ? `Automatic refund ${formatInrFromPaise(refundPaise)} processed.`
            : 'Inventory hold released.',
          'warning'
        );
        return;
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message || 'Unable to cancel booking.';
        showToast('Cancellation Failed', msg, 'danger');
        return;
      }
    }
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    const isPaid = target.paymentStatus === 'captured';
    const refundPaise = getCancelRefundPreviewPaise(bookingId);
    const nextCommissionPaise = !isPaid
      ? 0
      : refundPaise >= target.grossAmountPaise
      ? 0
      : Math.min(target.commissionPaise, Math.max(0, target.grossAmountPaise - refundPaise));
    const nextHostPayablePaise = isPaid
      ? Math.max(0, target.grossAmountPaise - refundPaise - nextCommissionPaise)
      : 0;

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'cancelled_by_guest',
              paymentStatus:
                refundPaise === b.grossAmountPaise && isPaid
                  ? 'refunded'
                  : refundPaise > 0
                  ? 'partially_refunded'
                  : b.paymentStatus,
              refundStatus: refundPaise > 0 ? 'processed' : 'none',
              refundAmountPaise: refundPaise,
              commissionPaise: nextCommissionPaise,
              hostPayablePaise: nextHostPayablePaise,
              holdReason: refundPaise > 0 ? 'Refund processed automatically (Demo)' : 'Cancelled',
            }
          : b
      )
    );

    if (refundPaise > 0) {
      setPayments((prev) =>
        prev.map((p) =>
          p.bookingId === bookingId && p.status === 'captured'
            ? {
                ...p,
                status: refundPaise === p.grossAmountPaise ? 'refunded' : 'partially_refunded',
                refundAmountPaise: refundPaise,
                refundStatus: 'processed',
                commissionPaise: nextCommissionPaise,
                hostPayablePaise: nextHostPayablePaise,
                providerRefundId: `rfnd_demo_${Math.floor(1000 + Math.random() * 8999)}`,
                releaseEligibilityLabel:
                  refundPaise === p.grossAmountPaise
                    ? `Full Refund Processed (${target.cancellationPolicySnapshot} Policy)`
                    : `Partial Refund Processed (${target.cancellationPolicySnapshot} Policy)`,
              }
            : p
        )
      );
    }

    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        recipientRole: 'host',
        category: 'booking',
        title: `Booking Cancelled • ${target.reference}`,
        body: `${target.guestName} cancelled ${target.apartmentTitle}. Dates released to calendar.`,
        createdAt: 'Just now',
        read: false,
        deepLink: `/(host)/booking/${target.id}`,
      },
      ...prev,
    ]);

    const releaseDates = getEachStayDate(target.checkInDate, target.checkOutDate);
    if (releaseDates.length > 0) {
      setApartments((prev) =>
        prev.map((a) => {
          if (a.id !== target.apartmentId) return a;
          const nextOverrides = { ...a.calendarOverrides };
          for (const d of releaseDates) {
            if (nextOverrides[d]?.status === 'booked' && nextOverrides[d]?.note === target.reference) {
              delete nextOverrides[d];
            }
          }
          return { ...a, calendarOverrides: nextOverrides };
        })
      );
    }
    showToast(
      `Booking Cancelled • ${target.reference}`,
      refundPaise > 0
        ? `Automatic refund ${formatInrFromPaise(refundPaise)} processed.`
        : 'Inventory hold released.',
      'warning'
    );
  };

  const adjustApartmentReviewRating = (
    apartmentId: string,
    countDelta: number,
    ratingDelta: number
  ) => {
    setApartments((prev) =>
      prev.map((a) => {
        if (a.id !== apartmentId) return a;
        const nextCount = Math.max(0, a.reviewCount + countDelta);
        if (nextCount === 0) return { ...a, reviewCount: 0, rating: 5.0 };
        const rawTotal = a.rating * a.reviewCount + ratingDelta;
        const clamped = Math.max(1, Math.min(5, Number((rawTotal / nextCount).toFixed(2))));
        return { ...a, reviewCount: nextCount, rating: clamped };
      })
    );
  };

  const submitGuestReview = async (
    bookingId: string,
    rating: number,
    comment: string,
    categories?: ReviewCategoryRatings,
    photos?: string[]
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(bookingId)) {
      try {
        const { data } = await roamverlyApi.submitReview({
          bookingId,
          rating,
          comment: comment.trim(),
          categories,
          photos,
        });
        if (data?.review) {
          const mapped = mapApiReviewToItem(data.review);
          setReviews((prev) => [mapped, ...prev]);
          setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, reviewed: true } : b)));
          await fetchApartmentDetailsLive(target.apartmentId);
          showToast('Review Submitted', `Thank you for rating ${target.apartmentTitle} (${rating}★).`, 'success');
        }
        return;
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message || 'Unable to publish review.';
        showToast('Review Error', msg, 'danger');
        return;
      }
    }
    const newRev: ReviewItem = {
      id: `rev_${Date.now()}`,
      apartmentId: target.apartmentId,
      bookingId: target.id,
      guestId: target.guestId,
      unitCode: target.unitCode,
      guestName: target.guestName,
      guestInitials: target.guestName
        .split(' ')
        .map((s) => s[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      rating,
      categories: categories || {
        cleanliness: rating,
        checkIn: rating,
        communication: rating,
        wifiAndAccuracy: rating,
      },
      comment: comment.trim(),
      photos: photos && photos.length > 0 ? photos : undefined,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setReviews((prev) => [newRev, ...prev]);
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, reviewed: true } : b)));
    adjustApartmentReviewRating(target.apartmentId, 1, rating);
    showToast('Review Submitted', `Thank you for rating ${target.apartmentTitle} (${rating}★).`, 'success');
  };

  const editGuestReview = async (
    reviewId: string,
    rating: number,
    comment: string,
    categories?: ReviewCategoryRatings,
    photos?: string[]
  ) => {
    const existing = reviews.find((r) => r.id === reviewId);
    if (!existing) return;
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(reviewId)) {
      try {
        const { data } = await roamverlyApi.updateReview(reviewId, {
          rating,
          comment: comment.trim(),
          categories,
          photos,
        });
        if (data?.review) {
          const mapped = mapApiReviewToItem(data.review);
          setReviews((prev) => prev.map((r) => (r.id === reviewId ? mapped : r)));
          await fetchApartmentDetailsLive(existing.apartmentId);
          showToast('Review Updated', `Saved your ${rating}★ review edits.`, 'success');
        }
        return;
      } catch (err: any) {
        showToast('Update Failed', err?.response?.data?.error?.message || 'Unable to update review.', 'danger');
        return;
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              rating,
              comment: comment.trim(),
              categories: categories || r.categories,
              photos: photos !== undefined ? photos : r.photos,
              updatedAt: today,
            }
          : r
      )
    );
    if (!existing.hiddenByAdmin && rating !== existing.rating) {
      adjustApartmentReviewRating(existing.apartmentId, 0, rating - existing.rating);
    }
    showToast('Review Updated', `Saved your ${rating}★ review edits.`, 'success');
  };

  const attachGuestBookingPhoto = (bookingId: string, photoUrl: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, arrivalPhotoUrl: photoUrl } : b))
    );
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(bookingId)) {
      void roamverlyApi.attachBookingArrivalPhoto(bookingId, photoUrl).catch(() => undefined);
    }
    showToast('Arrival Photo Attached', 'Uploaded stay photo saved to your booking.', 'success');
  };

  const deleteGuestReview = async (reviewId: string) => {
    const existing = reviews.find((r) => r.id === reviewId);
    if (!existing) return;
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(reviewId)) {
      try {
        await roamverlyApi.deleteReview(reviewId);
        setReviews((prev) => prev.filter((r) => r.id !== reviewId));
        if (existing.bookingId) {
          setBookings((prev) =>
            prev.map((b) => (b.id === existing.bookingId ? { ...b, reviewed: false } : b))
          );
        }
        await fetchApartmentDetailsLive(existing.apartmentId);
        showToast('Review Deleted', 'Removed review and recalculated listing rating.', 'info');
        return;
      } catch (err: any) {
        showToast('Delete Failed', err?.response?.data?.error?.message || 'Unable to delete review.', 'danger');
        return;
      }
    }
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    if (existing.bookingId) {
      setBookings((prev) =>
        prev.map((b) => (b.id === existing.bookingId ? { ...b, reviewed: false } : b))
      );
    }
    if (!existing.hiddenByAdmin) {
      adjustApartmentReviewRating(existing.apartmentId, -1, -existing.rating);
    }
    showToast('Review Deleted', 'Removed review and recalculated listing rating.', 'info');
  };

  const toggleListingStatus = (apartmentId: string): { ok: boolean; reason?: string } => {
    const apt = apartments.find((a) => a.id === apartmentId);
    if (!apt) return { ok: false, reason: 'Listing not found.' };
    if (apt.status !== 'published') {
      if (apt.galleryImages.length === 0 || apt.units.length === 0) {
        return { ok: false, reason: 'At least 1 photo and 1 unit required before publishing.' };
      }
      if (!currentUser?.hostProfile?.payoutReady) {
        return { ok: false, reason: 'Verified Razorpay Route bank account required before publishing.' };
      }
    }
    setApartments((prev) =>
      prev.map((a) =>
        a.id === apartmentId
          ? { ...a, status: a.status === 'published' ? 'paused' : 'published' }
          : a
      )
    );
    return { ok: true };
  };

  const saveListing = (listing: Partial<ApartmentListing> & { id?: string }): ApartmentListing => {
    if (listing.id) {
      let updated: ApartmentListing | undefined;
      setApartments((prev) =>
        prev.map((a) => {
          if (a.id !== listing.id) return a;
          updated = { ...a, ...listing };
          return updated;
        })
      );
      if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(listing.id)) {
        void roamverlyApi.updateHostApartment(listing.id, listing).catch(() => undefined);
      }
      showToast('Listing Saved', 'Your custom apartment updates are live.', 'success');
      return updated || apartments[0];
    }

    const newApt: ApartmentListing = {
      id: `apt_${Date.now()}`,
      hostId: currentUser?.hostProfile?.id || 'host_01',
      hostName: currentUser?.name || 'Meera Nair',
      hostInitials: currentUser?.initials || 'MN',
      hostPhone: currentUser?.hostProfile?.contactPhone || currentUser?.phone || '+91 98201 44556',
      hostRating: currentUser?.hostProfile?.rating || 4.9,
      title: listing.title || 'New Bistro & Bed Residence',
      subtitle: listing.subtitle || 'Modern serviced apartment ready for travelers',
      category: listing.category || 'Serviced Loft',
      city: listing.city || 'Bengaluru',
      neighborhood: listing.neighborhood || 'Koramangala',
      address: listing.address || 'Koramangala 4th Block, Bengaluru',
      mapCoords:
        listing.mapCoords ||
        inferCoordinatesFromAddress(listing.address, listing.neighborhood, listing.city),
      buildingName: listing.buildingName || 'Bistro & Bed Suites',
      unitCategoryLabel: listing.unitCategoryLabel || '1BHK Apartment',
      nightlyRatePaise: listing.nightlyRatePaise || 420000,
      weekendRatePaise: listing.weekendRatePaise || 480000,
      cleaningFeePaise: listing.cleaningFeePaise || 40000,
      securityDepositPaise: listing.securityDepositPaise || 0,
      longStayDiscountPct: listing.longStayDiscountPct ?? 10,
      minNights: listing.minNights || 1,
      maxNights: listing.maxNights || 30,
      advanceNoticeDays: listing.advanceNoticeDays ?? 0,
      instantBook: listing.instantBook ?? true,
      maxGuests: listing.maxGuests || 2,
      bedrooms: listing.bedrooms || 1,
      bathrooms: listing.bathrooms || 1,
      rooms: listing.rooms || 2,
      rating: 5.0,
      reviewCount: 0,
      cancellationPolicy: listing.cancellationPolicy || 'Flexible',
      checkInTime: listing.checkInTime || '14:00',
      checkOutTime: listing.checkOutTime || '11:00',
      description: listing.description || 'Thoughtfully furnished serviced apartment.',
      amenities:
        listing.amenities && listing.amenities.length > 0
          ? listing.amenities
          : ['Fiber Wi-Fi', 'Air Conditioning', 'Full Kitchen'],
      houseRules:
        listing.houseRules && listing.houseRules.length > 0
          ? listing.houseRules
          : ['No smoking indoors', 'Quiet hours after 22:00'],
      checkInGuide: listing.checkInGuide || {
        accessMethod: 'Smart Keyless Lock',
        accessCode: '1209#',
        wifiName: 'Roamverly_Guest',
        wifiPassword: 'StayWelcome26',
        arrivalNotes: 'Self check-in keypad instructions sent upon booking.',
      },
      galleryImages:
        listing.galleryImages && listing.galleryImages.length > 0
          ? listing.galleryImages
          : [
              'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80',
            ],
      featured: listing.featured ?? false,
      offerBadge: listing.offerBadge,
      status: listing.status || 'published',
      units: [
        {
          id: `unit_${Date.now()}`,
          apartmentId: '',
          unitCode: `${listing.buildingName || 'Suite'} • 101`,
          floor: '1st Floor',
          status: 'active',
        },
      ],
      calendarOverrides: {},
    };
    newApt.units[0].apartmentId = newApt.id;
    setApartments((prev) => [newApt, ...prev]);
    if (appMode === 'live' && !currentUser?.isDemo) {
      void roamverlyApi
        .createHostApartment({
          title: newApt.title,
          subtitle: newApt.subtitle,
          category: newApt.category,
          city: newApt.city,
          neighborhood: newApt.neighborhood,
          address: newApt.address,
          buildingName: newApt.buildingName,
          unitCategoryLabel: newApt.unitCategoryLabel,
          nightlyRatePaise: newApt.nightlyRatePaise,
          weekendRatePaise: newApt.weekendRatePaise,
          cleaningFeePaise: newApt.cleaningFeePaise,
          maxGuests: newApt.maxGuests,
          bedrooms: newApt.bedrooms,
          bathrooms: newApt.bathrooms,
          rooms: newApt.rooms,
          instantBook: newApt.instantBook,
          cancellationPolicy: newApt.cancellationPolicy,
          amenities: newApt.amenities,
          galleryImages: newApt.galleryImages,
          unitCodes: newApt.units.map((u) => u.unitCode),
        })
        .catch(() => undefined);
    }
    showToast('Listing Published', `"${newApt.title}" is live for guests.`, 'success');
    return newApt;
  };

  const duplicateListing = (apartmentId: string): ApartmentListing | null => {
    const src = apartments.find((a) => a.id === apartmentId);
    if (!src) return null;
    const newId = `apt_${Date.now()}`;
    const copy: ApartmentListing = {
      ...src,
      id: newId,
      title: `${src.title} (Copy)`,
      rating: 5.0,
      reviewCount: 0,
      featured: false,
      status: 'paused',
      units: src.units.map((u, idx) => ({
        ...u,
        id: `unit_${Date.now()}_${idx}`,
        apartmentId: newId,
      })),
      calendarOverrides: {},
    };
    setApartments((prev) => [copy, ...prev]);
    return copy;
  };

  const deleteListing = (apartmentId: string) => {
    setApartments((prev) => prev.filter((a) => a.id !== apartmentId));
  };

  const toggleUnitStatus = (apartmentId: string, unitId: string) => {
    setApartments((prev) =>
      prev.map((a) => {
        if (a.id !== apartmentId) return a;
        return {
          ...a,
          units: a.units.map((u) =>
            u.id === unitId
              ? { ...u, status: u.status === 'active' ? 'maintenance' : 'active' }
              : u
          ),
        };
      })
    );
  };

  const addUnitToApartment = (apartmentId: string, unitCode: string, floor: string) => {
    const trimmedCode = unitCode.trim();
    if (!trimmedCode) return;
    setApartments((prev) =>
      prev.map((a) => {
        if (a.id !== apartmentId) return a;
        return {
          ...a,
          units: [
            ...a.units,
            {
              id: `unit_${Date.now()}`,
              apartmentId: a.id,
              unitCode: trimmedCode,
              floor: floor.trim() || '1st Floor',
              status: 'active',
            },
          ],
        };
      })
    );
  };

  const updateUnitDetails = (
    apartmentId: string,
    unitId: string,
    patch: {
      unitCode?: string;
      floor?: string;
      unitLabel?: string;
      status?: 'active' | 'maintenance';
      nightlyRatePaise?: number | null;
      photos?: string[];
      checkInGuide?: {
        accessMethod?: AccessMethod;
        accessCode?: string;
        wifiName?: string;
        wifiPassword?: string;
        arrivalNotes?: string;
      };
    }
  ) => {
    setApartments((prev) =>
      prev.map((a) => {
        if (a.id !== apartmentId) return a;
        return {
          ...a,
          units: a.units.map((u) => {
            if (u.id !== unitId) return u;
            return {
              ...u,
              unitCode: patch.unitCode !== undefined ? patch.unitCode.trim() || u.unitCode : u.unitCode,
              floor: patch.floor !== undefined ? patch.floor.trim() || u.floor : u.floor,
              unitLabel:
                patch.unitLabel !== undefined ? patch.unitLabel.trim() || undefined : u.unitLabel,
              status: patch.status ?? u.status,
              nightlyRatePaise:
                patch.nightlyRatePaise === null
                  ? undefined
                  : patch.nightlyRatePaise !== undefined
                  ? patch.nightlyRatePaise > 0
                    ? patch.nightlyRatePaise
                    : undefined
                  : u.nightlyRatePaise,
              photos: patch.photos !== undefined ? patch.photos : u.photos,
              checkInGuide: patch.checkInGuide
                ? {
                    ...u.checkInGuide,
                    ...patch.checkInGuide,
                  }
                : u.checkInGuide,
            };
          }),
        };
      })
    );
    showToast('Unit Customized', 'Saved unit-wise key, Wi-Fi & rate settings.', 'success');
  };

  const toggleCalendarDayBlock = (apartmentId: string, date: string) => {
    setApartments((prev) =>
      prev.map((a) => {
        if (a.id !== apartmentId) return a;
        const current = a.calendarOverrides[date];
        if (current?.status === 'booked') return a;
        const nextOverrides = { ...a.calendarOverrides };
        if (current?.status === 'blocked') {
          delete nextOverrides[date];
        } else {
          nextOverrides[date] = { date, status: 'blocked', note: 'Owner block' };
        }
        return { ...a, calendarOverrides: nextOverrides };
      })
    );
    showToast('Calendar Updated', `Updated ${date} availability & rate.`, 'info');
  };

  const updateCalendarDay = (
    apartmentId: string,
    date: string,
    patch: { status: 'available' | 'blocked'; customNightlyPaise?: number; note?: string; unitId?: string }
  ) => {
    setApartments((prev) =>
      prev.map((a) => {
        if (a.id !== apartmentId) return a;
        const hasCustomPrice = Boolean(patch.customNightlyPaise && patch.customNightlyPaise > 0);
        const cleanNote = patch.note?.trim();

        if (patch.unitId) {
          return {
            ...a,
            units: a.units.map((u) => {
              if (u.id !== patch.unitId) return u;
              const current = u.calendarOverrides?.[date];
              if (current?.status === 'booked') return u;
              const nextUnitOv = { ...(u.calendarOverrides || {}) };
              if (patch.status === 'available' && !hasCustomPrice && !cleanNote) {
                delete nextUnitOv[date];
              } else {
                nextUnitOv[date] = {
                  date,
                  status: patch.status,
                  customNightlyPaise: hasCustomPrice ? patch.customNightlyPaise : undefined,
                  note: cleanNote || (patch.status === 'blocked' ? `Blocked (${u.unitCode})` : undefined),
                };
              }
              return { ...u, calendarOverrides: nextUnitOv };
            }),
          };
        }

        const current = a.calendarOverrides[date];
        if (current?.status === 'booked') return a;
        const nextOverrides = { ...a.calendarOverrides };
        if (patch.status === 'available' && !hasCustomPrice && !cleanNote) {
          delete nextOverrides[date];
        } else {
          nextOverrides[date] = {
            date,
            status: patch.status,
            customNightlyPaise: hasCustomPrice ? patch.customNightlyPaise : undefined,
            note: cleanNote || (patch.status === 'blocked' ? 'Owner block' : undefined),
          };
        }
        return { ...a, calendarOverrides: nextOverrides };
      })
    );
    showToast(
      patch.unitId ? 'Unit Calendar Updated' : 'Calendar Updated',
      `Updated ${date} availability & rate.`,
      'info'
    );
  };

  const updateApartmentRates = (
    apartmentId: string,
    nightlyPaise: number,
    weekendPaise: number,
    cleaningPaise: number,
    minNights: number,
    extra?: {
      securityDepositPaise?: number;
      longStayDiscountPct?: number;
      maxNights?: number;
      instantBook?: boolean;
      checkInTime?: string;
      checkOutTime?: string;
    }
  ) => {
    setApartments((prev) =>
      prev.map((a) =>
        a.id === apartmentId
          ? {
              ...a,
              nightlyRatePaise: nightlyPaise,
              weekendRatePaise: weekendPaise,
              cleaningFeePaise: cleaningPaise,
              minNights,
              ...(extra || {}),
            }
          : a
      )
    );
    showToast('Pricing & Rules Saved', 'Updated nightly, weekend & stay rules.', 'success');
  };

  const respondToBookingRequest = (bookingId: string, decision: 'accept' | 'decline') => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: decision === 'accept' ? 'awaiting_payment' : 'declined',
              holdReason:
                decision === 'accept'
                  ? 'Approved by Owner — guest payment window open'
                  : 'Declined by Owner — inventory released',
            }
          : b
      )
    );
    if (target) {
      setNotifications((prev) => [
        {
          id: `notif_${Date.now()}`,
          recipientRole: 'guest',
          category: 'booking',
          title:
            decision === 'accept'
              ? `Request Approved • ${target.reference}`
              : `Request Declined • ${target.reference}`,
          body:
            decision === 'accept'
              ? `${target.hostName} approved ${target.apartmentTitle}. Tap to complete payment.`
              : `${target.hostName} could not accommodate ${target.apartmentTitle} for those dates.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(guest)/booking/${target.id}`,
        },
        ...prev,
      ]);
      showToast(
        decision === 'accept' ? `Approved • ${target.reference}` : `Declined • ${target.reference}`,
        decision === 'accept'
          ? 'Guest notified to complete payment.'
          : 'Booking declined & dates released.',
        decision === 'accept' ? 'success' : 'warning'
      );
    }
  };

  const assignUnitToBooking = (bookingId: string, unitId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    const apt = apartments.find((a) => a.id === target?.apartmentId);
    const unit = apt?.units.find((u) => u.id === unitId);
    if (!unit || !apt) return;
    const oldUnitGuide = resolveUnitGuide(apt, target?.unitId);
    const newUnitGuide = resolveUnitGuide(apt, unit.id);
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId) return b;
        const shouldAdoptUnitCode =
          !b.roomAccessCode || b.roomAccessCode === oldUnitGuide.accessCode || !b.keySharedAt;
        return {
          ...b,
          unitId: unit.id,
          unitCode: unit.unitCode,
          roomAccessCode: shouldAdoptUnitCode ? newUnitGuide.accessCode : b.roomAccessCode,
        };
      })
    );
  };

  const updateBookingRoomKey = (
    bookingId: string,
    patch: { roomAccessCode?: string; keyShareStatus?: 'locked' | 'unlocked'; regenerate?: boolean }
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    const apt = apartments.find((a) => a.id === target.apartmentId);
    const nextCode = patch.regenerate
      ? generateRoomAccessCode(apt?.checkInGuide.accessCode)
      : patch.roomAccessCode !== undefined
      ? patch.roomAccessCode.trim() || apt?.checkInGuide.accessCode || target.roomAccessCode
      : target.roomAccessCode;
    const nextShare = patch.keyShareStatus ?? target.keyShareStatus;
    const nextSharedAt = nextShare === 'unlocked' ? new Date().toISOString() : target.keySharedAt;

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              roomAccessCode: nextCode,
              keyShareStatus: nextShare,
              keySharedAt: nextSharedAt,
            }
          : b
      )
    );
    showToast(
      nextShare === 'locked' ? 'Room Key Locked' : 'Room Key Updated',
      nextShare === 'locked'
        ? `Key hidden from ${target.guestName} until you unlock it.`
        : `Door code ${nextCode || apt?.checkInGuide.accessCode || ''} saved for ${target.reference}.`,
      nextShare === 'locked' ? 'warning' : 'success'
    );
  };

  const shareRoomKeyWithGuest = (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    const apt = apartments.find((a) => a.id === target?.apartmentId);
    if (!target || !apt) return;

    const code = target.roomAccessCode?.trim() || generateRoomAccessCode(apt.checkInGuide.accessCode);
    const nowIso = new Date().toISOString();
    const updatedBooking: BookingRecord = {
      ...target,
      roomAccessCode: code,
      keyShareStatus: 'unlocked',
      keySharedAt: nowIso,
    };

    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? updatedBooking : b))
    );

    const guideText = formatCheckInGuideText(apt, updatedBooking);
    void startConversationForBooking(bookingId).then((convId) =>
      sendMessage(convId, guideText, undefined, 'host')
    );
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        recipientRole: 'guest',
        category: 'booking',
        title: `Room Key & Wi-Fi Unlocked • ${target.reference}`,
        body: `Door Code: ${code} • Wi-Fi: ${apt.checkInGuide.wifiName} (${apt.checkInGuide.wifiPassword}). Tap to copy.`,
        createdAt: 'Just now',
        read: false,
        deepLink: `/(guest)/booking/${target.id}`,
      },
      ...prev,
    ]);
    showToast(
      'Room Key & Wi-Fi Shared',
      `Unlocked ${code} & Wi-Fi password for ${target.guestName}.`,
      'success'
    );
  };

  const updateHostBookingDetails = (
    bookingId: string,
    patch: {
      guestName?: string;
      guestPhone?: string;
      guestEmail?: string;
      checkInDate?: string;
      checkOutDate?: string;
      adults?: number;
      children?: number;
      specialRequests?: string;
      hostNotes?: string;
      grossAmountPaise?: number;
    }
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    const nextIn = patch.checkInDate ?? target.checkInDate;
    const nextOut = patch.checkOutDate ?? target.checkOutDate;
    const nights = calculateNights(nextIn, nextOut);
    const nextGross = patch.grossAmountPaise ?? target.grossAmountPaise;
    const nextCommission = calculateCommissionPaise(nextGross, target.commissionPaise);
    const nextHostPayable = Math.max(0, nextGross - nextCommission);

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              ...patch,
              checkInDate: nextIn,
              checkOutDate: nextOut,
              nights,
              grossAmountPaise: nextGross,
              commissionPaise: nextCommission,
              hostPayablePaise: nextHostPayable,
            }
          : b
      )
    );
    setPayments((prev) =>
      prev.map((p) =>
        p.bookingId === bookingId && p.status === 'captured'
          ? {
              ...p,
              guestName: patch.guestName ?? p.guestName,
              grossAmountPaise: nextGross,
              commissionPaise: nextCommission,
              hostPayablePaise: nextHostPayable,
            }
          : p
      )
    );
    showToast('Guest Details Updated', `Saved custom changes for ${target.reference}.`, 'success');
  };

  const verifyCheckIn = (
    bookingId: string,
    source: 'host_manual' | 'guest_self' | 'auto_schedule' = 'host_manual'
  ) => {
    if (
      appMode === 'live' &&
      !currentUser?.isDemo &&
      /^[a-f\d]{24}$/i.test(bookingId) &&
      source === 'guest_self'
    ) {
      void roamverlyApi
        .guestSelfCheckIn(bookingId)
        .then(() => syncLiveData('guest'))
        .catch(() => undefined);
    }
    const nowIso = new Date().toISOString();
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'checked_in',
              checkInVerifiedAt: nowIso,
              checkInSource: source,
              holdReason:
                source === 'guest_self'
                  ? 'Guest self checked-in • Payout held until Checkout + 8h'
                  : source === 'auto_schedule'
                  ? 'Auto checked-in at scheduled arrival • Payout held until Checkout + 8h'
                  : 'Active stay — payout held until Checkout + 8h',
            }
          : b
      )
    );
    if (target) {
      setNotifications((prev) => [
        {
          id: `notif_${Date.now()}`,
          recipientRole: source === 'guest_self' ? 'host' : 'guest',
          category: 'booking',
          title:
            source === 'guest_self'
              ? `Guest Checked In • ${target.reference}`
              : source === 'auto_schedule'
              ? `Auto Check-In Active • ${target.reference}`
              : `Check-In Verified • ${target.reference}`,
          body:
            source === 'guest_self'
              ? `${target.guestName} confirmed arrival at ${target.apartmentTitle}.`
              : `Welcome to ${target.apartmentTitle}! Your stay is now checked in.`,
          createdAt: 'Just now',
          read: false,
          deepLink:
            source === 'guest_self'
              ? `/(host)/booking/${target.id}`
              : `/(guest)/booking/${target.id}`,
        },
        ...prev,
      ]);
      showToast(
        source === 'guest_self'
          ? 'Self Check-In Complete'
          : source === 'auto_schedule'
          ? 'Auto Check-In Active'
          : 'Check-In Verified',
        `${target.guestName} checked in (${target.reference}).`,
        'success'
      );
    }
  };

  const verifyCheckOut = (
    bookingId: string,
    source: 'host_manual' | 'guest_self' | 'auto_schedule' = 'host_manual'
  ) => {
    if (
      appMode === 'live' &&
      !currentUser?.isDemo &&
      /^[a-f\d]{24}$/i.test(bookingId) &&
      source === 'guest_self'
    ) {
      void roamverlyApi
        .guestSelfCheckOut(bookingId)
        .then(() => syncLiveData('guest'))
        .catch(() => undefined);
    }
    const now = new Date();
    const eligibleAt = new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString();
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'checked_out',
              checkOutVerifiedAt: now.toISOString(),
              checkOutSource: source,
              settlementEligibleAt: eligibleAt,
              settlementStatus: 'held',
              holdReason:
                source === 'guest_self'
                  ? 'Guest checked out • Payout eligible in 8 hours'
                  : source === 'auto_schedule'
                  ? 'Auto checked-out • Payout eligible in 8 hours'
                  : 'Checkout verified • Payout eligible in 8 hours',
            }
          : b
      )
    );
    setPayments((prev) =>
      prev.map((p) =>
        p.bookingId === bookingId
          ? {
              ...p,
              releaseEligibilityLabel: 'Checkout Verified • Releases +8h',
            }
          : p
      )
    );
    if (target) {
      const ts = Date.now();
      setNotifications((prev) => [
        {
          id: `notif_${ts}_g`,
          recipientRole: 'guest',
          category: 'booking',
          title:
            source === 'auto_schedule'
              ? `Auto Check-Out Complete • ${target.reference}`
              : `Check-Out Complete • ${target.reference}`,
          body: `Thanks for staying at ${target.apartmentTitle}! Tap to leave an Airbnb-style review.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(guest)/booking/${target.id}`,
        },
        {
          id: `notif_${ts}_h`,
          recipientRole: 'host',
          category: 'reminder',
          title: `8h Payout Timer Started • ${target.reference}`,
          body: `${
            source === 'guest_self' ? `${target.guestName} checked out early.` : 'Check-out complete.'
          } ${formatInrFromPaise(target.hostPayablePaise)} releases from Admin Escrow in 8 hours.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(host)/earnings`,
        },
        ...prev,
      ]);
      showToast(
        'Check-Out Complete • 8h Timer Started',
        `${formatInrFromPaise(target.hostPayablePaise)} releases from Admin Escrow in 8h.`,
        'info'
      );
    }
  };

  const toggleBookingAutoLifecycle = (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    const apt = apartments.find((a) => a.id === target.apartmentId);
    const cur = target.autoCheckInOut ?? apt?.autoCheckInOut ?? true;
    const next = !cur;
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, autoCheckInOut: next } : b))
    );
    showToast(
      next ? 'Auto Check-In/Out Enabled' : 'Manual Owner Check-In/Out',
      next
        ? `${target.reference} will auto check-in/out by stay schedule.`
        : `${target.reference} switched to manual Owner verification.`,
      'info'
    );
  };

  const [lifecycleTick, setLifecycleTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setLifecycleTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const now = new Date();
    const newNotifs: NotificationItem[] = [];
    const settledIds = new Set<string>();
    const checkedOutIds = new Set<string>();
    let changed = false;

    const nextBookings = bookings.map((b) => {
      const apt = apartments.find((a) => a.id === b.apartmentId);
      if (!apt) return b;
      const sched = getStayScheduleInfo(b, apt, now);
      if (!sched.autoEnabled) return b;

      if (b.status === 'confirmed' && sched.isPastCheckOut && sched.scheduledCheckOutAt) {
        changed = true;
        checkedOutIds.add(b.id);
        const checkOutIso = sched.scheduledCheckOutAt.toISOString();
        const eligibleIso = new Date(
          sched.scheduledCheckOutAt.getTime() + 8 * 60 * 60 * 1000
        ).toISOString();
        newNotifs.push({
          id: `notif_auto_out_${b.id}`,
          recipientRole: 'guest',
          category: 'booking',
          title: `Stay Completed • ${b.reference}`,
          body: `Auto check-out finished for ${b.apartmentTitle}. Tap to leave a stay review.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(guest)/booking/${b.id}`,
        });
        return {
          ...b,
          status: 'checked_out' as const,
          checkInVerifiedAt: b.checkInVerifiedAt || sched.scheduledCheckInAt?.toISOString() || now.toISOString(),
          checkOutVerifiedAt: checkOutIso,
          checkInSource: b.checkInSource || ('auto_schedule' as const),
          checkOutSource: 'auto_schedule' as const,
          settlementEligibleAt: eligibleIso,
          settlementStatus: 'held' as const,
          holdReason: 'Auto checked-out • Payout eligible in 8 hours',
        };
      }

      if (b.status === 'confirmed' && sched.isPastCheckIn) {
        changed = true;
        newNotifs.push({
          id: `notif_auto_in_${b.id}`,
          recipientRole: 'guest',
          category: 'booking',
          title: `Auto Check-In Active • ${b.reference}`,
          body: `Check-in time (${apt.checkInTime}) has arrived for ${b.apartmentTitle}. Your Room Key & Wi-Fi are ready.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(guest)/booking/${b.id}`,
        });
        return {
          ...b,
          status: 'checked_in' as const,
          checkInVerifiedAt: b.checkInVerifiedAt || now.toISOString(),
          checkInSource: 'auto_schedule' as const,
          holdReason: `Auto checked-in • Active until ${b.checkOutDate} ${apt.checkOutTime}`,
        };
      }

      if (b.status === 'checked_in' && sched.isPastCheckOut) {
        changed = true;
        checkedOutIds.add(b.id);
        const eligibleIso = new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString();
        newNotifs.push({
          id: `notif_auto_out_${b.id}`,
          recipientRole: 'guest',
          category: 'booking',
          title: `Auto Check-Out Complete • ${b.reference}`,
          body: `Check-out time (${apt.checkOutTime}) reached. Tap to rate your stay at ${b.apartmentTitle}.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(guest)/booking/${b.id}`,
        });
        return {
          ...b,
          status: 'checked_out' as const,
          checkOutVerifiedAt: now.toISOString(),
          checkOutSource: 'auto_schedule' as const,
          settlementEligibleAt: eligibleIso,
          settlementStatus: 'held' as const,
          holdReason: 'Auto checked-out • Payout eligible in 8 hours',
        };
      }

      if (
        b.status === 'checked_out' &&
        b.settlementStatus === 'held' &&
        b.settlementEligibleAt &&
        now.getTime() >= new Date(b.settlementEligibleAt).getTime()
      ) {
        changed = true;
        settledIds.add(b.id);
        newNotifs.push({
          id: `notif_auto_settle_${b.id}`,
          recipientRole: 'host',
          category: 'payout',
          title: `Auto Settlement Released • ${b.reference}`,
          body: `8h window elapsed: ${formatInrFromPaise(b.hostPayablePaise)} credited to Owner Account.`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(host)/earnings`,
        });
        return {
          ...b,
          status: 'completed' as const,
          settlementStatus: 'settled' as const,
          escrowHolder: 'released_to_host' as const,
          settledAt: now.toISOString(),
          holdReason: 'Auto-released 8h after checkout',
        };
      }

      return b;
    });

    if (changed) {
      setBookings(nextBookings);
      if (checkedOutIds.size > 0 || settledIds.size > 0) {
        setPayments((prev) =>
          prev.map((p) => {
            if (settledIds.has(p.bookingId)) {
              return {
                ...p,
                settlementStatus: 'settled',
                escrowAccountLabel: 'Released to Owner Bank Account',
                releaseEligibilityLabel: 'Auto-Settled after Checkout + 8h',
              };
            }
            if (checkedOutIds.has(p.bookingId)) {
              return {
                ...p,
                releaseEligibilityLabel: 'Auto Check-Out • Releases +8h',
              };
            }
            return p;
          })
        );
      }
      if (newNotifs.length > 0) {
        setNotifications((prev) => [...newNotifs, ...prev]);
      }
    }
  }, [lifecycleTick, bookings, apartments]);

  const markNoShow = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'no_show',
              holdReason: 'Marked No-Show — external ops review in Option 1',
            }
          : b
      )
    );
  };

  const createOfflineWalkInBooking = (input: {
    apartmentId: string;
    unitId?: string;
    guestName: string;
    guestPhone: string;
    guestEmail?: string;
    checkInDate: string;
    checkOutDate: string;
    adults?: number;
    grossAmountPaise: number;
    hostNotes?: string;
    method?: 'UPI' | 'Card' | 'Offline';
  }): BookingRecord => {
    const apt = apartments.find((a) => a.id === input.apartmentId) || apartments[0];
    const nights = calculateNights(input.checkInDate, input.checkOutDate);
    const chosenUnit =
      (input.unitId ? apt.units.find((u) => u.id === input.unitId) : undefined) ||
      apt.units.find((u) => u.status === 'active') ||
      apt.units[0];
    const newBkg: BookingRecord = {
      id: `bkg_${Date.now()}`,
      reference: `RV-OFF-${Math.floor(1000 + Math.random() * 8999)}`,
      apartmentId: apt.id,
      apartmentTitle: apt.title,
      apartmentCity: apt.city,
      apartmentImage: apt.galleryImages[0],
      unitId: chosenUnit?.id,
      unitCode: chosenUnit?.unitCode,
      guestId: 'offline_walkin',
      guestName: input.guestName,
      guestEmail: input.guestEmail?.trim() || 'walkin@roamverly.example',
      guestPhone: input.guestPhone,
      hostId: apt.hostId,
      hostName: apt.hostName,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      nights,
      adults: input.adults || 1,
      children: 0,
      hostNotes: input.hostNotes?.trim() || undefined,
      bookingMode: 'instant',
      isOfflineWalkIn: true,
      status: 'confirmed',
      paymentStatus: 'captured',
      refundStatus: 'none',
      settlementStatus: 'settled',
      escrowHolder: 'released_to_host',
      grossAmountPaise: input.grossAmountPaise,
      nightlySubtotalPaise: input.grossAmountPaise,
      cleaningFeePaise: 0,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      commissionPaise: 0,
      gatewayFeePaise: 0,
      hostPayablePaise: input.grossAmountPaise,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: apt.cancellationPolicy,
      roomAccessCode: generateRoomAccessCode(apt.checkInGuide.accessCode),
      keyShareStatus: 'unlocked',
      keySharedAt: new Date().toISOString(),
      holdReason: 'Permitted offline walk-in reservation',
      createdAt: new Date().toISOString(),
      reviewed: false,
    };
    setBookings((prev) => [newBkg, ...prev]);
    setPayments((prev) => [
      {
        id: `pay_${Date.now()}`,
        bookingId: newBkg.id,
        bookingReference: newBkg.reference,
        guestId: newBkg.guestId,
        guestName: newBkg.guestName,
        hostId: newBkg.hostId,
        hostName: newBkg.hostName,
        method: input.method || 'UPI',
        status: 'captured',
        grossAmountPaise: newBkg.grossAmountPaise,
        commissionPaise: 0,
        gatewayFeePaise: 0,
        hostPayablePaise: newBkg.hostPayablePaise,
        refundAmountPaise: 0,
        refundStatus: 'none',
        settlementStatus: 'settled',
        releaseEligibilityLabel: 'Offline Walk-In (Direct Settlement)',
        escrowAccountLabel: 'Direct Owner Collection (Walk-In)',
        providerOrderId: `walkin_${newBkg.reference}`,
        providerPaymentId: `walkin_cash_upi_${Math.floor(1000 + Math.random() * 8999)}`,
        createdAt: new Date().toISOString(),
        isDemo: true,
      },
      ...prev,
    ]);
    const walkDates = getEachStayDate(input.checkInDate, input.checkOutDate);
    if (walkDates.length > 0) {
      setApartments((prev) =>
        prev.map((a) => {
          if (a.id !== apt.id) return a;
          const nextOverrides = { ...a.calendarOverrides };
          for (const d of walkDates) {
            nextOverrides[d] = { date: d, status: 'booked', note: newBkg.reference };
          }
          return { ...a, calendarOverrides: nextOverrides };
        })
      );
    }
    showToast('Walk-In Booking Recorded', `${newBkg.reference} for ${newBkg.guestName} added.`, 'success');
    return newBkg;
  };

  const advanceDemoSettlementClock8h = (bookingId: string) => {
    const now = new Date();
    const settledIso = now.toISOString();
    const checkOutIso = new Date(now.getTime() - 8 * 60 * 60 * 1000).toISOString();
    const trfId = `trf_demo_${Math.floor(1000 + Math.random() * 8999)}`;
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'completed',
              checkInVerifiedAt: b.checkInVerifiedAt || checkOutIso,
              checkOutVerifiedAt: b.checkOutVerifiedAt || checkOutIso,
              settlementEligibleAt: b.settlementEligibleAt || settledIso,
              settlementStatus: 'settled',
              escrowHolder: 'released_to_host',
              settledAt: settledIso,
              holdReason: `Admin Escrow +8h elapsed → Credited Host Account ${formatInrFromPaise(b.hostPayablePaise)} (Gross ${formatInrFromPaise(b.grossAmountPaise)} − Commission ${formatInrFromPaise(b.commissionPaise)})`,
            }
          : b
      )
    );
    setPayments((prev) =>
      prev.map((p) =>
        p.bookingId === bookingId
          ? {
              ...p,
              settlementStatus: 'settled',
              providerTransferId: trfId,
              escrowAccountLabel: 'Released to Owner Bank Account',
              releaseEligibilityLabel: `Admin Escrow → Owner Credited after +8h (${trfId})`,
            }
          : p
      )
    );
    if (target) {
      setNotifications((prev) => [
        {
          id: `notif_${Date.now()}`,
          recipientRole: 'host',
          category: 'payout',
          title: `Owner Account Credited • ${target.reference}`,
          body: `${formatInrFromPaise(target.hostPayablePaise)} received after 8h Admin Escrow hold (${formatInrFromPaise(target.grossAmountPaise)} gross − ${formatInrFromPaise(target.commissionPaise)} commission).`,
          createdAt: 'Just now',
          read: false,
          deepLink: `/(host)/earnings`,
        },
        ...prev,
      ]);
      showToast(
        `Owner Account Credited • ${formatInrFromPaise(target.hostPayablePaise)}`,
        `8h Escrow elapsed: ${formatInrFromPaise(target.grossAmountPaise)} − ${formatInrFromPaise(target.commissionPaise)} fee.`,
        'success',
        '/(host)/earnings'
      );
    }
  };

  const addQuickReplyTemplate = (
    title: string,
    body: string,
    category: QuickReplyTemplate['category'] = 'custom'
  ) => {
    if (!title.trim() || !body.trim()) return;
    setQuickTemplates((prev) => [
      { id: `tpl_${Date.now()}`, title: title.trim(), body: body.trim(), category },
      ...prev,
    ]);
  };

  const updateQuickReplyTemplate = (id: string, title: string, body: string) => {
    setQuickTemplates((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, title: title.trim() || t.title, body: body.trim() || t.body } : t
      )
    );
  };

  const deleteQuickReplyTemplate = (id: string) => {
    setQuickTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  const sendHostReachOut = (
    bookingId: string,
    title: string,
    message: string,
    alsoMessageChat = true
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target || !message.trim()) return;
    if (alsoMessageChat) {
      void startConversationForBooking(bookingId).then((convId) =>
        sendMessage(convId, message.trim(), undefined, 'host')
      );
    }
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        recipientRole: 'guest',
        category: 'reminder',
        title: title.trim() || `Owner Reminder • ${target.reference}`,
        body: message.trim(),
        createdAt: 'Just now',
        read: false,
        deepLink: `/(guest)/booking/${target.id}`,
      },
      ...prev,
    ]);
    showToast('Guest Reach-Out Sent', `Delivered message & reminder to ${target.guestName}.`, 'success');
  };

  const triggerDemoReminder = (
    recipientRole: 'guest' | 'host',
    preset: 'checkin' | 'checkout' | 'payout_8h' | 'request'
  ) => {
    const sampleBkg =
      bookings.find((b) => b.status === 'confirmed' || b.status === 'checked_in') || bookings[0];
    const ts = Date.now();
    if (recipientRole === 'host') {
      const map: Record<typeof preset, Omit<NotificationItem, 'id' | 'createdAt' | 'read'>> = {
        checkin: {
          recipientRole: 'host',
          category: 'reminder',
          title: `Arrival Reminder • ${sampleBkg?.guestName || 'Guest'}`,
          body: `${sampleBkg?.apartmentTitle || 'Your apartment'} check-in opens at 14:00. Verify unit assignment & smart lock code.`,
          deepLink: sampleBkg ? `/(host)/booking/${sampleBkg.id}` : '/(host)/bookings',
        },
        checkout: {
          recipientRole: 'host',
          category: 'reminder',
          title: `Check-Out Reminder • ${sampleBkg?.reference || 'RV-2026'}`,
          body: `Guest check-out due at 11:00 AM. Verify departure to start the 8-hour Admin Escrow release timer.`,
          deepLink: sampleBkg ? `/(host)/booking/${sampleBkg.id}` : '/(host)/bookings',
        },
        payout_8h: {
          recipientRole: 'host',
          category: 'payout',
          title: `8h Admin Hold Release Ready`,
          body: `8 hours elapsed since check-out! Net payout (Gross − Commission) is ready to credit your verified bank account.`,
          deepLink: '/(host)/earnings',
        },
        request: {
          recipientRole: 'host',
          category: 'booking',
          title: `Pending Request Reminder`,
          body: `Respond to pending guest booking requests within 12 hours to keep your 98% owner response rate.`,
          deepLink: '/(host)/bookings',
        },
      };
      setNotifications((prev) => [
        { id: `notif_${ts}`, createdAt: 'Just now', read: false, ...map[preset] },
        ...prev,
      ]);
    } else {
      const map: Record<typeof preset, Omit<NotificationItem, 'id' | 'createdAt' | 'read'>> = {
        checkin: {
          recipientRole: 'guest',
          category: 'reminder',
          title: `Check-In Reminder • ${sampleBkg?.apartmentTitle || 'Your Stay'}`,
          body: `Your stay starts soon! Tap to view your door access code, Wi-Fi password, and arrival notes.`,
          deepLink: sampleBkg ? `/(guest)/booking/${sampleBkg.id}` : '/(guest)/bookings',
        },
        checkout: {
          recipientRole: 'guest',
          category: 'reminder',
          title: `Check-Out Reminder • 11:00 AM`,
          body: `Please check out by 11:00 AM and leave keys inside. Your payment remains safely tracked in Admin Escrow.`,
          deepLink: sampleBkg ? `/(guest)/booking/${sampleBkg.id}` : '/(guest)/bookings',
        },
        payout_8h: {
          recipientRole: 'guest',
          category: 'payment',
          title: `Escrow Receipt & Review Reminder`,
          body: `Stay completed! Tap to view your payment receipt or rate your stay experience.`,
          deepLink: sampleBkg ? `/(guest)/booking/${sampleBkg.id}` : '/(guest)/payments',
        },
        request: {
          recipientRole: 'guest',
          category: 'booking',
          title: `Complete Payment Reminder`,
          body: `Your booking hold is waiting — complete payment to confirm your dates and unlock your check-in guide.`,
          deepLink: sampleBkg ? `/(guest)/booking/${sampleBkg.id}` : '/(guest)/bookings',
        },
      };
      setNotifications((prev) => [
        { id: `notif_${ts}`, createdAt: 'Just now', read: false, ...map[preset] },
        ...prev,
      ]);
      showToast(map[preset].title, map[preset].body, 'warning', map[preset].deepLink);
    }
  };

  const replyToReview = (reviewId: string, reply: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? { ...r, hostReply: reply.trim(), hostReplyUpdatedAt: today }
          : r
      )
    );
    showToast('Reply Saved', 'Owner response updated on public review.', 'success');
  };

  const reportReview = (reviewId: string, reason?: string) => {
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              reported: true,
              reportReason: reason?.trim() || r.reportReason || 'Flagged by owner for moderation',
            }
          : r
      )
    );
    showToast('Review Flagged', 'Sent to Admin Moderation Queue.', 'warning');
  };

  const moderateReviewByAdmin = (
    reviewId: string,
    patch: {
      hiddenByAdmin?: boolean;
      reported?: boolean;
      adminNote?: string;
      rating?: number;
      comment?: string;
      categories?: ReviewCategoryRatings;
    }
  ) => {
    const existing = reviews.find((r) => r.id === reviewId);
    if (!existing) return;
    const nextHidden = patch.hiddenByAdmin ?? existing.hiddenByAdmin ?? false;
    const nextRating = patch.rating ?? existing.rating;
    const today = new Date().toISOString().slice(0, 10);

    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              hiddenByAdmin: nextHidden,
              reported: patch.reported ?? r.reported,
              adminNote:
                patch.adminNote !== undefined ? patch.adminNote.trim() || undefined : r.adminNote,
              rating: nextRating,
              comment: patch.comment !== undefined ? patch.comment.trim() || r.comment : r.comment,
              categories: patch.categories ?? r.categories,
              updatedAt: patch.comment !== undefined || patch.rating !== undefined ? today : r.updatedAt,
            }
          : r
      )
    );

    if (!existing.hiddenByAdmin && nextHidden) {
      adjustApartmentReviewRating(existing.apartmentId, -1, -existing.rating);
    } else if (existing.hiddenByAdmin && !nextHidden) {
      adjustApartmentReviewRating(existing.apartmentId, 1, nextRating);
    } else if (!nextHidden && nextRating !== existing.rating) {
      adjustApartmentReviewRating(existing.apartmentId, 0, nextRating - existing.rating);
    }
    showToast('Admin Moderation Saved', 'Updated review visibility and rating.', 'success');
  };

  const sendMessage = (
    conversationId: string,
    text: string,
    attachmentLabel?: string,
    explicitRole?: 'guest' | 'host'
  ): { ok: boolean; error?: string } => {
    const trimmed = text.trim();
    if (!trimmed && !attachmentLabel) return { ok: false, error: 'Empty message' };

    const thread = conversations.find((c) => c.id === conversationId);
    const linkedBooking = thread
      ? bookings.find(
          (b) =>
            (thread.bookingReference && b.reference === thread.bookingReference) ||
            (b.apartmentId === thread.apartmentId && b.guestId === thread.guestId)
        )
      : undefined;
    const privacyState = getChatPrivacyState(linkedBooking);
    const validation = validateChatMessage(trimmed, attachmentLabel, privacyState);
    if (!validation.allowed) {
      const errorMsg =
        validation.reason ||
        'Message blocked by Bistro & Bed Airbnb-style chat privacy policy.';
      showToast('Chat Safety Restriction', errorMsg, 'danger');
      return { ok: false, error: errorMsg };
    }

    const senderRole: 'guest' | 'host' = explicitRole || (activeRole === 'host' ? 'host' : 'guest');
    const senderName = currentUser?.name || (senderRole === 'host' ? 'Meera Nair' : 'Aarav Kulkarni');
    const nowIso = new Date().toISOString();

    const tempMsgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        return {
          ...c,
          lastMessageAt: nowIso,
          unreadForGuest: senderRole === 'host' ? c.unreadForGuest + 1 : 0,
          unreadForHost: senderRole === 'guest' ? c.unreadForHost + 1 : 0,
          messages: [
            ...c.messages,
            {
              id: tempMsgId,
              conversationId,
              senderRole,
              senderName,
              text: trimmed || 'Shared an attachment',
              attachmentLabel,
              createdAt: nowIso,
              read: true,
            },
          ],
        };
      })
    );
    if (appMode === 'live') {
      void roamverlyApi
        .sendMessage(conversationId, trimmed, attachmentLabel)
        .then((res) => {
          const saved = res.data?.message;
          if (!saved?._id) return;
          const persistedId = String(saved._id);
          setConversations((prev) =>
            prev.map((c) =>
              c.id !== conversationId
                ? c
                : {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === tempMsgId
                        ? { ...m, id: persistedId, createdAt: saved.createdAt || m.createdAt }
                        : m
                    ),
                  }
            )
          );
        })
        .catch((err) => {
          const reason =
            err?.response?.data?.error?.message ||
            'Unable to deliver message to server right now.';
          setConversations((prev) =>
            prev.map((c) =>
              c.id !== conversationId
                ? c
                : { ...c, messages: c.messages.filter((m) => m.id !== tempMsgId) }
            )
          );
          showToast('Message Not Sent', reason, 'danger');
        });
    } else if (senderRole === 'guest') {
      setTimeout(() => {
        const replyIso = new Date().toISOString();
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== conversationId) return c;
            return {
              ...c,
              lastMessageAt: replyIso,
              unreadForHost: 0,
              messages: [
                ...c.messages,
                {
                  id: `msg_reply_${Date.now()}`,
                  conversationId,
                  senderRole: 'host',
                  senderName: c.hostName,
                  text: `Thanks for your message about ${c.apartmentTitle}! Everything is ready for your stay — let me know if you need anything else.`,
                  createdAt: replyIso,
                  read: true,
                },
              ],
            };
          })
        );
      }, 900);
    }
    return { ok: true };
  };

  const startConversationWithHost = async (apartmentId: string): Promise<string> => {
    const myGuestId = currentUser?.id || 'usr_guest_01';
    const existing = conversations.find(
      (c) => c.apartmentId === apartmentId && c.guestId === myGuestId
    );
    if (existing) return existing.id;

    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(apartmentId)) {
      try {
        const { data } = await roamverlyApi.createConversation(apartmentId);
        if (data?.conversation?._id) {
          const mapped = mapApiConversationToThread(data.conversation);
          setConversations((prev) => [mapped, ...prev.filter((c) => c.id !== mapped.id)]);
          return mapped.id;
        }
      } catch {
        // Fallback below
      }
    }

    const apt = apartments.find((a) => a.id === apartmentId) || apartments[0];
    const newId = `conv_${Date.now()}`;
    const newConv: ConversationThread = {
      id: newId,
      apartmentId: apt.id,
      apartmentTitle: apt.title,
      guestId: myGuestId,
      guestName: currentUser?.name || 'Aarav Kulkarni',
      hostId: apt.hostId,
      hostName: apt.hostName,
      unreadForGuest: 0,
      unreadForHost: 0,
      lastMessageAt: new Date().toISOString(),
      messages: [
        {
          id: `msg_${Date.now()}`,
          conversationId: newId,
          senderRole: 'host',
          senderName: apt.hostName,
          text: `Welcome to ${apt.title}! Feel free to ask about dates, Wi-Fi speeds, or check-in timings.`,
          createdAt: new Date().toISOString(),
          read: true,
        },
      ],
    };
    setConversations((prev) => [newConv, ...prev]);
    return newId;
  };

  const startConversationForBooking = async (bookingId: string): Promise<string> => {
    const bkg = bookings.find((b) => b.id === bookingId);
    if (!bkg) return conversations[0]?.id || 'conv_01';
    const existing = conversations.find(
      (c) =>
        (c.bookingReference && c.bookingReference === bkg.reference) ||
        (c.apartmentId === bkg.apartmentId && c.guestId === bkg.guestId)
    );
    if (existing) return existing.id;

    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(bkg.apartmentId)) {
      try {
        const { data } = await roamverlyApi.createConversation(bkg.apartmentId, bkg.reference);
        if (data?.conversation?._id) {
          const mapped = mapApiConversationToThread(data.conversation);
          setConversations((prev) => [mapped, ...prev.filter((c) => c.id !== mapped.id)]);
          return mapped.id;
        }
      } catch {
        // Fallback below
      }
    }

    const newId = `conv_${Date.now()}`;
    const newConv: ConversationThread = {
      id: newId,
      bookingReference: bkg.reference,
      apartmentId: bkg.apartmentId,
      apartmentTitle: bkg.apartmentTitle,
      guestId: bkg.guestId,
      guestName: bkg.guestName,
      hostId: bkg.hostId,
      hostName: bkg.hostName,
      unreadForGuest: 0,
      unreadForHost: 0,
      lastMessageAt: new Date().toISOString(),
      messages: [
        {
          id: `msg_${Date.now()}`,
          conversationId: newId,
          senderRole: 'host',
          senderName: bkg.hostName,
          text: `Hi ${bkg.guestName}, reaching out regarding your stay (${bkg.reference}) at ${bkg.apartmentTitle}.`,
          createdAt: new Date().toISOString(),
          read: true,
        },
      ],
    };
    setConversations((prev) => [newConv, ...prev]);
    return newId;
  };

  const markConversationRead = (conversationId: string, explicitRole?: 'guest' | 'host') => {
    const role = explicitRole || (activeRole === 'host' ? 'host' : 'guest');
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              unreadForGuest: role === 'guest' ? 0 : c.unreadForGuest,
              unreadForHost: role === 'host' ? 0 : c.unreadForHost,
            }
          : c
      )
    );
  };

  const notifyOwnerOfGuestInterest = (params: {
    type: 'view' | 'search';
    apartmentId: string;
    query?: string;
  }) => {
    const apt = apartments.find((a) => a.id === params.apartmentId);
    if (!apt) return;
    if (currentUser?.hostProfile?.id === apt.hostId && activeRole === 'host') return;

    const cleanQuery = params.query?.trim().slice(0, 60) || '';
    const dedupeKey = `${params.type}:${currentUser?.id || 'guest'}:${apt.id}:${cleanQuery.toLowerCase()}`;
    const nowMs = Date.now();
    const lastSentAt = interestCooldownRef.current[dedupeKey] || 0;
    if (nowMs - lastSentAt < 45000) return;
    interestCooldownRef.current[dedupeKey] = nowMs;

    const guestName = currentUser?.name || 'A traveler';
    const guestCity = currentUser?.city ? ` (${currentUser.city})` : '';
    const title =
      params.type === 'search' && cleanQuery
        ? `Guest Searched "${cleanQuery}" • ${apt.title}`
        : `Guest Viewing Your Stay • ${apt.title}`;
    const body =
      params.type === 'search' && cleanQuery
        ? `${guestName}${guestCity} searched "${cleanQuery}" and found ${apt.title} (${apt.city}).`
        : `${guestName}${guestCity} is currently viewing ${apt.title} (${apt.city}).`;

    const ownerNotif: NotificationItem = {
      id: `notif_interest_${nowMs}_${apt.id}`,
      recipientRole: 'host',
      category: 'booking',
      title,
      body,
      createdAt: 'Just now',
      read: false,
      deepLink: '/(host)/notifications',
    };

    setNotifications((prev) => [ownerNotif, ...prev]);

    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(apt.id)) {
      void roamverlyApi
        .trackApartmentInterest(apt.id, { action: params.type, query: cleanQuery || undefined })
        .catch(() => undefined);
    }

    if (activeRole === 'host' || currentUser?.isDemo) {
      const bannerTitle =
        activeRole === 'host'
          ? title
          : `Owner Alert Sent (${apt.hostName})`;
      const bannerBody =
        activeRole === 'host'
          ? body
          : `${guestName}${guestCity} ${params.type === 'search' ? `searched "${cleanQuery}" → ` : 'viewed '}${apt.title}`;
      showToast(bannerTitle, bannerBody, 'info', '/(host)/notifications');
      triggerMobileBrowserPush(bannerTitle, bannerBody);
    }
  };

  const markNotificationRead = (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
    if (appMode === 'live') {
      void roamverlyApi.markNotificationRead(notificationId).catch(() => undefined);
    }
  };

  const markAllNotificationsRead = (role: 'guest' | 'host') => {
    setNotifications((prev) =>
      prev.map((n) => (n.recipientRole === role ? { ...n, read: true } : n))
    );
    if (appMode === 'live' && !currentUser?.isDemo) {
      void roamverlyApi.markAllNotificationsRead().catch(() => undefined);
    }
  };

  const clearNotification = (notificationId: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
    if (appMode === 'live' && !currentUser?.isDemo && /^[a-f\d]{24}$/i.test(notificationId)) {
      void roamverlyApi.deleteNotification(notificationId).catch(() => undefined);
    }
  };

  const clearAllNotifications = (role: 'guest' | 'host') => {
    setNotifications((prev) => prev.filter((n) => n.recipientRole !== role));
    if (appMode === 'live' && !currentUser?.isDemo) {
      void roamverlyApi.clearNotifications(role).catch(() => undefined);
    }
  };

  const value = useMemo<AppStateContextValue>(
    () => ({
      appMode,
      setAppMode,
      isLoadingApartments,
      isAuthHydrating,
      liveApiConnected,
      refreshLiveApartments,
      fetchApartmentDetailsLive,
      fetchConversationMessagesLive,
      deleteAccountLive,
      requireAccountForActivity,
      syncLiveData,
      requestOtpLive,
      verifyOtpLive,
      loginAdminLive,
      currentUser,
      activeRole,
      apartments,
      bookings,
      payments,
      reviews,
      conversations,
      notifications,
      collections,
      savedIds,
      quickTemplates,
      zeroCommissionDemo,
      setZeroCommissionDemo,
      hasSeenOnboarding,
      completeOnboarding,
      replayOnboarding,
      activeToast,
      showToast,
      dismissToast,
      scheduleBackgroundTestNotification,
      expoPushToken,
      pushPermissionStatus,
      enableBackgroundPushNotifications,
      loginAsDemoRole,
      loginWithEmailOtp,
      logout,
      resetDemoData,
      switchRole,
      becomeHost,
      updateProfile,
      updateHostProfile,
      toggleSaved,
      addToCollection,
      removeFromCollection,
      createCollection,
      createBooking,
      createBookingLive,
      processRazorpayLive,
      simulateRazorpayPayment,
      requestGuestBookingChange,
      getCancelRefundPreviewPaise,
      cancelGuestBooking,
      submitGuestReview,
      editGuestReview,
      deleteGuestReview,
      attachGuestBookingPhoto,
      toggleListingStatus,
      saveListing,
      duplicateListing,
      deleteListing,
      toggleUnitStatus,
      addUnitToApartment,
      updateUnitDetails,
      toggleCalendarDayBlock,
      updateCalendarDay,
      updateApartmentRates,
      respondToBookingRequest,
      assignUnitToBooking,
      updateBookingRoomKey,
      shareRoomKeyWithGuest,
      toggleBookingAutoLifecycle,
      updateHostBookingDetails,
      verifyCheckIn,
      verifyCheckOut,
      markNoShow,
      createOfflineWalkInBooking,
      advanceDemoSettlementClock8h,
      replyToReview,
      reportReview,
      moderateReviewByAdmin,
      addQuickReplyTemplate,
      updateQuickReplyTemplate,
      deleteQuickReplyTemplate,
      sendHostReachOut,
      triggerDemoReminder,
      sendMessage,
      startConversationWithHost,
      startConversationForBooking,
      markConversationRead,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotification,
      clearAllNotifications,
      notifyOwnerOfGuestInterest,
    }),
    [
      appMode,
      isLoadingApartments,
      isAuthHydrating,
      liveApiConnected,
      expoPushToken,
      pushPermissionStatus,
      currentUser,
      activeRole,
      apartments,
      bookings,
      payments,
      reviews,
      conversations,
      notifications,
      collections,
      savedIds,
      quickTemplates,
      zeroCommissionDemo,
      hasSeenOnboarding,
      activeToast,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}

