import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';
import { ApartmentListing } from '../types/models';
import {
  addDaysIso,
  calculateNights,
  formatInrFromPaise,
  formatShortDate,
  getEachStayDate,
  getNightlyRateForDatePaise,
  isApartmentDateUnavailable,
  isValidIsoDateRange,
} from '../utils/format';

interface MonthDef {
  year: number;
  monthIndex: number; // 0-based
  label: string;
  days: number;
}

const MONTHS: MonthDef[] = [
  { year: 2026, monthIndex: 11, label: 'December 2026', days: 31 },
  { year: 2027, monthIndex: 0, label: 'January 2027', days: 31 },
  { year: 2027, monthIndex: 1, label: 'February 2027', days: 28 },
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function AirbnbDateRangePicker({
  checkInDate,
  checkOutDate,
  onChangeRange,
  apartment,
  unitId,
  label = 'Select Stay Dates',
  allowBlockedDates = false,
}: {
  checkInDate: string;
  checkOutDate: string;
  onChangeRange: (checkIn: string, checkOut: string) => void;
  apartment?: ApartmentListing;
  unitId?: string;
  label?: string;
  allowBlockedDates?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draftIn, setDraftIn] = useState(checkInDate);
  const [draftOut, setDraftOut] = useState(checkOutDate);
  const [monthIdx, setMonthIdx] = useState(0);
  const [rangeError, setRangeError] = useState<string | undefined>();

  const valid = isValidIsoDateRange(checkInDate, checkOutDate);
  const nights = valid ? calculateNights(checkInDate, checkOutDate) : 0;

  const draftValid = isValidIsoDateRange(draftIn, draftOut);
  const draftNights = draftValid ? calculateNights(draftIn, draftOut) : 0;

  const openModal = () => {
    setDraftIn(checkInDate);
    setDraftOut(checkOutDate);
    setRangeError(undefined);
    if (checkInDate.startsWith('2027-01')) setMonthIdx(1);
    else if (checkInDate.startsWith('2027-02')) setMonthIdx(2);
    else setMonthIdx(0);
    setOpen(true);
  };

  const month = MONTHS[monthIdx];
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(month.year, month.monthIndex, 1)).getUTCDay();
    const cells: (string | null)[] = Array.from({ length: firstWeekday }, () => null);
    for (let d = 1; d <= month.days; d++) {
      const mStr = String(month.monthIndex + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push(`${month.year}-${mStr}-${dStr}`);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [month]);

  const isDateUnavailable = (iso: string) => {
    if (!apartment || allowBlockedDates) return false;
    return isApartmentDateUnavailable(apartment, iso, unitId);
  };

  const handleDayTap = (iso: string) => {
    setRangeError(undefined);
    if (isDateUnavailable(iso)) {
      setRangeError(`${formatShortDate(iso)} is unavailable.`);
      return;
    }

    // Start new selection if no start, or both start & end already selected, or tapped before start
    if (!draftIn || (draftIn && draftOut) || iso <= draftIn) {
      setDraftIn(iso);
      setDraftOut('');
      return;
    }

    // Setting check-out: validate no unavailable night in between
    const span = getEachStayDate(draftIn, iso);
    const blockedInSpan = span.find((d) => isDateUnavailable(d));
    if (blockedInSpan) {
      setRangeError(`Range includes unavailable date (${formatShortDate(blockedInSpan)}). Pick earlier checkout or new check-in.`);
      return;
    }
    setDraftOut(iso);
  };

  const applyQuickNights = (n: number) => {
    const start = draftIn || checkInDate || '2026-12-10';
    const nextOut = addDaysIso(start, n);
    if (apartment && !allowBlockedDates) {
      const blocked = getEachStayDate(start, nextOut).find((d) => isDateUnavailable(d));
      if (blocked) {
        setRangeError(`Cannot apply ${n} nights — ${formatShortDate(blocked)} is unavailable.`);
        return;
      }
    }
    setRangeError(undefined);
    setDraftIn(start);
    setDraftOut(nextOut);
  };

  const handleApply = () => {
    const finalOut = draftOut || (draftIn ? addDaysIso(draftIn, 1) : '');
    if (!isValidIsoDateRange(draftIn, finalOut)) {
      setRangeError('Select both check-in and check-out dates.');
      return;
    }
    onChangeRange(draftIn, finalOut);
    setOpen(false);
  };

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TouchableOpacity activeOpacity={0.85} onPress={openModal} style={styles.triggerCard}>
        <View style={styles.dateBox}>
          <Text style={styles.dateTag}>CHECK-IN</Text>
          <Text style={styles.dateValue}>{checkInDate ? formatShortDate(checkInDate) : 'Add date'}</Text>
        </View>
        <View style={styles.nightsPill}>
          <Ionicons name="moon-outline" size={12} color={BrandColors.warmGoldDark} />
          <Text style={styles.nightsPillText}>
            {nights > 0 ? `${nights}N` : 'Pick'}
          </Text>
        </View>
        <View style={[styles.dateBox, { alignItems: 'flex-end' }]}>
          <Text style={styles.dateTag}>CHECK-OUT</Text>
          <Text style={styles.dateValue}>{checkOutDate ? formatShortDate(checkOutDate) : 'Add date'}</Text>
        </View>
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.modalBackdrop}>
          <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
            <View style={styles.sheetHeader}>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color={BrandColors.deepNavy} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>
                  {draftValid
                    ? `${draftNights} ${draftNights === 1 ? 'night' : 'nights'}`
                    : draftIn
                    ? 'Select check-out date'
                    : 'Select check-in date'}
                </Text>
                <Text style={styles.sheetSub}>
                  {draftIn ? formatShortDate(draftIn) : 'Check-in'} →{' '}
                  {draftOut ? formatShortDate(draftOut) : 'Check-out'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setDraftIn('');
                  setDraftOut('');
                  setRangeError(undefined);
                }}
              >
                <Text style={styles.clearLink}>Clear</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.monthTabs}>
              {MONTHS.map((m, idx) => (
                <TouchableOpacity
                  key={m.label}
                  onPress={() => setMonthIdx(idx)}
                  style={[styles.monthTab, monthIdx === idx && styles.monthTabActive]}
                >
                  <Text style={[styles.monthTabText, monthIdx === idx && styles.monthTabTextActive]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((w) => (
                <Text key={w} style={styles.weekDay}>
                  {w}
                </Text>
              ))}
            </View>

            <ScrollView contentContainerStyle={styles.grid}>
              {calendarCells.map((iso, idx) => {
                if (!iso) {
                  return <View key={`empty_${idx}`} style={styles.emptyCell} />;
                }
                const unavailable = isDateUnavailable(iso);
                const isStart = draftIn === iso;
                const isEnd = draftOut === iso;
                const inRange = Boolean(draftIn && draftOut && iso > draftIn && iso < draftOut);
                const ratePaise = apartment ? getNightlyRateForDatePaise(apartment, iso, unitId) : null;

                return (
                  <TouchableOpacity
                    key={iso}
                    disabled={unavailable}
                    onPress={() => handleDayTap(iso)}
                    style={[
                      styles.dayCell,
                      inRange && styles.dayInRange,
                      (isStart || isEnd) && styles.dayEdge,
                      unavailable && styles.dayDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        inRange && styles.dayInRangeText,
                        (isStart || isEnd) && styles.dayEdgeText,
                        unavailable && styles.dayDisabledText,
                      ]}
                    >
                      {Number(iso.slice(-2))}
                    </Text>
                    {ratePaise ? (
                      <Text
                        style={[
                          styles.dayRate,
                          (isStart || isEnd) && { color: BrandColors.warmGold },
                          unavailable && { color: SemanticColors.textMuted },
                        ]}
                        numberOfLines={1}
                      >
                        {unavailable ? '✕' : formatInrFromPaise(ratePaise)}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {rangeError ? <Text style={styles.errorText}>{rangeError}</Text> : null}

            <View style={styles.presetRow}>
              {[1, 2, 3, 7].map((n) => (
                <TouchableOpacity
                  key={n}
                  onPress={() => applyQuickNights(n)}
                  style={[styles.presetChip, draftNights === n && styles.presetChipActive]}
                >
                  <Text style={[styles.presetText, draftNights === n && styles.presetTextActive]}>
                    {n} {n === 1 ? 'Night' : 'Nights'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.sheetFooter}>
              <TouchableOpacity
                onPress={handleApply}
                style={[styles.applyBtn, !draftIn && { opacity: 0.5 }]}
                disabled={!draftIn}
              >
                <Text style={styles.applyBtnText}>
                  {draftValid
                    ? `Apply ${formatShortDate(draftIn)} → ${formatShortDate(draftOut)} (${draftNights}N)`
                    : 'Confirm Dates'}
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: Spacing.sm },
  fieldLabel: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    fontWeight: '700',
    marginBottom: 6,
  },
  triggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
  },
  dateBox: { flex: 1 },
  dateTag: { fontSize: 10, fontWeight: '800', color: SemanticColors.textMuted, letterSpacing: 0.5 },
  dateValue: { ...Typography.bodySemi, color: BrandColors.deepNavy, marginTop: 2 },
  nightsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.warmGoldSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  nightsPillText: { fontSize: 11, fontWeight: '800', color: BrandColors.deepNavy },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: BrandColors.white,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    maxHeight: '90%',
    paddingBottom: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: { ...Typography.h2, color: BrandColors.deepNavy },
  sheetSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 1 },
  clearLink: { ...Typography.bodySemi, color: BrandColors.warmGoldDark },
  monthTabs: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  monthTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    alignItems: 'center',
  },
  monthTabActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  monthTabText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  monthTabTextActive: { color: BrandColors.warmGold },
  weekRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  weekDay: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: SemanticColors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  emptyCell: { width: '14.28%', height: 50 },
  dayCell: {
    width: '14.28%',
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.md,
    marginVertical: 2,
  },
  dayInRange: {
    backgroundColor: BrandColors.warmGoldSoft,
    borderRadius: 0,
  },
  dayEdge: {
    backgroundColor: BrandColors.deepNavy,
    borderRadius: Radii.md,
  },
  dayDisabled: {
    opacity: 0.38,
  },
  dayNum: { fontSize: 13, fontWeight: '700', color: BrandColors.deepNavy },
  dayInRangeText: { color: BrandColors.deepNavy },
  dayEdgeText: { color: BrandColors.white },
  dayDisabledText: { textDecorationLine: 'line-through', color: SemanticColors.textMuted },
  dayRate: { fontSize: 9, fontWeight: '600', color: SemanticColors.textSecondary, marginTop: 1 },
  errorText: {
    ...Typography.caption,
    color: SemanticColors.danger,
    paddingHorizontal: Spacing.lg,
    marginBottom: 6,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    alignItems: 'center',
  },
  presetChipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  presetText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  presetTextActive: { color: BrandColors.white },
  sheetFooter: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 6,
  },
  applyBtn: {
    backgroundColor: BrandColors.warmGold,
    borderRadius: Radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  applyBtnText: { ...Typography.bodySemi, color: BrandColors.deepNavy },
});
