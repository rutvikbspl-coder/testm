import React, { useMemo, useState } from 'react';
import {
  Image,
  View,
  Text,
  TouchableOpacity,
  Switch,
  StyleSheet,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AccountRequiredGate,
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  InputField,
  ScreenWrapper,
  StatusBanner,
  Stepper,
} from '../../src/components/UI';
import { ListingImage } from '../../src/components/ListingImage';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import {
  AccessMethod,
  CancellationPolicy,
  PropertyCategory,
} from '../../src/types/models';
import { ACCESS_METHODS } from '../../src/utils/checkIn';
import { pickAndUploadImage } from '../../src/utils/cloudinary';
import { calculateCommissionPaise, formatInrFromPaise } from '../../src/utils/format';

const CATEGORY_OPTIONS: Array<{
  label: PropertyCategory;
  icon: keyof typeof Ionicons.glyphMap;
  desc: string;
}> = [
  { label: 'Serviced Loft', icon: 'business-outline', desc: 'Modern loft or 1–2BHK flat' },
  { label: 'Boutique Studio', icon: 'bed-outline', desc: 'Compact designer city studio' },
  { label: 'Family Suite', icon: 'home-outline', desc: 'Spacious multi-room stay' },
  { label: 'Skyline Penthouse', icon: 'sparkles-outline', desc: 'Top-floor terrace suite' },
  { label: 'Heritage Home', icon: 'leaf-outline', desc: 'Restored character residence' },
  { label: 'Workation Flat', icon: 'laptop-outline', desc: 'Remote-work ready flat' },
];

const SPACE_TYPES = [
  'Entire Apartment',
  'Private Serviced Suite',
  'Multi-Unit Building',
] as const;

const AMENITY_CHOICES = [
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
];

const PHOTO_CHOICES = [
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80',
];

const POLICIES: CancellationPolicy[] = ['Flexible', 'Moderate', 'Strict'];

const STEP_TITLES = [
  'Tell us about your place',
  'Location, owner profile & capacity',
  'Photos, amenities & pricing',
  'KYC, ownership docs & payouts',
  'Review & publish your stay',
];

