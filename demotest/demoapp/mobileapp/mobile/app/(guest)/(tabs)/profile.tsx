import React, { useEffect, useState } from 'react';
import { View, Text, Switch, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  InputField,
  ScreenWrapper,
  StatusBanner,
} from '../../../src/components/UI';
import { useAppState } from '../../../src/store/AppStateContext';
import { BrandColors, BrandMeta, Radii, SemanticColors, Spacing, Typography } from '../../../src/theme/tokens';

export default function GuestProfileScreen() {
  const {
    currentUser,
    reviews,
    bookings,
    updateProfile,
    switchRole,
    becomeHost,
    scheduleBackgroundTestNotification,
    logout,
    savedIds,
  } = useAppState();
  const myReviewCount = reviews.filter((r) => r.guestId === currentUser?.id).length;
  const pendingReviewCount = bookings.filter(
    (b) =>
      b.guestId === currentUser?.id &&
      ['checked_out', 'completed'].includes(b.status) &&
      !b.reviewed
  ).length;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(currentUser?.name || '');
  const [city, setCity] = useState(currentUser?.city || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [showHostForm, setShowHostForm] = useState(false);
  const [bizName, setBizName] = useState(`${currentUser?.name || 'Roamverly'} Stays`);
  const [bizAddress, setBizAddress] = useState('Indiranagar, Bengaluru');
  const [bankLabel, setBankLabel] = useState('HDFC Bank •••• 4821 (Demo Route)');
  const [hostAadhaar, setHostAadhaar] = useState('5482-9104-7732');
  const [hostPan, setHostPan] = useState('ABCDE1234F');
  const [hostIfsc, setHostIfsc] = useState('HDFC0001234');
  const [profileError, setProfileError] = useState<string | undefined>();
  const [hostError, setHostError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [showLegal, setShowLegal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setCity(currentUser.city);
      setPhone(currentUser.phone);
      setBizName(`${currentUser.name} Stays`);
    }
  }, [currentUser?.id]);

  const isAlsoHost = currentUser?.roles.includes('host');

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="GUEST PROFILE"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader title="Profile & Account" subtitle={currentUser?.email} />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <Card>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{currentUser?.initials || 'RV'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{currentUser?.name}</Text>
              <Text style={styles.meta}>
                {currentUser?.city} • {currentUser?.phone}
              </Text>
              <Badge
                label={isAlsoHost ? 'Guest & Host Account' : 'Guest Account'}
                bg={BrandColors.warmGoldSoft}
                fg={BrandColors.warmGoldDark}
              />
            </View>
            <Button
              title={editing ? 'Cancel' : 'Edit'}
              size="sm"
              variant="outline"
              onPress={() => setEditing((v) => !v)}
            />
          </View>

          {editing ? (
            <View style={{ marginTop: 14 }}>
              <InputField label="Full Name" value={name} onChangeText={setName} error={profileError} />
              <InputField label="City" value={city} onChangeText={setCity} />
              <InputField label="Contact Phone" value={phone} onChangeText={setPhone} />
              <Button
                title="Save Profile"
                onPress={() => {
                  if (!name.trim()) {
                    setProfileError('Full name is required');
                    return;
                  }
                  setProfileError(undefined);
                  updateProfile({ name: name.trim(), city: city.trim(), phone: phone.trim() });
                  setEditing(false);
                  setNotice('Profile details updated.');
                }}
              />
            </View>
          ) : null}
        </Card>

        <Card style={styles.hostCtaCard}>
          <Text style={styles.hostCtaTitle}>
            {isAlsoHost ? 'Switch to Host Workspace' : 'Become a Roamverly Host'}
          </Text>
          <Text style={styles.hostCtaSub}>
            {isAlsoHost
              ? 'Manage your listings, units, calendar rates, guest arrivals & Checkout+8h earnings.'
              : 'Apply with this same account. Complete profile & Route bank details to list apartments.'}
          </Text>
          {isAlsoHost ? (
            <Button
              title="Open Host Mode"
              variant="gold"
              icon="key-outline"
              onPress={() => {
                switchRole('host');
                router.replace('/(host)/dashboard');
              }}
            />
          ) : showHostForm ? (
            <View style={{ marginTop: 8 }}>
              <InputField label="Business / Residence Name" value={bizName} onChangeText={setBizName} error={hostError} />
              <InputField label="Primary Address" value={bizAddress} onChangeText={setBizAddress} />
              <InputField label="Aadhaar Number (12 digits)" value={hostAadhaar} onChangeText={setHostAadhaar} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <InputField label="PAN Card" value={hostPan} onChangeText={setHostPan} autoCapitalize="characters" maxLength={10} />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField label="Bank IFSC" value={hostIfsc} onChangeText={setHostIfsc} autoCapitalize="characters" />
                </View>
              </View>
              <InputField label="Payout Bank (Demo Route)" value={bankLabel} onChangeText={setBankLabel} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={() => {
                    setShowHostForm(false);
                    setHostError(undefined);
                  }}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Verify KYC & Become Host"
                  variant="gold"
                  onPress={() => {
                    if (!bizName.trim() || !bizAddress.trim() || !bankLabel.trim()) {
                      setHostError('Enter business name, address, and payout bank details.');
                      return;
                    }
                    const digits = hostAadhaar.replace(/\D/g, '');
                    if (digits.length < 12 || !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(hostPan.trim().toUpperCase())) {
                      setHostError('Enter valid 12-digit Aadhaar and 10-char PAN for Host KYC.');
                      return;
                    }
                    setHostError(undefined);
                    becomeHost(bizName, bizAddress, bankLabel, {
                      aadhaarLast4: digits.slice(-4),
                      panNumber: hostPan.trim().toUpperCase(),
                      ifscCode: hostIfsc.trim().toUpperCase(),
                      propertyDocName: 'Property_Ownership_NOC.pdf',
                    });
                    router.replace('/(host)/dashboard');
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : (
            <Button
              title="Apply to Become a Host"
              variant="gold"
              icon="add-circle-outline"
              onPress={() => setShowHostForm(true)}
            />
          )}
        </Card>

        <Card style={styles.menuCard}>
          <TouchableOpacity onPress={() => router.push('/(guest)/saved')} style={styles.menuRow}>
            <Ionicons name="heart-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Saved Apartments ({savedIds.length})</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(guest)/bookings')} style={styles.menuRow}>
            <Ionicons name="calendar-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>My Trips & Bookings</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(guest)/payments')} style={styles.menuRow}>
            <Ionicons name="card-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Payment History & Receipts</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(guest)/reviews')} style={styles.menuRow}>
            <Ionicons name="star-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>
              My Reviews & Ratings ({myReviewCount}
              {pendingReviewCount > 0 ? ` • ${pendingReviewCount} pending` : ''})
            </Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
        </Card>

        <Card>
          <Text style={styles.cardHeading}>Notification Preferences</Text>
          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Push alerts (bookings & messages)</Text>
            <Switch
              value={currentUser?.pushOptIn ?? true}
              onValueChange={(val) => updateProfile({ pushOptIn: val })}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Opted-in stay offers</Text>
            <Switch
              value={currentUser?.marketingOptIn ?? true}
              onValueChange={(val) => updateProfile({ marketingOptIn: val })}
              trackColor={{ false: '#CBD5E1', true: BrandColors.warmGold }}
              thumbColor={BrandColors.deepNavy}
            />
          </View>
          <Button
            title="Test Mobile Background Push (2.5s)"
            size="sm"
            variant="outline"
            icon="notifications-outline"
            onPress={() => scheduleBackgroundTestNotification('guest')}
            style={{ marginTop: 8 }}
          />
        </Card>

        <Card>
          <Text style={styles.cardHeading}>Support, Privacy & Terms</Text>
          <Text style={styles.supportText}>
            Platform Support: {BrandMeta.supportEmail} • {BrandMeta.supportPhone}
          </Text>
          <TouchableOpacity onPress={() => setShowLegal((v) => !v)} style={{ marginTop: 8 }}>
            <Text style={styles.linkText}>
              {showLegal ? 'Hide Privacy & Terms Summary' : 'View Privacy Policy & Terms'}
            </Text>
          </TouchableOpacity>
          {showLegal ? (
            <Text style={styles.legalBody}>
              Roamverly stores booking snapshots, encrypted verification references, and audit logs.
              In Phase 1 demo mode, no real payments or personal records are transmitted.
            </Text>
          ) : null}
        </Card>

        <Button
          title="Log Out / Switch Demo Role"
          variant="outline"
          icon="log-out-outline"
          onPress={() => {
            logout();
            router.replace('/(auth)/welcome');
          }}
        />

        {deleteConfirm ? (
          <Card style={styles.deleteCard}>
            <Text style={styles.deleteTitle}>Confirm Demo Account Deletion?</Text>
            <Text style={styles.deleteSub}>
              In production, account deletion anonymizes PII while retaining statutory financial ledger records.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setDeleteConfirm(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Delete Demo Session"
                variant="danger"
                size="sm"
                onPress={() => {
                  logout();
                  router.replace('/(auth)/welcome');
                }}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : (
          <Button
            title="Delete Account"
            variant="ghost"
            onPress={() => setDeleteConfirm(true)}
          />
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: BrandColors.warmGold, fontWeight: '800', fontSize: 18 },
  name: { ...Typography.h2, color: BrandColors.deepNavy },
  meta: { ...Typography.caption, color: SemanticColors.textSecondary, marginVertical: 3 },
  hostCtaCard: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy, gap: 8 },
  hostCtaTitle: { ...Typography.h2, color: BrandColors.white },
  hostCtaSub: { ...Typography.caption, color: '#CBD5E1', marginBottom: 4 },
  menuCard: { paddingVertical: 10 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  menuText: { ...Typography.bodySemi, color: BrandColors.deepNavy, flex: 1 },
  cardHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 8 },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  prefLabel: { ...Typography.body, color: BrandColors.charcoal, flex: 1 },
  supportText: { ...Typography.caption, color: SemanticColors.textSecondary },
  linkText: { ...Typography.bodySemi, color: BrandColors.warmGoldDark },
  legalBody: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 8, lineHeight: 18 },
  deleteCard: { borderColor: SemanticColors.danger, backgroundColor: SemanticColors.dangerSoft },
  deleteTitle: { ...Typography.h3, color: SemanticColors.danger },
  deleteSub: { ...Typography.caption, color: BrandColors.charcoal, marginTop: 4 },
});

