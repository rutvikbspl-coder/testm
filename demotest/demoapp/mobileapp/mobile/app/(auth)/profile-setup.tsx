import React, { useState } from 'react';
import { View, Text, Switch, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader, Button, Card, DemoBanner, InputField, ScreenWrapper } from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';
import { pickAndUploadImage } from '../../src/utils/cloudinary';

export default function ProfileSetupScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { appMode, loginWithEmailOtp, showToast } = useAppState();

  const [name, setName] = useState('Riya Deshpande');
  const [phone, setPhone] = useState('+91 98450 22334');
  const [city, setCity] = useState('Bengaluru');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [aadhaar, setAadhaar] = useState('5482-9104-7732');
  const [idUploaded, setIdUploaded] = useState(true);
  const [idDocUrl, setIdDocUrl] = useState('');
  const [uploading, setUploading] = useState<string | null>(null);
  const [alsoHost, setAlsoHost] = useState(false);
  const [businessName, setBusinessName] = useState('Deshpande Serviced Homes');
  const [propertyAddress, setPropertyAddress] = useState('Indiranagar, Bengaluru');
  const [panNumber, setPanNumber] = useState('ABCDE1234F');
  const [ifscCode, setIfscCode] = useState('HDFC0001234');
  const [accountNo, setAccountNo] = useState('50100482910421');
  const [error, setError] = useState<string | undefined>();

  const handleComplete = () => {
    if (!name.trim()) {
      setError('Full name is required');
      return;
    }
    const cleanAadhaar = aadhaar.replace(/\D/g, '');
    if (cleanAadhaar.length < 12) {
      setError('Enter a valid 12-digit Aadhaar number for KYC verification.');
      return;
    }
    if (!idUploaded) {
      setError('Upload Aadhaar front & back document to verify identity.');
      return;
    }
    if (alsoHost && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber.trim().toUpperCase())) {
      setError('Enter a valid 10-char PAN number (e.g. ABCDE1234F) for Owner payouts.');
      return;
    }

    const last4 = cleanAadhaar.slice(-4);
    loginWithEmailOtp(
      email || 'traveler.demo@roamverly.example',
      name,
      city,
      alsoHost
        ? {
            businessName,
            address: propertyAddress.trim() || `${city.trim() || 'Bengaluru'}, India`,
            payoutBankLabel: `HDFC Bank •••• ${accountNo.slice(-4) || '1044'} (IFSC ${ifscCode.trim().toUpperCase()})`,
            panNumber: panNumber.trim().toUpperCase(),
            aadhaarLast4: last4,
            propertyDocName: 'Property_Ownership_NOC.pdf',
            ifscCode: ifscCode.trim().toUpperCase(),
            accountNumberMasked: `•••• ${accountNo.slice(-4) || '1044'}`,
          }
        : undefined,
      {
        phone: phone.trim(),
        avatarUrl: avatarUrl || undefined,
        kycVerification: {
          idType: 'Aadhaar',
          idNumberMasked: `XXXX-XXXX-${last4}`,
          documentFileName: 'Aadhaar_Front_Back.pdf',
          documentUrl: idDocUrl || undefined,
          selfieVerified: true,
          status: 'verified',
          verifiedAt: new Date().toISOString(),
        },
      }
    );
    router.replace(alsoHost ? '/(host)/dashboard' : '/(guest)/explore');
  };

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner roleLabel="KYC PROFILE SETUP" note="Verify Aadhaar, PAN & Payout Bank" />
      <AppHeader
        title="Complete Profile & KYC"
        subtitle={email || 'New Bistro & Bed Account'}
        onBack={() => router.back()}
      />
      <View style={styles.wrap}>
        <Card>
          <View style={styles.avatarRow}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarBox}>
                <Ionicons name="person-outline" size={22} color={BrandColors.deepNavy} />
              </View>
            )}
            <Button
              title={
                uploading === 'avatar'
                  ? 'Uploading...'
                  : avatarUrl
                  ? 'Change Profile Photo'
                  : 'Upload Profile Photo (Cloudinary)'
              }
              size="sm"
              variant="outline"
              icon="cloud-upload-outline"
              loading={uploading === 'avatar'}
              onPress={async () => {
                setUploading('avatar');
                try {
                  const res = await pickAndUploadImage({
                    folder: 'roamverly/avatars',
                    aspect: [1, 1],
                    appMode,
                  });
                  if (res) {
                    setAvatarUrl(res.url);
                    showToast('Photo Uploaded', 'Profile picture ready.', 'success');
                  }
                } finally {
                  setUploading(null);
                }
              }}
              style={{ flex: 1 }}
            />
          </View>
          <InputField
            label="Full Name (as on Aadhaar)"
            value={name}
            onChangeText={setName}
            placeholder="Your full name"
            error={error}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="Phone (+91)" value={phone} onChangeText={setPhone} />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Home City" value={city} onChangeText={setCity} />
            </View>
          </View>
          <InputField
            label="Aadhaar Number (12 digits)"
            value={aadhaar}
            onChangeText={setAadhaar}
            placeholder="5482-9104-7732"
          />
          <TouchableOpacity
            onPress={async () => {
              setUploading('kyc');
              try {
                const res = await pickAndUploadImage({
                  folder: 'roamverly/kyc',
                  appMode,
                });
                if (res) {
                  setIdDocUrl(res.url);
                  setIdUploaded(true);
                  showToast('KYC Photo Uploaded', res.fileName, 'success');
                }
              } finally {
                setUploading(null);
              }
            }}
            style={[styles.docBtn, idUploaded && styles.docBtnDone]}
          >
            <Ionicons
              name={idUploaded ? 'checkmark-circle' : 'cloud-upload-outline'}
              size={16}
              color={idUploaded ? SemanticColors.success : BrandColors.deepNavy}
            />
            <Text style={styles.docText}>
              {uploading === 'kyc'
                ? 'Uploading Aadhaar image...'
                : idDocUrl
                ? 'Aadhaar Photo Uploaded (Cloudinary) ✓'
                : idUploaded
                ? 'Aadhaar Front & Back Ready (Tap to Upload Photo)'
                : 'Upload Aadhaar Front & Back (Cloudinary)'}
            </Text>
          </TouchableOpacity>

          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.switchTitle}>Also apply to become an Owner</Text>
              <Text style={styles.switchSub}>
                Requires PAN Card, property address & bank IFSC for 8h automated payouts.
              </Text>
            </View>
            <Switch
              value={alsoHost}
              onValueChange={setAlsoHost}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
          {alsoHost ? (
            <>
              <InputField
                label="Owner / Residence Name"
                value={businessName}
                onChangeText={setBusinessName}
              />
              <InputField
                label="Property Address"
                value={propertyAddress}
                onChangeText={setPropertyAddress}
              />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="PAN Card"
                    value={panNumber}
                    onChangeText={setPanNumber}
                    autoCapitalize="characters"
                    maxLength={10}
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
              <InputField
                label="Payout Account Number"
                value={accountNo}
                onChangeText={setAccountNo}
                keyboardType="number-pad"
              />
            </>
          ) : null}
          <Button
            title={alsoHost ? 'Verify KYC & Open Owner Dashboard' : 'Verify KYC & Explore Apartments'}
            variant="gold"
            onPress={handleComplete}
          />
        </Card>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatarImg: { width: 52, height: 52, borderRadius: 26 },
  avatarBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: BrandColors.warmGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', gap: 10 },
  docBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: SemanticColors.background,
    marginBottom: 10,
  },
  docBtnDone: {
    borderColor: SemanticColors.success,
    backgroundColor: SemanticColors.successSoft,
  },
  docText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: SemanticColors.border,
  },
  switchText: { flex: 1 },
  switchTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  switchSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
});
