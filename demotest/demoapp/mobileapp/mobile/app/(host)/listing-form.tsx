import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Switch, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  InputField,
  ScreenWrapper,
  Stepper,
} from '../../src/components/UI';
import { ListingImage } from '../../src/components/ListingImage';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { AccessMethod, CancellationPolicy, PropertyCategory } from '../../src/types/models';
import { ACCESS_METHODS } from '../../src/utils/checkIn';
import { pickAndUploadImage } from '../../src/utils/cloudinary';
import { inferCoordinatesFromAddress } from '../../src/utils/location';

const CATEGORIES: PropertyCategory[] = [
  'Serviced Loft',
  'Boutique Studio',
  'Family Suite',
  'Skyline Penthouse',
  'Heritage Home',
  'Workation Flat',
];

const POLICIES: CancellationPolicy[] = ['Flexible', 'Moderate', 'Strict'];

const PRESET_AMENITIES = [
  '300 Mbps Fiber Wi-Fi',
  'Dedicated Workspace',
  'Full Kitchen',
  'Air Conditioning',
  'Washer & Dryer',
  'Smart Keyless Lock',
  'Covered Parking',
  '24x7 Power Backup',
  'Balcony Lounge',
  'Espresso Station',
  'Pet Friendly',
  'Gym Access',
];

const PRESET_RULES = [
  'No smoking indoors',
  'Quiet hours after 22:30',
  'Government ID required at arrival',
  'No unregistered overnight visitors',
  'No parties or loud events',
  'Pets allowed with prior notice',
];

const SAMPLE_PHOTOS = [
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80',
];

