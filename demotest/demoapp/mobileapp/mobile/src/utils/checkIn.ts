import * as Clipboard from 'expo-clipboard';
import { Platform } from 'react-native';
import { AccessMethod, ApartmentListing, BookingRecord } from '../types/models';

export const ACCESS_METHODS: AccessMethod[] = [
  'Smart Keyless Lock',
  'Keypad PIN',
  'Lockbox Key',
  'Concierge Key',
];

/**
 * Generates a unique 4-digit room access PIN or lockbox code per booking.
 */
export function generateRoomAccessCode(defaultCode?: string): string {
  const digits = String(Math.floor(1000 + Math.random() * 8999));
  if (defaultCode && defaultCode.toLowerCase().includes('lockbox')) {
    return `Lockbox ${digits}`;
  }
  return `${digits}#`;
}

/**
 * Resolves the effective unit-wise check-in guide (merging per-unit overrides over apartment defaults).
 */
export function resolveUnitGuide(apt: ApartmentListing, unitId?: string) {
  const unit = unitId ? apt.units.find((u) => u.id === unitId) : undefined;
  const uGuide = unit?.checkInGuide;
  const rawAccessCode = uGuide?.accessCode?.trim() || apt.checkInGuide.accessCode;
  const accessMethod: AccessMethod =
    uGuide?.accessMethod ||
    apt.checkInGuide.accessMethod ||
    (rawAccessCode.toLowerCase().includes('lockbox')
      ? 'Lockbox Key'
      : 'Smart Keyless Lock');
  return {
    unit,
    accessMethod,
    accessCode: rawAccessCode,
    wifiName: uGuide?.wifiName?.trim() || apt.checkInGuide.wifiName,
    wifiPassword: uGuide?.wifiPassword?.trim() || apt.checkInGuide.wifiPassword,
    arrivalNotes: uGuide?.arrivalNotes?.trim() || apt.checkInGuide.arrivalNotes,
    hasUnitOverride: Boolean(
      uGuide &&
        (uGuide.accessCode ||
          uGuide.wifiName ||
          uGuide.wifiPassword ||
          uGuide.arrivalNotes ||
          uGuide.accessMethod)
    ),
  };
}

/**
 * Resolves the effective room key, Wi-Fi details, and unlock visibility for a booking.
 */
export function resolveBookingAccessDetails(booking: BookingRecord, apt: ApartmentListing) {
  const guide = resolveUnitGuide(apt, booking.unitId);
  const roomAccessCode = booking.roomAccessCode?.trim() || guide.accessCode;
  const isPaidOrConfirmed = ['confirmed', 'checked_in', 'checked_out', 'completed'].includes(
    booking.status
  );
  const isUnlocked =
    booking.keyShareStatus === 'locked'
      ? false
      : booking.keyShareStatus === 'unlocked'
      ? true
      : isPaidOrConfirmed;

  return {
    accessMethod: guide.accessMethod,
    roomAccessCode,
    unitDefaultCode: guide.accessCode,
    wifiName: guide.wifiName,
    wifiPassword: guide.wifiPassword,
    arrivalNotes: guide.arrivalNotes,
    hasUnitOverride: guide.hasUnitOverride,
    isPaidOrConfirmed,
    isUnlocked,
  };
}

/**
 * Formats a shareable check-in guide with room door code and Wi-Fi password.
 */
export function formatCheckInGuideText(
  apt: ApartmentListing,
  booking?: BookingRecord
): string {
  const guide = resolveUnitGuide(apt, booking?.unitId);
  const accessCode = booking
    ? resolveBookingAccessDetails(booking, apt).roomAccessCode
    : guide.accessCode;
  const unitLine = booking?.unitCode ? `\n• Unit / Room: ${booking.unitCode}` : '';
  return (
    `Check-In Guide for ${apt.title}:` +
    `${unitLine}` +
    `\n• Address: ${apt.address}` +
    `\n• Check-in: ${apt.checkInTime} | Check-out: ${apt.checkOutTime}` +
    `\n• Room Key / Door Code (${guide.accessMethod}): ${accessCode}` +
    `\n• Wi-Fi Network: ${guide.wifiName}` +
    `\n• Wi-Fi Password: ${guide.wifiPassword}` +
    `\n• Arrival Notes: ${guide.arrivalNotes}`
  );
}

/**
 * Combines a YYYY-MM-DD date string and HH:mm time string into a local Date.
 */
export function combineLocalDateAndTime(isoDate: string, hhmm: string, fallback = '14:00'): Date | null {
  const dateParts = isoDate.trim().split('-').map(Number);
  if (dateParts.length !== 3 || dateParts.some(isNaN)) return null;
  const cleanTime = /^\d{1,2}:\d{2}$/.test(hhmm.trim()) ? hhmm.trim() : fallback;
  const [hour, minute] = cleanTime.split(':').map(Number);
  return new Date(dateParts[0], dateParts[1] - 1, dateParts[2], hour, minute, 0, 0);
}

/**
 * Returns Airbnb-style automatic check-in / check-out schedule status for a booking.
 */
export function getStayScheduleInfo(
  booking: BookingRecord,
  apt: ApartmentListing,
  now: Date = new Date()
) {
  const autoEnabled = booking.autoCheckInOut ?? apt.autoCheckInOut ?? true;
  const scheduledCheckInAt = combineLocalDateAndTime(booking.checkInDate, apt.checkInTime, '14:00');
  const scheduledCheckOutAt = combineLocalDateAndTime(booking.checkOutDate, apt.checkOutTime, '11:00');
  const isPastCheckIn = Boolean(scheduledCheckInAt && now.getTime() >= scheduledCheckInAt.getTime());
  const isPastCheckOut = Boolean(scheduledCheckOutAt && now.getTime() >= scheduledCheckOutAt.getTime());

  const formatSourceLabel = (src?: BookingRecord['checkInSource']) => {
    if (src === 'auto_schedule') return 'Auto (Schedule)';
    if (src === 'guest_self') return 'Guest Self Check-in/out';
    if (src === 'host_manual') return 'Host Verified';
    return undefined;
  };

  return {
    autoEnabled,
    scheduledCheckInAt,
    scheduledCheckOutAt,
    isPastCheckIn,
    isPastCheckOut,
    checkInSourceLabel: formatSourceLabel(booking.checkInSource),
    checkOutSourceLabel: formatSourceLabel(booking.checkOutSource),
  };
}

/**
 * Copies text across iOS, Android, and Web safely.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

