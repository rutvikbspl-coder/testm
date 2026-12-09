import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Image, ScrollView, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  InputField,
  ScreenWrapper,
  StatusBanner,
} from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { AccessMethod, ApartmentListing, ApartmentUnit } from '../../src/types/models';
import { ACCESS_METHODS, resolveUnitGuide } from '../../src/utils/checkIn';
import { pickAndUploadImage } from '../../src/utils/cloudinary';
import { formatInrFromPaise, getUnitBaseNightlyRatePaise } from '../../src/utils/format';

export default function HostUnitsScreen() {
  const {
    appMode,
    apartments,
    bookings,
    currentUser,
    toggleUnitStatus,
    addUnitToApartment,
    updateUnitDetails,
    showToast,
  } = useAppState();
  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const myListings = apartments.filter((a) => a.hostId === hostId);

  const [addingForAptId, setAddingForAptId] = useState<string | null>(null);
  const [unitCode, setUnitCode] = useState('');
  const [floor, setFloor] = useState('2nd Floor');

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editFloor, setEditFloor] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editRateInr, setEditRateInr] = useState('');
  const [editMethod, setEditMethod] = useState<AccessMethod>('Smart Keyless Lock');
  const [editAccessCode, setEditAccessCode] = useState('');
  const [editWifiName, setEditWifiName] = useState('');
  const [editWifiPass, setEditWifiPass] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editUnitPhotos, setEditUnitPhotos] = useState<string[]>([]);
  const [uploadingUnitPhoto, setUploadingUnitPhoto] = useState(false);

  const [notice, setNotice] = useState<string | undefined>();

  const openUnitEditor = (apt: ApartmentListing, u: ApartmentUnit) => {
    if (editingUnitId === u.id) {
      setEditingUnitId(null);
      return;
    }
    const guide = resolveUnitGuide(apt, u.id);
    setEditingUnitId(u.id);
    setEditCode(u.unitCode);
    setEditFloor(u.floor);
    setEditLabel(u.unitLabel || '');
    setEditRateInr(u.nightlyRatePaise ? String(Math.round(u.nightlyRatePaise / 100)) : '');
    setEditMethod(guide.accessMethod);
    setEditAccessCode(u.checkInGuide?.accessCode || guide.accessCode);
    setEditWifiName(u.checkInGuide?.wifiName || guide.wifiName);
    setEditWifiPass(u.checkInGuide?.wifiPassword || guide.wifiPassword);
    setEditNotes(u.checkInGuide?.arrivalNotes || guide.arrivalNotes);
    setEditUnitPhotos(u.photos || []);
  };

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner roleLabel="UNIT MAPPING" note="Owner -> Property -> Physical Units -> Bookings" />
      <AppHeader
        title="Apartment Units"
        subtitle="Physical unit inventory & reservation mapping"
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        {myListings.map((apt) => (
          <Card key={apt.id} style={styles.propCard}>
            <View style={styles.propHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.propTitle}>{apt.title}</Text>
                <Text style={styles.propSub}>
                  {apt.buildingName} • {apt.unitCategoryLabel}
                </Text>
              </View>
              <Button
                title={addingForAptId === apt.id ? 'Close' : '+ Add Unit'}
                size="sm"
                variant="outline"
                onPress={() => {
                  setAddingForAptId(addingForAptId === apt.id ? null : apt.id);
                  setUnitCode(`${apt.buildingName.split(' ')[0]} • ${100 + apt.units.length + 1}`);
                }}
              />
            </View>

            {addingForAptId === apt.id ? (
              <View style={styles.addBox}>
                <InputField label="Unit Code" value={unitCode} onChangeText={setUnitCode} />
                <InputField label="Floor" value={floor} onChangeText={setFloor} />
                <Button
                  title="Save New Unit"
                  size="sm"
                  variant="gold"
                  onPress={() => {
                    if (!unitCode.trim()) return;
                    addUnitToApartment(apt.id, unitCode, floor);
                    setNotice(`Added unit "${unitCode.trim()}" to ${apt.title}.`);
                    setAddingForAptId(null);
                  }}
                />
              </View>
            ) : null}

            <View style={styles.unitList}>
              {apt.units.map((u) => {
                const mappedBookings = bookings.filter((b) => b.unitId === u.id);
                const guide = resolveUnitGuide(apt, u.id);
                const effectiveRate = getUnitBaseNightlyRatePaise(apt, u.id);
                const unitBlockedCount = Object.values(u.calendarOverrides || {}).filter(
                  (ov) => ov.status === 'blocked'
                ).length;
                const isEditing = editingUnitId === u.id;
                return (
                  <View key={u.id} style={styles.unitBox}>
                    <View style={styles.unitTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.unitCode}>
                          {u.unitCode}
                          {u.unitLabel ? ` • ${u.unitLabel}` : ''}
                        </Text>
                        <Text style={styles.unitMeta}>
                          {u.floor} • {formatInrFromPaise(effectiveRate)}/nt
                          {u.nightlyRatePaise ? ' (Custom)' : ' (Listing rate)'} • {mappedBookings.length}{' '}
                          booking(s)
                        </Text>
                      </View>
                      <Badge
                        label={u.status === 'active' ? 'Active' : 'Maintenance'}
                        bg={
                          u.status === 'active'
                            ? SemanticColors.successSoft
                            : SemanticColors.warningSoft
                        }
                        fg={
                          u.status === 'active'
                            ? SemanticColors.success
                            : SemanticColors.warning
                        }
                      />
                    </View>

                    <View style={styles.unitSpecBox}>
                      <Text style={styles.unitSpecLine}>
                        Key ({guide.accessMethod}): {guide.accessCode} • Wi-Fi: {guide.wifiName} (
                        {guide.wifiPassword})
                      </Text>
                      {unitBlockedCount > 0 ? (
                        <Text style={styles.unitBlockLine}>
                          • {unitBlockedCount} unit-specific blocked date(s) in Calendar
                        </Text>
                      ) : null}
                      {u.photos && u.photos.length > 0 ? (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ gap: 6, marginTop: 6 }}
                        >
                          {u.photos.map((uri, idx) => (
                            <Image
                              key={`${uri}_${idx}`}
                              source={{ uri }}
                              style={{ width: 68, height: 50, borderRadius: 6 }}
                            />
                          ))}
                        </ScrollView>
                      ) : null}
                    </View>

                    {mappedBookings.slice(0, 2).map((b) => (
                      <Text key={b.id} style={styles.bookingLine}>
                        • {b.reference} ({b.guestName}) — {b.status.replace(/_/g, ' ')}
                      </Text>
                    ))}

                    <View style={styles.unitActions}>
                      <Button
                        title={isEditing ? 'Close Editor' : 'Customize Unit'}
                        size="sm"
                        variant={isEditing ? 'primary' : 'gold'}
                        onPress={() => openUnitEditor(apt, u)}
                        style={{ flex: 1 }}
                      />
                      <Button
                        title="Unit Calendar"
                        size="sm"
                        variant="outline"
                        onPress={() =>
                          router.push({
                            pathname: '/(host)/(tabs)/calendar',
                            params: { aptId: apt.id, unitId: u.id },
                          })
                        }
                        style={{ flex: 1 }}
                      />
                      <Button
                        title={u.status === 'active' ? 'Maintenance' : 'Activate'}
                        size="sm"
                        variant="outline"
                        onPress={() => {
                          toggleUnitStatus(apt.id, u.id);
                          setNotice(
                            `Unit "${u.unitCode}" marked ${u.status === 'active' ? 'Maintenance' : 'Active'}.`
                          );
                        }}
                      />
                    </View>

                    {isEditing ? (
                      <View style={styles.editorBox}>
                        <Text style={styles.editorHeading}>
                          Unit-Wise Key, Wi-Fi & Rate Settings
                        </Text>
                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <InputField
                              label="Unit Code / Name"
                              value={editCode}
                              onChangeText={setEditCode}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <InputField label="Floor" value={editFloor} onChangeText={setEditFloor} />
                          </View>
                        </View>
                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <InputField
                              label="Feature Tag (optional)"
                              placeholder="e.g., Skyline Balcony"
                              value={editLabel}
                              onChangeText={setEditLabel}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <InputField
                              label="Unit Nightly ₹ (blank = default)"
                              placeholder={String(Math.round(apt.nightlyRatePaise / 100))}
                              value={editRateInr}
                              onChangeText={setEditRateInr}
                              keyboardType="number-pad"
                            />
                          </View>
                        </View>
                        <Text style={styles.chipLabel}>Unit Lock Method</Text>
                        <View style={styles.methodChips}>
                          {ACCESS_METHODS.map((m) => {
                            const active = editMethod === m;
                            return (
                              <TouchableOpacity
                                key={m}
                                onPress={() => setEditMethod(m)}
                                style={[styles.methodChip, active && styles.methodChipActive]}
                              >
                                <Text
                                  style={[
                                    styles.methodChipText,
                                    active && styles.methodChipTextActive,
                                  ]}
                                >
                                  {m}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        <InputField
                          label="Unit Door Password / Key Code"
                          value={editAccessCode}
                          onChangeText={setEditAccessCode}
                        />
                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <InputField
                              label="Unit Wi-Fi Network"
                              value={editWifiName}
                              onChangeText={setEditWifiName}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <InputField
                              label="Unit Wi-Fi Password"
                              value={editWifiPass}
                              onChangeText={setEditWifiPass}
                            />
                          </View>
                        </View>
                        <InputField
                          label="Unit Arrival Instructions"
                          value={editNotes}
                          onChangeText={setEditNotes}
                          multiline
                        />
                        <View style={{ marginBottom: 10, gap: 6 }}>
                          <Text style={styles.chipLabel}>
                            Unit Room Photos ({editUnitPhotos.length}) • Cloudinary
                          </Text>
                          {editUnitPhotos.length > 0 ? (
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={{ gap: 8 }}
                            >
                              {editUnitPhotos.map((uri, idx) => (
                                <View key={`${uri}_${idx}`} style={{ position: 'relative' }}>
                                  <Image
                                    source={{ uri }}
                                    style={{ width: 78, height: 58, borderRadius: 8 }}
                                  />
                                  <TouchableOpacity
                                    onPress={() =>
                                      setEditUnitPhotos((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    style={styles.removeUnitPhotoBtn}
                                  >
                                    <Ionicons name="close" size={11} color={BrandColors.white} />
                                  </TouchableOpacity>
                                </View>
                              ))}
                            </ScrollView>
                          ) : null}
                          <Button
                            title={
                              uploadingUnitPhoto
                                ? 'Uploading Unit Photo...'
                                : 'Upload Unit Photo (Cloudinary)'
                            }
                            variant="outline"
                            size="sm"
                            icon="cloud-upload-outline"
                            loading={uploadingUnitPhoto}
                            onPress={async () => {
                              setUploadingUnitPhoto(true);
                              try {
                                const res = await pickAndUploadImage({
                                  folder: 'roamverly/units',
                                  aspect: [16, 10],
                                  appMode,
                                });
                                if (res && !editUnitPhotos.includes(res.url)) {
                                  setEditUnitPhotos((prev) => [...prev, res.url]);
                                  showToast('Unit Photo Added', res.fileName, 'success');
                                }
                              } catch (err) {
                                showToast(
                                  'Upload Failed',
                                  err instanceof Error ? err.message : 'Unable to upload photo.',
                                  'danger'
                                );
                              } finally {
                                setUploadingUnitPhoto(false);
                              }
                            }}
                          />
                        </View>
                        <Button
                          title="Save Unit Customization"
                          variant="gold"
                          size="sm"
                          onPress={() => {
                            const parsedRate = Number(editRateInr);
                            updateUnitDetails(apt.id, u.id, {
                              unitCode: editCode,
                              floor: editFloor,
                              unitLabel: editLabel,
                              nightlyRatePaise: parsedRate > 0 ? parsedRate * 100 : null,
                              photos: editUnitPhotos,
                              checkInGuide: {
                                accessMethod: editMethod,
                                accessCode: editAccessCode.trim() || apt.checkInGuide.accessCode,
                                wifiName: editWifiName.trim() || apt.checkInGuide.wifiName,
                                wifiPassword: editWifiPass.trim() || apt.checkInGuide.wifiPassword,
                                arrivalNotes: editNotes.trim() || apt.checkInGuide.arrivalNotes,
                              },
                            });
                            setNotice(`Saved custom key, Wi-Fi & rate for ${editCode || u.unitCode}.`);
                            setEditingUnitId(null);
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </Card>
        ))}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  propCard: { gap: 6 },
  propHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  propTitle: { ...Typography.h2, color: BrandColors.deepNavy },
  propSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginBottom: 6 },
  addBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: BrandColors.ivory,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    marginBottom: 8,
  },
  unitList: { gap: 10 },
  unitBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: SemanticColors.background,
    borderWidth: 1,
    borderColor: SemanticColors.border,
  },
  unitTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  unitCode: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  unitMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  unitSpecBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: Radii.sm,
    backgroundColor: BrandColors.ivory,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    gap: 2,
  },
  unitSpecLine: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '600' },
  unitBlockLine: { fontSize: 11, color: SemanticColors.warning, fontWeight: '700' },
  bookingLine: { ...Typography.caption, color: BrandColors.charcoal, marginTop: 4 },
  unitActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  editorBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFFDF8',
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    gap: 4,
  },
  editorHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 10 },
  chipLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', marginBottom: 6 },
  methodChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  methodChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  methodChipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  methodChipText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  methodChipTextActive: { color: BrandColors.white },
  removeUnitPhotoBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(20,33,61,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