export default function HostListingFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { appMode, apartments, saveListing, showToast } = useAppState();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const existing = id ? apartments.find((a) => a.id === id) : undefined;

  const [title, setTitle] = useState(existing?.title || '');
  const [subtitle, setSubtitle] = useState(existing?.subtitle || '');
  const [unitCategoryLabel, setUnitCategoryLabel] = useState(
    existing?.unitCategoryLabel || '2BHK Serviced Apartment'
  );
  const [city, setCity] = useState(existing?.city || 'Bengaluru');
  const [neighborhood, setNeighborhood] = useState(existing?.neighborhood || 'Indiranagar');
  const [address, setAddress] = useState(
    existing?.address || '100 Feet Road, Indiranagar, Bengaluru'
  );
  const [buildingName, setBuildingName] = useState(existing?.buildingName || 'B&B Suites');
  const [offerBadge, setOfferBadge] = useState(existing?.offerBadge || '');
  const [category, setCategory] = useState<PropertyCategory>(existing?.category || 'Serviced Loft');
  const [policy, setPolicy] = useState<CancellationPolicy>(
    existing?.cancellationPolicy || 'Flexible'
  );
  const [nightlyRupees, setNightlyRupees] = useState(
    String(Math.round((existing?.nightlyRatePaise || 450000) / 100))
  );
  const [weekendRupees, setWeekendRupees] = useState(
    String(Math.round((existing?.weekendRatePaise || 520000) / 100))
  );
  const [cleaningRupees, setCleaningRupees] = useState(
    String(Math.round((existing?.cleaningFeePaise ?? 50000) / 100))
  );
  const [depositRupees, setDepositRupees] = useState(
    String(Math.round((existing?.securityDepositPaise ?? 0) / 100))
  );
  const [longStayPct, setLongStayPct] = useState(existing?.longStayDiscountPct ?? 10);
  const [minNights, setMinNights] = useState(existing?.minNights ?? 1);
  const [maxNights, setMaxNights] = useState(existing?.maxNights ?? 30);
  const [checkInTime, setCheckInTime] = useState(existing?.checkInTime || '14:00');
  const [checkOutTime, setCheckOutTime] = useState(existing?.checkOutTime || '11:00');
  const [description, setDescription] = useState(
    existing?.description ||
      'Thoughtfully furnished serviced apartment with fast fiber Wi-Fi and keyless self check-in.'
  );
  const [accessMethod, setAccessMethod] = useState<AccessMethod>(
    existing?.checkInGuide?.accessMethod || 'Smart Keyless Lock'
  );
  const [accessCode, setAccessCode] = useState(existing?.checkInGuide?.accessCode || '1209#');
  const [wifiName, setWifiName] = useState(existing?.checkInGuide?.wifiName || 'Roamverly_Guest');
  const [wifiPassword, setWifiPassword] = useState(
    existing?.checkInGuide?.wifiPassword || 'StayWelcome26'
  );
  const [arrivalNotes, setArrivalNotes] = useState(
    existing?.checkInGuide?.arrivalNotes || 'Self check-in keypad instructions sent upon booking.'
  );
  const [amenities, setAmenities] = useState<string[]>(
    existing?.amenities || ['300 Mbps Fiber Wi-Fi', 'Air Conditioning', 'Full Kitchen', 'Smart Keyless Lock']
  );
  const [customAmenity, setCustomAmenity] = useState('');
  const [houseRules, setHouseRules] = useState<string[]>(
    existing?.houseRules || ['No smoking indoors', 'Quiet hours after 22:30']
  );
  const [customRule, setCustomRule] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>(
    existing?.galleryImages || [SAMPLE_PHOTOS[0], SAMPLE_PHOTOS[1]]
  );
  const [customPhotoUrl, setCustomPhotoUrl] = useState('');
  const [maxGuests, setMaxGuests] = useState(existing?.maxGuests || 3);
  const [bedrooms, setBedrooms] = useState(existing?.bedrooms || 1);
  const [bathrooms, setBathrooms] = useState(existing?.bathrooms || 1);
  const [instantBook, setInstantBook] = useState(existing?.instantBook ?? true);
  const [autoCheckInOut, setAutoCheckInOut] = useState(existing?.autoCheckInOut ?? true);
  const [error, setError] = useState<string | undefined>();

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const addCustomAmenity = () => {
    const clean = customAmenity.trim();
    if (!clean) return;
    if (!amenities.includes(clean)) setAmenities([...amenities, clean]);
    setCustomAmenity('');
  };

  const addCustomRule = () => {
    const clean = customRule.trim();
    if (!clean) return;
    if (!houseRules.includes(clean)) setHouseRules([...houseRules, clean]);
    setCustomRule('');
  };

  const addCustomPhoto = () => {
    const clean = customPhotoUrl.trim();
    if (!clean) return;
    if (!galleryImages.includes(clean)) setGalleryImages([...galleryImages, clean]);
    setCustomPhotoUrl('');
  };

  const handleSave = () => {
    if (!title.trim()) {
      setError('Apartment title is required');
      return;
    }
    const rateInr = Math.max(500, Number(nightlyRupees) || 4500);
    const weekendInr = Math.max(rateInr, Number(weekendRupees) || Math.round(rateInr * 1.15));
    const cleaningInr = Math.max(0, Number(cleaningRupees) || 0);
    const depositInr = Math.max(0, Number(depositRupees) || 0);
    saveListing({
      id: existing?.id,
      title: title.trim(),
      subtitle: subtitle.trim() || `${category} in ${neighborhood}`,
      unitCategoryLabel: unitCategoryLabel.trim() || 'Serviced Apartment',
      city: city.trim() || 'Bengaluru',
      neighborhood: neighborhood.trim() || 'Central',
      address: address.trim() || `${neighborhood.trim() || 'Central'}, ${city.trim() || 'Bengaluru'}`,
      mapCoords: inferCoordinatesFromAddress(address, neighborhood, city),
      buildingName: buildingName.trim() || 'Bistro & Bed Suites',
      offerBadge: offerBadge.trim() || undefined,
      description: description.trim() || 'Thoughtfully furnished serviced apartment.',
      category,
      cancellationPolicy: policy,
      nightlyRatePaise: rateInr * 100,
      weekendRatePaise: weekendInr * 100,
      cleaningFeePaise: cleaningInr * 100,
      securityDepositPaise: depositInr * 100,
      longStayDiscountPct: longStayPct,
      minNights,
      maxNights: Math.max(minNights, maxNights),
      checkInTime: checkInTime.trim() || '14:00',
      checkOutTime: checkOutTime.trim() || '11:00',
      maxGuests,
      bedrooms,
      bathrooms,
      rooms: bedrooms + 1,
      instantBook,
      autoCheckInOut,
      amenities,
      houseRules,
      galleryImages: galleryImages.length > 0 ? galleryImages : [SAMPLE_PHOTOS[0]],
      checkInGuide: {
        accessMethod,
        accessCode: accessCode.trim() || '1209#',
        wifiName: wifiName.trim() || 'Roamverly_Guest',
        wifiPassword: wifiPassword.trim() || 'StayWelcome26',
        arrivalNotes:
          arrivalNotes.trim() || 'Self check-in keypad instructions sent upon booking.',
      },
    });
    router.back();
  };

  return (
    <ScreenWrapper
      padded={false}
      keyboardAvoid
      footer={
        <Button
          title={existing ? 'Save All Custom Changes' : 'Create & Publish Listing'}
          variant="gold"
          onPress={handleSave}
        />
      }
    >
      <DemoBanner
        roleLabel="BISTRO & BED LISTING STUDIO"
        note="Customize every field, amenity, rule, rate & photo"
      />
      <AppHeader
        title={existing ? 'Edit Apartment' : 'Add Apartment'}
        subtitle="Full custom property & check-in studio"
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        <Card>
          <Text style={styles.sectionHeading}>1. Basics & Location</Text>
          <InputField
            label="Apartment Title"
            placeholder="e.g., Indiranagar Sky Loft"
            value={title}
            onChangeText={setTitle}
            error={error}
          />
          <InputField
            label="Short Subtitle"
            placeholder="Sunlit 2BHK with fiber Wi-Fi"
            value={subtitle}
            onChangeText={setSubtitle}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Unit Type Label"
                placeholder="e.g. 2BHK Balcony Loft"
                value={unitCategoryLabel}
                onChangeText={setUnitCategoryLabel}
              />
            </View>
            <View style={{ flex: 1 }}>
              <InputField
                label="Building / Complex"
                value={buildingName}
                onChangeText={setBuildingName}
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="City" value={city} onChangeText={setCity} />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Neighborhood" value={neighborhood} onChangeText={setNeighborhood} />
            </View>
          </View>
          <InputField
            label="Full Street Address (Shown after booking)"
            value={address}
            onChangeText={setAddress}
          />
          <InputField
            label="Custom Promo / Offer Badge (optional)"
            placeholder="e.g., 12% off 7+ nights or Weekend Special"
            value={offerBadge}
            onChangeText={setOfferBadge}
          />
          <InputField
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
          />
        </Card>

        <Card>
          <Text style={styles.sectionHeading}>2. Pricing, Discounts & Policies</Text>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Base Nightly (₹)"
                value={nightlyRupees}
                onChangeText={setNightlyRupees}
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <InputField
                label="Weekend Rate (₹)"
                value={weekendRupees}
                onChangeText={setWeekendRupees}
                keyboardType="number-pad"
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Cleaning Fee (₹)"
                value={cleaningRupees}
                onChangeText={setCleaningRupees}
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <InputField
                label="Security Deposit (₹)"
                value={depositRupees}
                onChangeText={setDepositRupees}
                keyboardType="number-pad"
              />
            </View>
          </View>
          <Stepper
            label="7+ Night Discount (%)"
            value={longStayPct}
            min={0}
            max={40}
            onChange={setLongStayPct}
          />
          <Stepper label="Min Nights" value={minNights} min={1} max={14} onChange={setMinNights} />
          <Stepper label="Max Nights" value={maxNights} min={1} max={90} onChange={setMaxNights} />

          <Text style={[styles.label, { marginTop: 8 }]}>Category</Text>
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => setCategory(c)}
                style={[styles.chip, category === c && styles.chipActive]}
              >
                <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { marginTop: 14 }]}>Cancellation Policy</Text>
          <View style={styles.chips}>
            {POLICIES.map((p) => (
              <TouchableOpacity
                key={p}
                onPress={() => setPolicy(p)}
                style={[styles.chip, policy === p && styles.chipActive]}
              >
                <Text style={[styles.chipText, policy === p && styles.chipTextActive]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionHeading}>3. Capacity & Booking Mode</Text>
          <Stepper label="Max Guests" value={maxGuests} min={1} max={12} onChange={setMaxGuests} />
          <Stepper label="Bedrooms" value={bedrooms} min={1} max={6} onChange={setBedrooms} />
          <Stepper label="Bathrooms" value={bathrooms} min={1} max={6} onChange={setBathrooms} />
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Allow Instant Booking</Text>
              <Text style={styles.helper}>
                Guests book & pay immediately without waiting for manual approval.
              </Text>
            </View>
            <Switch
              value={instantBook}
              onValueChange={setInstantBook}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Auto Check-In & Check-Out (Airbnb Style)</Text>
              <Text style={styles.helper}>
                Automatically checks guests in/out at listing times and unlocks reviews.
              </Text>
            </View>
            <Switch
              value={autoCheckInOut}
              onValueChange={setAutoCheckInOut}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionHeading}>4. Custom Amenities ({amenities.length})</Text>
          <View style={styles.chips}>
            {Array.from(new Set([...PRESET_AMENITIES, ...amenities])).map((am) => {
              const active = amenities.includes(am);
              return (
                <TouchableOpacity
                  key={am}
                  onPress={() => toggleItem(amenities, setAmenities, am)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {active ? '✓ ' : '+ '}
                    {am}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.inlineAddRow}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Add Custom Amenity"
                placeholder="e.g., EV Charger, Standing Desk"
                value={customAmenity}
                onChangeText={setCustomAmenity}
              />
            </View>
            <Button
              title="Add"
              size="sm"
              variant="gold"
              onPress={addCustomAmenity}
              style={{ marginTop: 14 }}
            />
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionHeading}>5. House Rules & Check-in Timings</Text>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="Check-in Time" value={checkInTime} onChangeText={setCheckInTime} />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Check-out Time" value={checkOutTime} onChangeText={setCheckOutTime} />
            </View>
          </View>
          <View style={styles.chips}>
            {Array.from(new Set([...PRESET_RULES, ...houseRules])).map((rule) => {
              const active = houseRules.includes(rule);
              return (
                <TouchableOpacity
                  key={rule}
                  onPress={() => toggleItem(houseRules, setHouseRules, rule)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {active ? '✓ ' : '+ '}
                    {rule}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.inlineAddRow}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Add Custom House Rule"
                placeholder="e.g., Remove shoes inside bedroom"
                value={customRule}
                onChangeText={setCustomRule}
              />
            </View>
            <Button
              title="Add"
              size="sm"
              variant="gold"
              onPress={addCustomRule}
              style={{ marginTop: 14 }}
            />
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionHeading}>6. Photos ({galleryImages.length})</Text>
          <View style={styles.photoGrid}>
            {galleryImages.map((uri, idx) => (
              <View key={`${uri}_${idx}`} style={styles.photoItem}>
                <ListingImage uri={uri} style={styles.photoThumb} label={`Photo ${idx + 1}`} />
                <View style={styles.photoActions}>
                  {idx === 0 ? (
                    <Badge label="Cover" bg={BrandColors.warmGoldSoft} fg={BrandColors.warmGoldDark} />
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        const rest = galleryImages.filter((_, i) => i !== idx);
                        setGalleryImages([uri, ...rest]);
                      }}
                    >
                      <Text style={styles.makeCoverText}>Make Cover</Text>
                    </TouchableOpacity>
                  )}
                  {galleryImages.length > 1 ? (
                    <TouchableOpacity
                      onPress={() => setGalleryImages(galleryImages.filter((_, i) => i !== idx))}
                    >
                      <Ionicons name="trash-outline" size={16} color={SemanticColors.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
          <Button
            title={uploadingPhoto ? 'Uploading to Cloudinary...' : 'Upload Property Photo (Cloudinary)'}
            variant="gold"
            size="sm"
            icon="cloud-upload-outline"
            loading={uploadingPhoto}
            onPress={async () => {
              setUploadingPhoto(true);
              try {
                const uploaded = await pickAndUploadImage({
                  folder: 'roamverly/properties',
                  aspect: [16, 10],
                  appMode,
                });
                if (uploaded && !galleryImages.includes(uploaded.url)) {
                  setGalleryImages([...galleryImages, uploaded.url]);
                  showToast(
                    'Property Photo Added',
                    `${uploaded.fileName} uploaded (${uploaded.provider === 'cloudinary' ? 'Cloudinary CDN' : 'Cloudinary Test Mode'}).`,
                    'success'
                  );
                }
              } catch (err) {
                showToast('Upload Failed', err instanceof Error ? err.message : 'Unable to upload photo.', 'danger');
              } finally {
                setUploadingPhoto(false);
              }
            }}
            style={{ marginTop: 10 }}
          />
          <Text style={[styles.label, { marginTop: 12 }]}>Quick Add Curated Photos</Text>
          <View style={styles.chips}>
            {SAMPLE_PHOTOS.map((url, idx) => {
              const added = galleryImages.includes(url);
              return (
                <TouchableOpacity
                  key={url}
                  onPress={() => !added && setGalleryImages([...galleryImages, url])}
                  style={[styles.chip, added && styles.chipActive]}
                >
                  <Text style={[styles.chipText, added && styles.chipTextActive]}>
                    {added ? `✓ Preset ${idx + 1}` : `+ Preset ${idx + 1}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.inlineAddRow}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Or Paste Custom Photo URL"
                placeholder="https://..."
                value={customPhotoUrl}
                onChangeText={setCustomPhotoUrl}
                autoCapitalize="none"
              />
            </View>
            <Button
              title="Add"
              size="sm"
              variant="outline"
              onPress={addCustomPhoto}
              style={{ marginTop: 14 }}
            />
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionHeading}>7. Self Check-in Guide</Text>
          <Text style={styles.label}>Room Key / Lock Method</Text>
          <View style={[styles.chips, { marginBottom: 12 }]}>
            {ACCESS_METHODS.map((m) => {
              const active = accessMethod === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => setAccessMethod(m)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{m}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <InputField
            label="Check-In Door Access Code"
            value={accessCode}
            onChangeText={setAccessCode}
            placeholder="e.g., 4829#"
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="Wi-Fi Network" value={wifiName} onChangeText={setWifiName} />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Wi-Fi Password" value={wifiPassword} onChangeText={setWifiPassword} />
            </View>
          </View>
          <InputField
            label="Arrival Instructions for Guest"
            value={arrivalNotes}
            onChangeText={setArrivalNotes}
            multiline
          />
        </Card>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  sectionHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10 },
  label: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', marginBottom: 8 },
  helper: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  chipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  chipText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  chipTextActive: { color: BrandColors.white },
  inlineAddRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
  },
  switchLabel: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoItem: { width: '48%', gap: 6 },
  photoThumb: { width: '100%', height: 92, borderRadius: Radii.md },
  photoActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  makeCoverText: { fontSize: 12, fontWeight: '700', color: BrandColors.warmGoldDark },
});