export default function BecomeHostWizardScreen() {
  const { appMode, currentUser, becomeHost, switchRole, showToast } = useAppState();

  if (!currentUser) {
    return (
      <ScreenWrapper padded={false}>
        <AppHeader title="Become an Owner" onBack={() => router.back()} />
        <AccountRequiredGate
          title="Create an Account First"
          message="Register your account with email & KYC first before listing your property as an Owner."
          redirectPath="/(guest)/become-host"
        />
      </ScreenWrapper>
    );
  }
  const isAlreadyHost = Boolean(currentUser?.roles.includes('host'));

  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | undefined>();
  const [uploading, setUploading] = useState<string | null>(null);
  const [aadhaarDocUrl, setAadhaarDocUrl] = useState(
    currentUser?.kycVerification?.documentUrl || currentUser?.hostProfile?.aadhaarDocUrl || ''
  );
  const [propertyDocUrl, setPropertyDocUrl] = useState(
    currentUser?.hostProfile?.propertyDocUrl || ''
  );

  // Step 1: Place Type
  const [category, setCategory] = useState<PropertyCategory>('Serviced Loft');
  const [spaceType, setSpaceType] = useState<(typeof SPACE_TYPES)[number]>('Entire Apartment');

  // Step 2: Location & Capacity
  const [businessName, setBusinessName] = useState(
    currentUser?.hostProfile?.businessName || `${currentUser?.name || 'B&B'} Stays`
  );
  const [hostBio, setHostBio] = useState(
    currentUser?.hostProfile?.bio ||
      'Verified Bistro & Bed Owner offering spotless stays, fast Wi-Fi, and seamless self check-in.'
  );
  const [city, setCity] = useState(currentUser?.city || 'Bengaluru');
  const [neighborhood, setNeighborhood] = useState('Indiranagar');
  const [buildingName, setBuildingName] = useState('Cedar Crest Residences');
  const [address, setAddress] = useState('12th Main Road, Indiranagar, Bengaluru');
  const [maxGuests, setMaxGuests] = useState(3);
  const [bedrooms, setBedrooms] = useState(1);
  const [bathrooms, setBathrooms] = useState(1);
  const [unitCount, setUnitCount] = useState(1);

  // Step 3: Stand Out & Pricing
  const [title, setTitle] = useState('Sunlit Indiranagar Serviced Loft');
  const [subtitle, setSubtitle] = useState('Private balcony, 300 Mbps fiber & smart check-in');
  const [galleryImages, setGalleryImages] = useState<string[]>([
    PHOTO_CHOICES[0],
    PHOTO_CHOICES[2],
  ]);
  const [amenities, setAmenities] = useState<string[]>([
    '300 Mbps Fiber Wi-Fi',
    'Dedicated Workspace',
    'Full Kitchen',
    'Air Conditioning',
    'Smart Keyless Lock',
  ]);
  const [nightlyRupees, setNightlyRupees] = useState('4500');
  const [weekendRupees, setWeekendRupees] = useState('5200');
  const [cleaningRupees, setCleaningRupees] = useState('500');
  const [instantBook, setInstantBook] = useState(true);
  const [policy, setPolicy] = useState<CancellationPolicy>('Flexible');
  const [accessMethod, setAccessMethod] = useState<AccessMethod>('Smart Keyless Lock');
  const [accessCode, setAccessCode] = useState('2409#');

  // Step 4: KYC, Docs & Payouts
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || '+91 98450 11223');
  const [aadhaar, setAadhaar] = useState(
    currentUser?.kycVerification?.idNumberMasked || ''
  );
  const [aadhaarDocUploaded, setAadhaarDocUploaded] = useState(
    Boolean(currentUser?.kycVerification?.documentUrl || currentUser?.hostProfile?.aadhaarDocUrl)
  );
  const [panNumber, setPanNumber] = useState(
    currentUser?.hostProfile?.panNumber || ''
  );
  const [gstin, setGstin] = useState(currentUser?.hostProfile?.gstin || '');
  const [propertyDocUploaded, setPropertyDocUploaded] = useState(
    Boolean(currentUser?.hostProfile?.propertyDocUrl)
  );
  const [bankName, setBankName] = useState('HDFC Bank');
  const [accountNumber, setAccountNumber] = useState('50100482914821');
  const [ifscCode, setIfscCode] = useState(currentUser?.hostProfile?.ifscCode || 'HDFC0001234');
  const [agreedStandards, setAgreedStandards] = useState(true);

  const nightlyNum = Math.max(500, Number(nightlyRupees) || 4500);
  const weekendNum = Math.max(nightlyNum, Number(weekendRupees) || Math.round(nightlyNum * 1.15));
  const cleaningNum = Math.max(0, Number(cleaningRupees) || 0);

  const earningsPreview = useMemo(() => {
    const sampleTwoNightsPaise = (nightlyNum * 2 + cleaningNum) * 100;
    const commPaise = calculateCommissionPaise(sampleTwoNightsPaise, 100000);
    const netTwoNightsPaise = Math.max(0, sampleTwoNightsPaise - commPaise);
    const estMonthlyGrossPaise = nightlyNum * 12 * 100;
    return {
      sampleTwoNightsPaise,
      commPaise,
      netTwoNightsPaise,
      estMonthlyGrossPaise,
    };
  }, [nightlyNum, cleaningNum]);

  const toggleInList = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const validateCurrentStep = (): boolean => {
    setError(undefined);
    if (step === 2) {
      if (!businessName.trim() || !city.trim() || !address.trim()) {
        setError('Please enter your Owner/Residence name, city, and full property address.');
        return false;
      }
    }
    if (step === 3) {
      if (!title.trim()) {
        setError('Give your listing a clear title so guests can discover it.');
        return false;
      }
      if (galleryImages.length === 0) {
        setError('Select at least 1 property photo.');
        return false;
      }
    }
    if (step === 4) {
      const hasExistingMasked = /^XXXX-XXXX-\d{4}$/i.test(aadhaar.trim());
      const digits = aadhaar.replace(/\D/g, '');
      if ((!hasExistingMasked && digits.length < 12) || !aadhaarDocUploaded || !aadhaarDocUrl) {
        setError('Enter your 12-digit Aadhaar number and upload your Aadhaar proof photo.');
        return false;
      }
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber.trim().toUpperCase())) {
        setError('Enter a valid 10-character PAN number (e.g., ABCDE1234F).');
        return false;
      }
      if (!propertyDocUploaded || !propertyDocUrl) {
        setError('Upload Property Ownership / Society NOC proof photo for owner compliance.');
        return false;
      }
      if (!bankName.trim() || accountNumber.replace(/\D/g, '').length < 6 || ifscCode.trim().length < 8) {
        setError('Enter valid bank name, account number, and IFSC code for 8h payouts.');
        return false;
      }
      if (!agreedStandards) {
        setError('Please accept the Bistro & Bed Owner Standards & Chat Privacy pledge.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(5, s + 1));
  };

  const handleLaunch = async (publishStatus: 'published' | 'draft') => {
    const cleanAadhaar = aadhaar.replace(/\D/g, '');
    const cleanAccount = accountNumber.replace(/\D/g, '');
    const last4Acct = cleanAccount.slice(-4) || '4821';
    const cleanIfsc = ifscCode.trim().toUpperCase();
    const payoutLabel = `${bankName.trim()} •••• ${last4Acct} (IFSC ${cleanIfsc})`;

    const ok = await becomeHost(
      businessName.trim(),
      address.trim(),
      payoutLabel,
      {
        aadhaarLast4: cleanAadhaar.slice(-4),
        aadhaarDocName: aadhaarDocUrl ? 'Aadhaar_Proof.jpg' : 'Aadhaar_Front_Back.pdf',
        aadhaarDocUrl: aadhaarDocUrl || undefined,
        panNumber: panNumber.trim().toUpperCase(),
        gstin: gstin.trim().toUpperCase() || undefined,
        ifscCode: cleanIfsc,
        accountNumberMasked: `•••• ${last4Acct}`,
        propertyDocName: propertyDocUrl ? 'Property_Doc_Cloudinary.jpg' : 'Property_Ownership_NOC.pdf',
        propertyDocUrl: propertyDocUrl || undefined,
      },
      {
        bio: hostBio.trim(),
        contactPhone: contactPhone.trim(),
        kycVerification: {
          idType: 'Aadhaar',
          idNumberMasked: `XXXX-XXXX-${cleanAadhaar.slice(-4)}`,
          documentFileName: aadhaarDocUrl ? 'Aadhaar_Cloudinary.jpg' : 'Aadhaar_Front_Back.pdf',
          documentUrl: aadhaarDocUrl || undefined,
          selfieVerified: true,
          status: 'verified',
          verifiedAt: new Date().toISOString(),
        },
        firstListing: {
          title: title.trim(),
          subtitle: subtitle.trim() || `${spaceType} in ${neighborhood}`,
          category,
          unitCategoryLabel: spaceType,
          city: city.trim(),
          neighborhood: neighborhood.trim() || city.trim(),
          address: address.trim(),
          buildingName: buildingName.trim() || businessName.trim(),
          nightlyRatePaise: nightlyNum * 100,
          weekendRatePaise: weekendNum * 100,
          cleaningFeePaise: cleaningNum * 100,
          maxGuests,
          bedrooms,
          bathrooms,
          rooms: bedrooms + 1,
          unitCount,
          instantBook,
          cancellationPolicy: policy,
          amenities,
          galleryImages,
          status: publishStatus,
          checkInGuide: {
            accessMethod,
            accessCode: accessCode.trim() || '2409#',
            wifiName: `${buildingName.trim().replace(/\s+/g, '_') || 'BistroBed'}_WiFi`,
            wifiPassword: 'StayWelcome26',
            arrivalNotes:
              'Self check-in door PIN unlocks automatically after payment confirmation.',
          },
        },
      }
    );
    if (ok) {
      router.replace('/(host)/dashboard');
    }
  };

  return (
    <ScreenWrapper
      padded={false}
      keyboardAvoid
      footer={
        <View style={styles.footerRow}>
          {step > 1 ? (
            <Button
              title="Back"
              variant="outline"
              onPress={() => {
                setError(undefined);
                setStep((s) => Math.max(1, s - 1));
              }}
              style={{ flex: 1 }}
            />
          ) : null}
          {step < 5 ? (
            <Button
              title={step === 1 ? 'Get Started' : 'Continue'}
              variant="gold"
              icon="arrow-forward-outline"
              onPress={handleNext}
              style={{ flex: 2 }}
            />
          ) : (
            <Button
              title="Publish Listing & Open Owner Mode"
              variant="gold"
              icon="rocket-outline"
              onPress={() => handleLaunch('published')}
              style={{ flex: 2 }}
            />
          )}
        </View>
      }
    >
      <DemoBanner
        roleLabel="HOST ONBOARDING"
        note="Same account works for Guest & Host — switch anytime"
      />
      <AppHeader
        title="Become a Bistro & Bed Owner"
        subtitle={`Step ${step} of 5 • ${STEP_TITLES[step - 1]}`}
        onBack={() => router.back()}
        rightAction={
          isAlreadyHost ? (
            <TouchableOpacity
              onPress={() => {
                switchRole('host');
                router.replace('/(host)/dashboard');
              }}
              style={styles.hostSwitchPill}
            >
              <Text style={styles.hostSwitchText}>Owner Mode</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      {/* Segmented Step Progress */}
      <View style={styles.progressWrap}>
        {[1, 2, 3, 4, 5].map((n) => (
          <View
            key={n}
            style={[
              styles.progressSeg,
              n <= step ? styles.progressSegActive : styles.progressSegIdle,
            ]}
          />
        ))}
      </View>

      <View style={styles.wrap}>
        {error ? (
          <StatusBanner tone="danger" message={error} onDismiss={() => setError(undefined)} />
        ) : null}

        {step === 1 ? (
          <>
            <Card style={styles.heroCard}>
              <Badge
                label="DUAL-ROLE ACCOUNT"
                bg="rgba(233,162,59,0.2)"
                fg={BrandColors.warmGold}
              />
              <Text style={styles.heroTitle}>It’s easy to get started on Bistro &amp; Bed</Text>
              <Text style={styles.heroSub}>
                Apply once with your existing Guest account and switch smoothly between Guest trips and Hosting operations anytime.
              </Text>
              <View style={styles.heroSteps}>
                <View style={styles.heroStepItem}>
                  <Ionicons name="home-outline" size={18} color={BrandColors.warmGold} />
                  <Text style={styles.heroStepText}>
                    1. Tell us about your place, units & location
                  </Text>
                </View>
                <View style={styles.heroStepItem}>
                  <Ionicons name="images-outline" size={18} color={BrandColors.warmGold} />
                  <Text style={styles.heroStepText}>
                    2. Add photos, amenities & nightly pricing
                  </Text>
                </View>
                <View style={styles.heroStepItem}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={BrandColors.warmGold} />
                  <Text style={styles.heroStepText}>
                    3. Verify Aadhaar/PAN & bank for Checkout+8h payouts
                  </Text>
                </View>
              </View>
            </Card>

            <Card>
              <Text style={styles.sectionHeading}>Which category best describes your place?</Text>
              <View style={styles.catGrid}>
                {CATEGORY_OPTIONS.map((item) => {
                  const selected = category === item.label;
                  return (
                    <TouchableOpacity
                      key={item.label}
                      onPress={() => setCategory(item.label)}
                      style={[styles.catCard, selected && styles.catCardActive]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={20}
                        color={selected ? BrandColors.deepNavy : SemanticColors.textSecondary}
                      />
                      <Text style={[styles.catTitle, selected && styles.catTitleActive]}>
                        {item.label}
                      </Text>
                      <Text style={styles.catDesc}>{item.desc}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            <Card>
              <Text style={styles.sectionHeading}>What type of space will guests have?</Text>
              <View style={styles.spaceRow}>
                {SPACE_TYPES.map((st) => {
                  const selected = spaceType === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setSpaceType(st)}
                      style={[styles.spacePill, selected && styles.spacePillActive]}
                    >
                      <Text style={[styles.spaceText, selected && styles.spaceTextActive]}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Card>
              <Text style={styles.sectionHeading}>Owner Identity & Property Location</Text>
              <InputField
                label="Owner / Residence Brand Name"
                value={businessName}
                onChangeText={setBusinessName}
                placeholder="e.g., Kulkarni Serviced Homes"
              />
              <InputField
                label="Owner Bio (Shown to Guests)"
                value={hostBio}
                onChangeText={setHostBio}
                multiline
              />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField label="City" value={city} onChangeText={setCity} />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Neighborhood"
                    value={neighborhood}
                    onChangeText={setNeighborhood}
                  />
                </View>
              </View>
              <InputField
                label="Building / Society Name"
                value={buildingName}
                onChangeText={setBuildingName}
              />
              <InputField
                label="Full Street Address"
                value={address}
                onChangeText={setAddress}
                multiline
              />
            </Card>

            <Card>
              <Text style={styles.sectionHeading}>Capacity & Physical Units</Text>
              <Stepper label="Max Guests" value={maxGuests} min={1} max={16} onChange={setMaxGuests} />
              <Stepper label="Bedrooms" value={bedrooms} min={1} max={8} onChange={setBedrooms} />
              <Stepper label="Bathrooms" value={bathrooms} min={1} max={8} onChange={setBathrooms} />
              <Stepper
                label="Number of Bookable Units"
                value={unitCount}
                min={1}
                max={8}
                onChange={setUnitCount}
              />
              <Text style={styles.hint}>
                Unit codes auto-created:{' '}
                {Array.from(
                  { length: unitCount },
                  (_, i) => `${buildingName.trim() || 'Suite'} • ${101 + i}`
                ).join(', ')}
              </Text>
            </Card>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Card>
              <Text style={styles.sectionHeading}>Listing Headline & Photos</Text>
              <InputField
                label="Listing Title"
                value={title}
                onChangeText={setTitle}
                placeholder="e.g., Sunlit Indiranagar Serviced Loft"
              />
              <InputField
                label="Short Tagline"
                value={subtitle}
                onChangeText={setSubtitle}
                placeholder="Private balcony, fiber Wi-Fi & smart lock"
              />
              <Text style={styles.subLabel}>Select Stay Photos ({galleryImages.length} chosen)</Text>
              <Button
                title={uploading === 'photo' ? 'Uploading to Cloudinary...' : 'Upload Property Photo (Cloudinary)'}
                variant="gold"
                size="sm"
                icon="cloud-upload-outline"
                loading={uploading === 'photo'}
                onPress={async () => {
                  setUploading('photo');
                  try {
                    const uploaded = await pickAndUploadImage({
                      folder: 'roamverly/properties',
                      aspect: [16, 10],
                      appMode,
                    });
                    if (uploaded && !galleryImages.includes(uploaded.url)) {
                      setGalleryImages([uploaded.url, ...galleryImages]);
                      showToast('Property Photo Uploaded', uploaded.fileName, 'success');
                    }
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Photo upload failed.');
                  } finally {
                    setUploading(null);
                  }
                }}
                style={{ marginBottom: 10 }}
              />
              <View style={styles.photoGrid}>
                {Array.from(new Set([...galleryImages, ...PHOTO_CHOICES])).map((uri, idx) => {
                  const selected = galleryImages.includes(uri);
                  return (
                    <TouchableOpacity
                      key={uri}
                      onPress={() => toggleInList(galleryImages, setGalleryImages, uri)}
                      style={[styles.photoCard, selected && styles.photoCardActive]}
                    >
                      <ListingImage uri={uri} style={styles.photoImg} label={`Photo ${idx + 1}`} />
                      <View style={[styles.photoBadge, selected && styles.photoBadgeActive]}>
                        <Ionicons
                          name={selected ? 'checkmark' : 'add'}
                          size={14}
                          color={BrandColors.white}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            <Card>
              <Text style={styles.sectionHeading}>Amenities & House Access</Text>
              <View style={styles.chipWrap}>
                {AMENITY_CHOICES.map((am) => {
                  const selected = amenities.includes(am);
                  return (
                    <TouchableOpacity
                      key={am}
                      onPress={() => toggleInList(amenities, setAmenities, am)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {am}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Divider />
              <Text style={styles.subLabel}>Check-In Lock Method</Text>
              <View style={styles.chipWrap}>
                {ACCESS_METHODS.map((m) => {
                  const selected = accessMethod === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setAccessMethod(m)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>{m}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <InputField
                label="Default Door PIN / Lockbox Code (Shared after payment)"
                value={accessCode}
                onChangeText={setAccessCode}
              />
            </Card>

            <Card>
              <Text style={styles.sectionHeading}>Set Your Pricing & Booking Rules</Text>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Nightly Rate (₹)"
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
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Cleaning (₹)"
                    value={cleaningRupees}
                    onChangeText={setCleaningRupees}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <View style={styles.earningsBox}>
                <View style={styles.earningsTop}>
                  <Text style={styles.earningsTitle}>Host Earnings Estimate</Text>
                  <Badge
                    label="Standard Fee"
                    bg={BrandColors.warmGoldSoft}
                    fg={BrandColors.warmGoldDark}
                  />
                </View>
                <Text style={styles.earningsBig}>
                  {formatInrFromPaise(earningsPreview.estMonthlyGrossPaise)}{' '}
                  <Text style={styles.earningsSmall}>/ mo (at 12 nights)</Text>
                </Text>
                <Text style={styles.earningsBreakdown}>
                  Sample 2-night stay: Guest pays {formatInrFromPaise(earningsPreview.sampleTwoNightsPaise)} • Platform fee -{formatInrFromPaise(earningsPreview.commPaise)} • You receive{' '}
                  <Text style={{ fontWeight: '800', color: SemanticColors.success }}>
                    {formatInrFromPaise(earningsPreview.netTwoNightsPaise)}
                  </Text>{' '}
                  (Checkout + 8h)
                </Text>
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Enable Instant Book</Text>
                  <Text style={styles.switchSub}>
                    Verified guests can book available dates immediately without manual approval.
                  </Text>
                </View>
                <Switch
                  value={instantBook}
                  onValueChange={setInstantBook}
                  trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
                  thumbColor={BrandColors.deepNavy}
                />
              </View>

              <Text style={styles.subLabel}>Cancellation Policy</Text>
              <View style={styles.chipWrap}>
                {POLICIES.map((p) => {
                  const selected = policy === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      onPress={() => setPolicy(p)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>{p}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <Card>
              <Text style={styles.sectionHeading}>Identity KYC & Property Ownership</Text>
              <InputField
                label="Owner Contact Phone (Unlocked in chat only during Check-In)"
                value={contactPhone}
                onChangeText={setContactPhone}
              />
              <InputField
                label="Aadhaar Number (12 digits)"
                value={aadhaar}
                onChangeText={setAadhaar}
                placeholder="5482-9104-7732"
              />
              <TouchableOpacity
                onPress={async () => {
                  setUploading('aadhaar');
                  try {
                    const uploaded = await pickAndUploadImage({
                      folder: 'roamverly/kyc',
                      appMode,
                    });
                    if (uploaded) {
                      setAadhaarDocUrl(uploaded.url);
                      setAadhaarDocUploaded(true);
                      showToast('Aadhaar Photo Uploaded', uploaded.fileName, 'success');
                    }
                  } finally {
                    setUploading(null);
                  }
                }}
                style={[styles.docBtn, aadhaarDocUploaded && aadhaarDocUrl ? styles.docBtnDone : null]}
              >
                <Ionicons
                  name={aadhaarDocUploaded && aadhaarDocUrl ? 'checkmark-circle' : 'cloud-upload-outline'}
                  size={18}
                  color={aadhaarDocUploaded && aadhaarDocUrl ? SemanticColors.success : BrandColors.deepNavy}
                />
                <Text style={styles.docText}>
                  {uploading === 'aadhaar'
                    ? 'Uploading Aadhaar photo...'
                    : aadhaarDocUrl
                    ? 'Aadhaar Photo Uploaded ✓ (Tap to change)'
                    : 'Tap to Upload Aadhaar Proof Photo (Required)'}
                </Text>
              </TouchableOpacity>
              {aadhaarDocUrl ? (
                <Image
                  source={{ uri: aadhaarDocUrl }}
                  style={{ width: '100%', height: 118, borderRadius: Radii.md, marginBottom: 10 }}
                  resizeMode="cover"
                />
              ) : null}

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="PAN Card (Required)"
                    value={panNumber}
                    onChangeText={setPanNumber}
                    autoCapitalize="characters"
                    maxLength={10}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="GSTIN (Optional)"
                    value={gstin}
                    onChangeText={setGstin}
                    autoCapitalize="characters"
                    placeholder="29ABCDE1234F1Z5"
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={async () => {
                  setUploading('propertyDoc');
                  try {
                    const uploaded = await pickAndUploadImage({
                      folder: 'roamverly/host-docs',
                      appMode,
                    });
                    if (uploaded) {
                      setPropertyDocUrl(uploaded.url);
                      setPropertyDocUploaded(true);
                      showToast('Property Doc Uploaded', uploaded.fileName, 'success');
                    }
                  } finally {
                    setUploading(null);
                  }
                }}
                style={[styles.docBtn, propertyDocUploaded && propertyDocUrl ? styles.docBtnDone : null]}
              >
                <Ionicons
                  name={propertyDocUploaded && propertyDocUrl ? 'checkmark-circle' : 'document-text-outline'}
                  size={18}
                  color={propertyDocUploaded && propertyDocUrl ? SemanticColors.success : BrandColors.deepNavy}
                />
                <Text style={styles.docText}>
                  {uploading === 'propertyDoc'
                    ? 'Uploading property NOC...'
                    : propertyDocUrl
                    ? 'Property Ownership Photo Uploaded ✓ (Tap to change)'
                    : 'Tap to Upload Property Deed / NOC Photo (Required)'}
                </Text>
              </TouchableOpacity>
              {propertyDocUrl ? (
                <Image
                  source={{ uri: propertyDocUrl }}
                  style={{ width: '100%', height: 118, borderRadius: Radii.md, marginBottom: 10 }}
                  resizeMode="cover"
                />
              ) : null}
            </Card>

            <Card>
              <Text style={styles.sectionHeading}>Payout Bank (Admin Escrow + 8h Release)</Text>
              <InputField label="Bank Name" value={bankName} onChangeText={setBankName} />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Account Number"
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="IFSC Code"
                    value={ifscCode}
                    onChangeText={setIfscCode}
                    autoCapitalize="characters"
                  />
                </View>
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Bistro &amp; Bed Owner Standards &amp; Privacy Pledge</Text>
                  <Text style={styles.switchSub}>
                    Keep all payments on Roamverly, never ask guests for IDs/numbers in chat, and ensure clean check-in.
                  </Text>
                </View>
                <Switch
                  value={agreedStandards}
                  onValueChange={setAgreedStandards}
                  trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
                  thumbColor={BrandColors.deepNavy}
                />
              </View>
            </Card>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <Card>
              <Badge
                label="READY TO LAUNCH"
                bg={SemanticColors.successSoft}
                fg={SemanticColors.success}
              />
              <Text style={styles.reviewHeading}>Review Your Owner Application & First Stay</Text>
              {galleryImages[0] ? (
                <ListingImage uri={galleryImages[0]} style={styles.reviewCover} label={city} />
              ) : null}
              <Text style={styles.reviewTitle}>{title}</Text>
              <Text style={styles.reviewMeta}>
                {category} • {spaceType} • {neighborhood}, {city}
              </Text>
              <Text style={styles.reviewMeta}>
                Up to {maxGuests} guests • {bedrooms} bed • {bathrooms} bath • {unitCount} unit(s)
              </Text>
              <Divider />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Nightly / Weekend Rate</Text>
                <Text style={styles.summaryVal}>
                  ₹{nightlyNum} / ₹{weekendNum} (+₹{cleaningNum} cleaning)
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Booking & Policy</Text>
                <Text style={styles.summaryVal}>
                  {instantBook ? 'Instant Book' : 'Request to Book'} • {policy}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Check-In Access</Text>
                <Text style={styles.summaryVal}>
                  {accessMethod} ({accessCode})
                </Text>
              </View>
              <Divider />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Owner Brand</Text>
                <Text style={styles.summaryVal}>{businessName}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>KYC Status</Text>
                <Text style={styles.summaryVal}>
                  Aadhaar •••• {aadhaar.replace(/\D/g, '').slice(-4)} • PAN {panNumber.toUpperCase()}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Payout Account</Text>
                <Text style={styles.summaryVal}>
                  {bankName} •••• {accountNumber.replace(/\D/g, '').slice(-4)} ({ifscCode.toUpperCase()})
                </Text>
              </View>

              <Button
                title="Save as Draft & Open Owner Mode"
                variant="outline"
                size="sm"
                onPress={() => handleLaunch('draft')}
                style={{ marginTop: 12 }}
              />
            </Card>
          </>
        ) : null}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  hostSwitchPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
  },
  hostSwitchText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  progressWrap: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    backgroundColor: BrandColors.white,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  progressSeg: {
    flex: 1,
    height: 5,
    borderRadius: Radii.pill,
  },
  progressSegActive: { backgroundColor: BrandColors.warmGold },
  progressSegIdle: { backgroundColor: '#E2E8F0' },
  wrap: { padding: Spacing.lg, gap: 14 },
  heroCard: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
    gap: 8,
  },
  heroTitle: { ...Typography.h1, color: BrandColors.white },
  heroSub: { ...Typography.body, color: '#CBD5E1', lineHeight: 20 },
  heroSteps: { gap: 8, marginTop: 6 },
  heroStepItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroStepText: { fontSize: 13, fontWeight: '600', color: BrandColors.ivory, flex: 1 },
  sectionHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 10 },
  subLabel: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy, marginBottom: 8 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catCard: {
    width: '48%',
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: SemanticColors.background,
    gap: 4,
  },
  catCardActive: {
    borderColor: BrandColors.warmGoldDark,
    backgroundColor: BrandColors.warmGoldSoft,
  },
  catTitle: { fontSize: 13, fontWeight: '700', color: BrandColors.charcoal },
  catTitleActive: { color: BrandColors.deepNavy },
  catDesc: { fontSize: 11, color: SemanticColors.textSecondary },
  spaceRow: { gap: 8 },
  spacePill: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: SemanticColors.background,
  },
  spacePillActive: {
    borderColor: BrandColors.deepNavy,
    backgroundColor: BrandColors.deepNavy,
  },
  spaceText: { fontSize: 13, fontWeight: '700', color: BrandColors.deepNavy },
  spaceTextActive: { color: BrandColors.white },
  row: { flexDirection: 'row', gap: 10 },
  hint: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 6 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoCard: {
    width: '48%',
    height: 104,
    borderRadius: Radii.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  photoCardActive: { borderColor: BrandColors.warmGold },
  photoImg: { width: '100%', height: '100%' },
  photoBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(20,33,61,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBadgeActive: { backgroundColor: SemanticColors.success },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: SemanticColors.background,
  },
  chipActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: BrandColors.deepNavy },
  chipTextActive: { color: BrandColors.white },
  earningsBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    borderRadius: Radii.md,
    padding: 12,
    marginBottom: 12,
    gap: 4,
  },
  earningsTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  earningsTitle: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  earningsBig: { fontSize: 20, fontWeight: '800', color: BrandColors.deepNavy },
  earningsSmall: { fontSize: 12, fontWeight: '600', color: SemanticColors.textSecondary },
  earningsBreakdown: { fontSize: 12, color: SemanticColors.textSecondary, lineHeight: 17 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: SemanticColors.border,
    marginBottom: 10,
  },
  switchTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  switchSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  docBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: SemanticColors.background,
    marginBottom: 12,
  },
  docBtnDone: {
    borderColor: SemanticColors.success,
    backgroundColor: SemanticColors.successSoft,
  },
  docText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy, flex: 1 },
  reviewHeading: { ...Typography.h2, color: BrandColors.deepNavy, marginVertical: 8 },
  reviewCover: { width: '100%', height: 170, borderRadius: Radii.md, marginBottom: 10 },
  reviewTitle: { ...Typography.h2, color: BrandColors.deepNavy },
  reviewMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
    gap: 12,
  },
  summaryLabel: { ...Typography.caption, color: SemanticColors.textSecondary },
  summaryVal: { ...Typography.caption, fontWeight: '700', color: BrandColors.deepNavy, textAlign: 'right', flex: 1 },
  footerRow: { flexDirection: 'row', gap: 10 },
});
