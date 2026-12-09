import {
  ApartmentListing,
  ApartmentUnit,
  BookingStatus,
  CalendarOverride,
  PaymentStatus,
  SettlementStatus,
} from '../types/models';
import { BrandColors, SemanticColors } from '../theme/tokens';

/**
 * Formats integer paise to INR string without floating-point rounding bugs.
 * Example: 1000000 -> "₹10,000"
 */
export function formatInrFromPaise(paise: number): string {
  const isNegative = paise < 0;
  const absRupees = Math.round(Math.abs(paise) / 100);
  const formatted = absRupees.toLocaleString('en-IN');
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function formatFullDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateTime(isoString: string): string {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isValidIsoDate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) return false;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidIsoDateRange(checkIn: string, checkOut: string): boolean {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) return false;
  const start = new Date(`${checkIn.trim()}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut.trim()}T00:00:00Z`).getTime();
  return end > start;
}

export function addDaysIso(isoDate: string, days: number): string {
  const base = isValidIsoDate(isoDate) ? isoDate.trim() : '2026-12-10';
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getEachStayDate(checkIn: string, checkOut: string): string[] {
  if (!isValidIsoDateRange(checkIn, checkOut)) return [];
  const nights = Math.min(45, calculateNights(checkIn, checkOut));
  return Array.from({ length: nights }, (_, i) => addDaysIso(checkIn, i));
}

export function calculateNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn.trim()}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut.trim()}T00:00:00Z`).getTime();
  if (isNaN(start) || isNaN(end) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export function calculateCommissionPaise(
  grossPaise: number,
  fixedCommissionPaise: number
): number {
  if (fixedCommissionPaise <= 0) return 0;
  return Math.min(grossPaise, fixedCommissionPaise);
}

export function getUnitBaseNightlyRatePaise(apt: ApartmentListing, unitId?: string): number {
  const unit = unitId ? apt.units.find((u) => u.id === unitId) : undefined;
  return unit?.nightlyRatePaise && unit.nightlyRatePaise > 0
    ? unit.nightlyRatePaise
    : apt.nightlyRatePaise;
}

export function isUnitAvailableOnDate(
  apt: ApartmentListing,
  isoDate: string,
  unit: ApartmentUnit
): boolean {
  if (unit.status !== 'active') return false;
  const unitOv = unit.calendarOverrides?.[isoDate];
  if (unitOv) return unitOv.status === 'available';
  const propOv = apt.calendarOverrides[isoDate];
  if (propOv && (propOv.status === 'blocked' || propOv.status === 'booked')) return false;
  return true;
}

export function isApartmentDateUnavailable(
  apt: ApartmentListing,
  isoDate: string,
  unitId?: string
): boolean {
  if (unitId) {
    const unit = apt.units.find((u) => u.id === unitId);
    if (!unit) return false;
    return !isUnitAvailableOnDate(apt, isoDate, unit);
  }
  if (apt.units.length > 0) {
    return !apt.units.some((u) => isUnitAvailableOnDate(apt, isoDate, u));
  }
  const propOv = apt.calendarOverrides[isoDate];
  return Boolean(propOv && (propOv.status === 'blocked' || propOv.status === 'booked'));
}

export function getEffectiveCalendarOverride(
  apt: ApartmentListing,
  isoDate: string,
  unitId?: string
): CalendarOverride | undefined {
  if (unitId) {
    const unit = apt.units.find((u) => u.id === unitId);
    const unitOv = unit?.calendarOverrides?.[isoDate];
    if (unitOv) return unitOv;
  }
  return apt.calendarOverrides[isoDate];
}

/**
 * Returns the nightly rate in paise for a given YYYY-MM-DD date, respecting
 * per-unit overrides, host custom per-date calendar overrides, unit base rate, weekend rates, then base rate.
 */
export function getNightlyRateForDatePaise(
  apt: ApartmentListing,
  isoDate: string,
  unitId?: string
): number {
  const unit = unitId ? apt.units.find((u) => u.id === unitId) : undefined;
  const unitOv = unit?.calendarOverrides?.[isoDate];
  if (unitOv?.customNightlyPaise && unitOv.customNightlyPaise > 0) {
    return unitOv.customNightlyPaise;
  }
  const propOv = apt.calendarOverrides[isoDate];
  if (propOv?.customNightlyPaise && propOv.customNightlyPaise > 0) {
    return propOv.customNightlyPaise;
  }
  const baseNightly = getUnitBaseNightlyRatePaise(apt, unitId);
  if (isValidIsoDate(isoDate)) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (dayOfWeek === 5 || dayOfWeek === 6) {
      if (unit?.nightlyRatePaise && unit.nightlyRatePaise > 0) {
        if (apt.weekendRatePaise > apt.nightlyRatePaise) {
          return Math.round(baseNightly * (apt.weekendRatePaise / Math.max(1, apt.nightlyRatePaise)));
        }
        return baseNightly;
      }
      if (apt.weekendRatePaise > 0) {
        return apt.weekendRatePaise;
      }
    }
  }
  return baseNightly;
}

/**
 * Shared stay quote calculator used consistently across Listing Detail, Booking Summary,
 * Create Booking, and Date Change flows.
 */
export function calculateStayQuote(
  apt: ApartmentListing,
  checkInDate: string,
  checkOutDate: string,
  promoCode?: string,
  unitId?: string,
  proGuestDiscountPct = 0
): {
  nights: number;
  nightlySubtotalPaise: number;
  cleaningFeePaise: number;
  discountPaise: number;
  proGuestDiscountPaise: number;
  totalPaise: number;
  hasCustomOrWeekendRate: boolean;
} {
  const valid = isValidIsoDateRange(checkInDate, checkOutDate);
  const dates = valid ? getEachStayDate(checkInDate, checkOutDate) : [];
  const nights = valid ? calculateNights(checkInDate, checkOutDate) : 1;
  const effectiveBase = getUnitBaseNightlyRatePaise(apt, unitId);

  let nightlySubtotalPaise = 0;
  let hasCustomOrWeekendRate = false;
  if (dates.length > 0) {
    for (const dt of dates) {
      const rate = getNightlyRateForDatePaise(apt, dt, unitId);
      if (rate !== effectiveBase) hasCustomOrWeekendRate = true;
      nightlySubtotalPaise += rate;
    }
  } else {
    nightlySubtotalPaise = effectiveBase * nights;
  }

  const cleaningFeePaise = apt.cleaningFeePaise;
  const cleanPromo = promoCode?.trim().toUpperCase();
  const baseDiscountPaise =
    cleanPromo === 'ROAM500'
      ? 50000
      : nights >= 7
      ? Math.round((nightlySubtotalPaise * apt.longStayDiscountPct) / 100)
      : 0;

  const proGuestDiscountPaise =
    proGuestDiscountPct > 0
      ? Math.round((nightlySubtotalPaise * proGuestDiscountPct) / 100)
      : 0;
  const discountPaise = baseDiscountPaise + proGuestDiscountPaise;

  const totalPaise = Math.max(10000, nightlySubtotalPaise + cleaningFeePaise - discountPaise);
  return {
    nights,
    nightlySubtotalPaise,
    cleaningFeePaise,
    discountPaise,
    proGuestDiscountPaise,
    totalPaise,
    hasCustomOrWeekendRate,
  };
}

export function getBookingStatusMeta(status: BookingStatus): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (status) {
    case 'awaiting_host_approval':
      return { label: 'Awaiting Owner', bg: SemanticColors.warningSoft, fg: SemanticColors.warning };
    case 'awaiting_payment':
      return { label: 'Awaiting Payment', bg: BrandColors.warmGoldSoft, fg: BrandColors.warmGoldDark };
    case 'confirmed':
      return { label: 'Confirmed', bg: SemanticColors.infoSoft, fg: SemanticColors.info };
    case 'checked_in':
      return { label: 'Checked In', bg: SemanticColors.successSoft, fg: SemanticColors.success };
    case 'checked_out':
      return { label: 'Checked Out', bg: '#E6EEF8', fg: BrandColors.deepNavy };
    case 'completed':
      return { label: 'Completed', bg: SemanticColors.successSoft, fg: SemanticColors.success };
    case 'declined':
    case 'expired':
    case 'cancelled_by_guest':
    case 'cancelled_by_host':
    case 'no_show':
      return {
        label:
          status === 'declined'
            ? 'Declined'
            : status === 'expired'
            ? 'Expired'
            : status === 'no_show'
            ? 'No-Show'
            : 'Cancelled',
        bg: SemanticColors.dangerSoft,
        fg: SemanticColors.danger,
      };
  }
}

export function getPaymentStatusMeta(status: PaymentStatus): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (status) {
    case 'captured':
      return { label: 'Captured', bg: SemanticColors.successSoft, fg: SemanticColors.success };
    case 'pending':
    case 'created':
      return { label: status === 'pending' ? 'Pending' : 'Created', bg: SemanticColors.warningSoft, fg: SemanticColors.warning };
    case 'failed':
      return { label: 'Failed', bg: SemanticColors.dangerSoft, fg: SemanticColors.danger };
    case 'partially_refunded':
      return { label: 'Partial Refund', bg: SemanticColors.infoSoft, fg: SemanticColors.info };
    case 'refunded':
      return { label: 'Refunded', bg: SemanticColors.surfaceMuted, fg: SemanticColors.textSecondary };
  }
}

export function getSettlementStatusMeta(status: SettlementStatus): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (status) {
    case 'held':
      return { label: 'Admin Escrow (8h)', bg: SemanticColors.warningSoft, fg: SemanticColors.warning };
    case 'eligible':
      return { label: 'Eligible (8h+)', bg: SemanticColors.infoSoft, fg: SemanticColors.info };
    case 'processing':
      return { label: 'Processing', bg: BrandColors.warmGoldSoft, fg: BrandColors.warmGoldDark };
    case 'settled':
      return { label: 'Owner Received', bg: SemanticColors.successSoft, fg: SemanticColors.success };
    case 'failed':
      return { label: 'Failed', bg: SemanticColors.dangerSoft, fg: SemanticColors.danger };
  }
}

