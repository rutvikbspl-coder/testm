export type StayChatPhase =
  | 'pre_booking'
  | 'confirmed_pre_checkin'
  | 'checked_in'
  | 'post_checkout'
  | 'closed';

export function resolveStayChatPhase(bookingStatus?: string): StayChatPhase {
  if (bookingStatus === 'checked_in') return 'checked_in';
  if (bookingStatus === 'checked_out' || bookingStatus === 'completed') return 'post_checkout';
  if (
    bookingStatus &&
    ['declined', 'expired', 'cancelled_by_guest', 'cancelled_by_host', 'no_show'].includes(
      bookingStatus
    )
  ) {
    return 'closed';
  }
  if (bookingStatus === 'confirmed') return 'confirmed_pre_checkin';
  return 'pre_booking';
}

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const URL_RE = /(?:https?:\/\/|www\.|wa\.me\/|t\.me\/|upi:\/\/)\S*/i;
const OFF_PLATFORM_RE =
  /\b(?:whatsapp|whats\s*app|telegram|instagram|snapchat|gpay|phonepe|paytm|pay\s+outside|upi\s*id)\b/i;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/;
const CARD_RE = /\b(?:\d{4}[\s-]?){3}\d{4}\b/;
const SENSITIVE_DOC_TEXT_RE =
  /\b(?:aadhaar|aadhar|pan\s*card|passport|driving\s*licen[cs]e|voter\s*id|bank\s*statement|passbook|credit\s*card|debit\s*card|cvv|kyc\s*doc(?:ument)?|send\s*(?:your|my)?\s*(?:id|doc|document|pdf)|share\s*(?:your|my)?\s*(?:id|doc|document|pdf))\b/i;

function stripSafeNumericTokens(text: string): string {
  return text
    .replace(/\bRV-\d{4}-\d{3,6}\b/gi, ' ')
    .replace(/\b20\d{2}[-/]\d{1,2}[-/]\d{1,2}\b/g, ' ')
    .replace(/(?:₹|rs\.?|inr)\s*\d[\d,]*(?:\.\d{1,2})?/gi, ' ')
    .replace(/\b\d{1,2}:\d{2}\b/g, ' ');
}

function containsPhoneNumber(text: string): boolean {
  const cleaned = stripSafeNumericTokens(text);
  const matches =
    cleaned.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,5}/g) || [];
  return matches.some((m) => {
    const digits = m.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 15;
  });
}

export function validateServerChatMessage(
  text: string,
  attachmentUrl: string | undefined,
  bookingStatus?: string
): { allowed: boolean; reason?: string } {
  const phase = resolveStayChatPhase(bookingStatus);

  if (
    attachmentUrl &&
    /(?:aadhaar|aadhar|pan|passport|licen[cs]e|voter|kyc|id_card|bank|statement|cvv|\.(?:doc|docx|xls|xlsx|zip))$/i.test(
      attachmentUrl
    )
  ) {
    return {
      allowed: false,
      reason: 'Personal or ID documents cannot be shared in chat.',
    };
  }

  if (
    AADHAAR_RE.test(text) ||
    PAN_RE.test(text.toUpperCase()) ||
    CARD_RE.test(text) ||
    SENSITIVE_DOC_TEXT_RE.test(text)
  ) {
    return {
      allowed: false,
      reason: 'Do not share Aadhaar, PAN, Passport, bank cards, or personal documents in chat.',
    };
  }

  if (EMAIL_RE.test(text) || URL_RE.test(text) || OFF_PLATFORM_RE.test(text)) {
    return {
      allowed: false,
      reason: 'Emails, external links, and off-platform payment/chat handles are blocked in chat.',
    };
  }

  if (phase !== 'checked_in' && containsPhoneNumber(text)) {
    return {
      allowed: false,
      reason:
        phase === 'post_checkout' || phase === 'closed'
          ? 'Phone numbers cannot be shared after check-out.'
          : 'Phone numbers cannot be shared before check-in.',
    };
  }

  return { allowed: true };
}

