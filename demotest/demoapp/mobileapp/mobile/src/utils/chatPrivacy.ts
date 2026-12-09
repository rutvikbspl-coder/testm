import { BookingRecord } from '../types/models';

export type ChatPrivacyPhase =
  | 'pre_booking'
  | 'confirmed_pre_checkin'
  | 'checked_in'
  | 'post_checkout'
  | 'closed';

export interface ChatPrivacyState {
  phase: ChatPrivacyPhase;
  badgeLabel: string;
  title: string;
  description: string;
  canViewPhone: boolean;
  canSharePhoneInChat: boolean;
  canShareDocuments: boolean;
  canShareOffPlatformContact: boolean;
}

export interface ChatValidationResult {
  allowed: boolean;
  violationType?: 'phone' | 'document' | 'off_platform';
  reason?: string;
  hint?: string;
}

export interface ChatSafetyRule {
  id: string;
  title: string;
  summary: string;
  icon: string;
}

export const CHAT_PRIVACY_CASE_STUDY: ChatSafetyRule[] = [
  {
    id: 'rule_pre_checkin',
    title: '1. No Phone Numbers or Links Pre-Check-In',
    summary:
      'Just like Airbnb, phone numbers, emails, social handles, and external payment links are blocked before check-in to prevent off-platform scams and preserve escrow protection.',
    icon: 'shield-checkmark-outline',
  },
  {
    id: 'rule_checked_in',
    title: '2. Verified Number Unlocks After Check-In',
    summary:
      'Once your stay moves to Checked In, the counterparty’s verified contact number appears in the chat banner for quick arrival or stay coordination.',
    icon: 'call-outline',
  },
  {
    id: 'rule_checked_out',
    title: '3. Number Automatically Removed After Check-Out',
    summary:
      'As soon as Check-Out completes, the contact number card is removed and phone sharing is locked again so guest & owner privacy is protected post-stay.',
    icon: 'eye-off-outline',
  },
  {
    id: 'rule_documents',
    title: '4. Never Share ID or Financial Documents in Chat',
    summary:
      'Aadhaar, PAN, Passport, Driving License, bank statements, and card numbers are always blocked in chat. Identity KYC happens strictly via Bistro & Bed’s encrypted verification.',
    icon: 'document-lock-outline',
  },
];

export const SAFE_CHAT_ATTACHMENTS: Array<{
  label: string;
  kind: string;
  roles: Array<'guest' | 'host'>;
}> = [
  {
    label: 'Arrival_Landmark_Photo.jpg',
    kind: 'Building entrance photo',
    roles: ['guest', 'host'],
  },
  {
    label: 'Parking_Bay_Map.png',
    kind: 'Parking & gate directions',
    roles: ['host'],
  },
  {
    label: 'HouseGuide_Roamverly.pdf',
    kind: 'Verified appliance & Wi-Fi guide',
    roles: ['host'],
  },
  {
    label: 'Flight_ETA_Schedule.png',
    kind: 'Arrival timing note (no ID)',
    roles: ['guest'],
  },
];

/**
 * Resolves Airbnb-style contact & document privacy permissions for a conversation
 * based on the linked booking's current lifecycle status.
 */
export function getChatPrivacyState(booking?: BookingRecord): ChatPrivacyState {
  if (!booking) {
    return {
      phase: 'pre_booking',
      badgeLabel: 'PRE-BOOKING PRIVACY',
      title: 'Phone & Document Sharing Restricted',
      description:
        'Before a confirmed check-in, phone numbers, emails, external links, and personal/ID documents cannot be shared in chat.',
      canViewPhone: false,
      canSharePhoneInChat: false,
      canShareDocuments: false,
      canShareOffPlatformContact: false,
    };
  }

  if (booking.status === 'checked_in') {
    return {
      phase: 'checked_in',
      badgeLabel: 'CHECKED IN • CONTACT ACTIVE',
      title: 'Verified Stay Phone Unlocked',
      description:
        'Direct phone info is visible during your active stay and will be automatically removed after check-out. Never share ID documents in chat.',
      canViewPhone: true,
      canSharePhoneInChat: true,
      canShareDocuments: false,
      canShareOffPlatformContact: false,
    };
  }

  if (booking.status === 'checked_out' || booking.status === 'completed') {
    return {
      phase: 'post_checkout',
      badgeLabel: 'CHECKED OUT • NUMBER REMOVED',
      title: 'Contact Number Removed Post-Stay',
      description:
        'Stay completed. Direct phone numbers have been removed from this thread and cannot be shared in chat for guest & owner privacy.',
      canViewPhone: false,
      canSharePhoneInChat: false,
      canShareDocuments: false,
      canShareOffPlatformContact: false,
    };
  }

  if (
    ['declined', 'expired', 'cancelled_by_guest', 'cancelled_by_host', 'no_show'].includes(
      booking.status
    )
  ) {
    return {
      phase: 'closed',
      badgeLabel: 'RESERVATION CLOSED • PROTECTED',
      title: 'Contact Hidden for Closed Booking',
      description:
        'Phone numbers, emails, external links, and personal documents are disabled on closed or cancelled reservations.',
      canViewPhone: false,
      canSharePhoneInChat: false,
      canShareDocuments: false,
      canShareOffPlatformContact: false,
    };
  }

  if (booking.status === 'confirmed') {
    return {
      phase: 'confirmed_pre_checkin',
      badgeLabel: 'CONFIRMED • LOCKED UNTIL CHECK-IN',
      title: 'Phone Number Unlocks at Check-In',
      description:
        'Your stay is confirmed. Direct phone info appears here once Checked In and is removed after Check-Out. Do not share IDs or documents in chat.',
      canViewPhone: false,
      canSharePhoneInChat: false,
      canShareDocuments: false,
      canShareOffPlatformContact: false,
    };
  }

  // awaiting_host_approval | awaiting_payment
  return {
    phase: 'pre_booking',
    badgeLabel: 'PENDING • PRIVACY SHIELD',
    title: 'Phone & Document Sharing Restricted',
    description:
      'Keep communication on Bistro & Bed until check-in. Direct phone info unlocks at Check-In and personal/ID documents are always blocked.',
    canViewPhone: false,
    canSharePhoneInChat: false,
    canShareDocuments: false,
    canShareOffPlatformContact: false,
  };
}

