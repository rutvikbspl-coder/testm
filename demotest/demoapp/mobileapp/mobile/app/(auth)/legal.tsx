import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader, Button, Card, Divider, ScreenWrapper } from '../../src/components/UI';
import { PUBLIC_WEB_BASE_URL } from '../../src/services/api';
import { BrandColors, BrandMeta, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';

export default function LegalAndPrivacyScreen() {
  const openWebUrl = (path: string) => {
    void Linking.openURL(`${PUBLIC_WEB_BASE_URL}${path}`).catch(() => undefined);
  };

  return (
    <ScreenWrapper padded={false}>
      <AppHeader
        title="Privacy, Terms & Data Safety"
        subtitle="Bistro & Bed Compliance & Account Deletion"
        onBack={() => router.back()}
      />

      <View style={styles.wrap}>
        <Card style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="shield-checkmark-outline" size={20} color={BrandColors.warmGoldDark} />
            <Text style={styles.heading}>Privacy Policy</Text>
          </View>
          <Text style={styles.body}>
            Bistro &amp; Bed collects only the details required to run stay discovery, bookings,
            direct owner payouts, live guest-owner chat, and notifications:
          </Text>
          <Text style={styles.bullet}>• Account info: Name, email, phone number, city, and optional avatar.</Text>
          <Text style={styles.bullet}>
            • Verification (KYC): Masked government ID details and optional document images uploaded via Cloudinary.
          </Text>
          <Text style={styles.bullet}>
            • Location: Device or searched coordinates used only to show distance to listed stays.
          </Text>
          <Text style={styles.bullet}>
            • Payments: Order/payment verification references processed securely via Razorpay.
          </Text>
          <Text style={styles.bullet}>
            • Push Notifications: Device Expo Push Tokens used solely for stay, booking, and chat alerts.
          </Text>
          <Button
            title="Open Full Privacy Policy (Web)"
            size="sm"
            variant="outline"
            icon="open-outline"
            onPress={() => openWebUrl('/privacy-policy')}
            style={{ marginTop: 8 }}
          />
        </Card>

        <Card style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="document-text-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.heading}>Terms of Service</Text>
          </View>
          <Text style={styles.body}>
            Guests and Property Owners agree to provide accurate identity details, honor confirmed
            check-in/check-out policies, and respect our in-app chat safety rules (external contact
            sharing before check-in is restricted for user safety).
          </Text>
          <Button
            title="Open Terms of Service (Web)"
            size="sm"
            variant="outline"
            icon="open-outline"
            onPress={() => openWebUrl('/terms')}
            style={{ marginTop: 8 }}
          />
        </Card>

        <Card style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="trash-outline" size={20} color={SemanticColors.danger} />
            <Text style={styles.heading}>Account &amp; Data Deletion</Text>
          </View>
          <Text style={styles.body}>
            You can permanently delete your account inside the app under Profile → Delete Account
            (or Owner Settings → Delete Account), or via our public web portal without signing into
            the app. Deletion removes personal profile data, KYC documents, sessions, wishlists,
            notifications, and push tokens immediately while retaining anonymized statutory tax
            ledger records.
          </Text>
          <Divider />
          <Text style={styles.supportText}>
            Support: {BrandMeta.supportEmail} • {BrandMeta.supportPhone}
          </Text>
          <Button
            title="Open Web Account Deletion Portal"
            size="sm"
            variant="danger"
            icon="open-outline"
            onPress={() => openWebUrl('/account-deletion')}
            style={{ marginTop: 8 }}
          />
        </Card>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: Spacing.lg, gap: 14 },
  card: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { ...Typography.h3, color: BrandColors.deepNavy },
  body: { ...Typography.body, color: BrandColors.charcoal, lineHeight: 20 },
  bullet: { ...Typography.caption, color: SemanticColors.textSecondary, lineHeight: 18 },
  supportText: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
});