const NUMBER_WORDS =
  '(?:zero|one|two|three|four|five|six|seven|eight|nine|oh)';
const OBFUSCATED_NUMBER_WORDS_RE = new RegExp(
  `\\b${NUMBER_WORDS}(?:[\\s,.-]+${NUMBER_WORDS}){5,}\\b`,
  'i'
);

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const URL_RE = /(?:https?:\/\/|www\.|wa\.me\/|t\.me\/|upi:\/\/)\S*/i;
const DOMAIN_RE = /\b[a-z0-9-]+\.(?:com|in|org|net|io|co|me|ly|app)\b/i;
const OFF_PLATFORM_RE =
  /\b(?:whatsapp|whats\s*app|watsapp|telegram|signal\s*app|instagram|insta\s*id|snapchat|gpay|google\s*pay|phonepe|paytm|pay\s+outside|direct\s+transfer|upi\s*id)\b/i;

const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/;
const CARD_RE = /\b(?:\d{4}[\s-]?){3}\d{4}\b/;
const SENSITIVE_DOC_TEXT_RE =
  /\b(?:aadhaar|aadhar|pan\s*card|passport|driving\s*licen[cs]e|voter\s*id|bank\s*statement|passbook|cheque|credit\s*card|debit\s*card|cvv|kyc\s*doc(?:ument)?|send\s*(?:your|my)?\s*(?:id|doc|document|pdf)|share\s*(?:your|my)?\s*(?:id|doc|document|pdf)|upload\s*(?:your|my)?\s*(?:id|doc|document))\b/i;

const APPROVED_GUIDE_ATTACHMENTS = new Set([
  'checking_map_cedarcourt.pdf',
  'checkin_map_cedarcourt.pdf',
  'houseguide_roamverly.pdf',
  'arrival_landmark_photo.jpg',
  'parking_bay_map.png',
  'flight_eta_schedule.png',
  'arrival_itinerary.jpg',
]);

const BLOCKED_DOC_ATTACHMENT_RE =
  /(?:aadhaar|aadhar|pan|passport|licen[cs]e|voter|kyc|id_card|idproof|id_proof|bank|statement|card|cvv|passbook|upi_qr|qr_code|\.(?:pdf|doc|docx|xls|xlsx|txt|zip))$/i;

/**
 * Strips safe non-phone patterns (booking refs, ISO dates, currency amounts, times)
 * before running phone-number detection so valid stay messages never trigger false positives.
 */
function stripSafeNumericTokens(text: string): string {
  return text
    .replace(/\bRV-\d{4}-\d{3,6}\b/gi, ' ')
    .replace(/\b20\d{2}[-/]\d{1,2}[-/]\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[-/]\d{1,2}[-/]20\d{2}\b/g, ' ')
    .replace(/(?:₹|rs\.?|inr)\s*\d[\d,]*(?:\.\d{1,2})?/gi, ' ')
    .replace(/\b\d{1,2}:\d{2}\b/g, ' ');
}

function containsPhoneNumber(text: string): boolean {
  const cleaned = stripSafeNumericTokens(text);
  // 1) Explicit international/country prefix or grouped phone patterns
  const phonePattern =
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,5}/g;
  const matches = cleaned.match(phonePattern) || [];
  for (const match of matches) {
    const digitsOnly = match.replace(/\D/g, '');
    // Indian mobile (10 digits), landline with STD (10-11), international (8-15)
    if (digitsOnly.length >= 8 && digitsOnly.length <= 15) {
      return true;
    }
  }
  // 2) Spaced single-digit sequences like "9 8 4 5 0 1 1 2 2 3"
  const spacedDigits = cleaned.match(/(?:\d[\s._-]*){8,15}/g) || [];
  for (const seq of spacedDigits) {
    const count = seq.replace(/\D/g, '').length;
    if (count >= 8 && count <= 15) return true;
  }
  // 3) Obfuscated spelled-out phone digits
  if (OBFUSCATED_NUMBER_WORDS_RE.test(cleaned)) {
    return true;
  }
  return false;
}

function isBlockedDocumentAttachment(attachmentLabel?: string): boolean {
  if (!attachmentLabel) return false;
  const clean = attachmentLabel.trim();
  if (!clean) return false;
  if (APPROVED_GUIDE_ATTACHMENTS.has(clean.toLowerCase())) return false;
  return BLOCKED_DOC_ATTACHMENT_RE.test(clean);
}

/**
 * Validates a chat message & optional attachment against Airbnb-style privacy rules.
 */
export function validateChatMessage(
  text: string,
  attachmentLabel: string | undefined,
  privacyState: ChatPrivacyState
): ChatValidationResult {
  const trimmed = text.trim();

  // 1. Always block personal/ID/financial documents & sensitive ID numbers
  if (isBlockedDocumentAttachment(attachmentLabel)) {
    return {
      allowed: false,
      violationType: 'document',
      reason:
        'Personal or ID documents cannot be shared in chat. Only verified stay guides and landmark photos are allowed.',
      hint: 'Use Bistro & Bed’s encrypted KYC flow instead of sending IDs or PDFs in chat.',
    };
  }

  if (
    AADHAAR_RE.test(trimmed) ||
    PAN_RE.test(trimmed.toUpperCase()) ||
    CARD_RE.test(trimmed) ||
    SENSITIVE_DOC_TEXT_RE.test(trimmed)
  ) {
    return {
      allowed: false,
      violationType: 'document',
      reason:
        'Do not share Aadhaar, PAN, Passport, Driving License, bank cards, or ID documents in chat.',
      hint: 'For safety & privacy, all identity verification stays inside Bistro & Bed KYC.',
    };
  }

  // 2. Always block emails, external URLs, and off-platform payment/chat handles
  if (
    !privacyState.canShareOffPlatformContact &&
    (EMAIL_RE.test(trimmed) ||
      URL_RE.test(trimmed) ||
      DOMAIN_RE.test(trimmed) ||
      OFF_PLATFORM_RE.test(trimmed))
  ) {
    return {
      allowed: false,
      violationType: 'off_platform',
      reason:
        'Emails, external links, and outside messaging/payment apps (WhatsApp, UPI links, etc.) are blocked in chat.',
      hint: 'Keep all messages and payments inside Bistro & Bed to stay protected.',
    };
  }

  // 3. Block phone numbers before check-in AND after check-out / closed
  if (!privacyState.canSharePhoneInChat && containsPhoneNumber(trimmed)) {
    const isPost =
      privacyState.phase === 'post_checkout' || privacyState.phase === 'closed';
    return {
      allowed: false,
      violationType: 'phone',
      reason: isPost
        ? 'Phone numbers cannot be shared after check-out. Contact details are removed post-stay for privacy.'
        : 'Phone numbers cannot be shared before check-in. Verified contact info unlocks automatically after check-in.',
      hint: isPost
        ? 'Use Bistro & Bed Support if you need post-stay assistance.'
        : 'Coordinate arrival ETA here in chat — your number unlocks once Checked In.',
    };
  }

  return { allowed: true };
}

/**
 * Redacts phone numbers / emails in displayed message history when outside the active Checked-In window.
 */
export function redactMessageForPrivacy(
  text: string,
  privacyState: ChatPrivacyState
): string {
  if (!text) return text;
  const emailReplacement = '[Email hidden for privacy]';
  let result = text.replace(EMAIL_RE, emailReplacement);

  if (!privacyState.canViewPhone) {
    const phoneReplacement =
      privacyState.phase === 'post_checkout' || privacyState.phase === 'closed'
        ? '[Number removed after check-out]'
        : '[Number hidden until check-in]';

    const cleaned = stripSafeNumericTokens(result);
    const matches =
      cleaned.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,5}/g) ||
      [];
    for (const raw of matches) {
      const digits = raw.replace(/\D/g, '');
      if (digits.length >= 8 && digits.length <= 15) {
        result = result.split(raw.trim()).join(phoneReplacement);
      }
    }
    if (OBFUSCATED_NUMBER_WORDS_RE.test(result)) {
      result = result.replace(OBFUSCATED_NUMBER_WORDS_RE, phoneReplacement);
    }
  }

  return result;
}

