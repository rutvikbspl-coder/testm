import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SupportContactCard } from '../../../src/components/SupportContactCard';
import { IdentityProofCard } from '../../../src/components/IdentityProofCard';
import { pickAndUploadImage } from '../../../src/utils/cloudinary';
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

export default function HostMoreScreen() {
  const {
    appMode,
    currentUser,
    switchRole,
    logout,
    deleteAccountLive,
    conversations,
    updateProfile,
    updateHostProfile,
    quickTemplates,
    addQuickReplyTemplate,
    deleteQuickReplyTemplate,
    confirmAction,
    showToast,
  } = useAppState();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState<'id' | 'property' | null>(null);

  const hostId = currentUser?.hostProfile?.id || 'host_01';
  const unreadChats = conversations
    .filter((c) => c.hostId === hostId || c.hostId === currentUser?.id)
    .reduce((s, c) => s + c.unreadForHost, 0);

  const [editingProfile, setEditingProfile] = useState(false);
  const [bizName, setBizName] = useState(currentUser?.hostProfile?.businessName || '');
  const [bizAddress, setBizAddress] = useState(currentUser?.hostProfile?.address || '');
  const [bizBio, setBizBio] = useState(currentUser?.hostProfile?.bio || '');
  const [payoutBank, setPayoutBank] = useState(currentUser?.hostProfile?.payoutBankLabel || '');

  useEffect(() => {
    if (editingProfile) return;
    setBizName(currentUser?.hostProfile?.businessName || '');
    setBizAddress(currentUser?.hostProfile?.address || '');
    setBizBio(currentUser?.hostProfile?.bio || '');
    setPayoutBank(currentUser?.hostProfile?.payoutBankLabel || '');
  }, [
    editingProfile,
    currentUser?.hostProfile?.businessName,
    currentUser?.hostProfile?.address,
    currentUser?.hostProfile?.bio,
    currentUser?.hostProfile?.payoutBankLabel,
  ]);

  const [showTemplates, setShowTemplates] = useState(false);
  const [tplTitle, setTplTitle] = useState('');
  const [tplBody, setTplBody] = useState('');
  const [notice, setNotice] = useState<string | undefined>();
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel="OWNER ACCOUNT"
        onSwitchRole={() => {
          logout();
          router.replace('/(auth)/welcome');
        }}
      />
      <AppHeader
        title="More & Owner Settings"
        subtitle={currentUser?.hostProfile?.businessName || currentUser?.name}
      />

      <View style={styles.wrap}>
        {notice ? (
          <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(undefined)} />
        ) : null}

        <Card>
          <View style={styles.profileRow}>
            <TouchableOpacity
              onPress={async () => {
                setUploadingAvatar(true);
                try {
                  const uploaded = await pickAndUploadImage({
                    folder: 'roamverly/avatars',
                    aspect: [1, 1],
                    appMode,
                  });
                  if (uploaded) {
                    updateProfile({ avatarUrl: uploaded.url });
                    setNotice(
                      `Owner profile photo updated (${uploaded.provider === 'cloudinary' ? 'Cloudinary CDN' : 'Cloudinary Test Mode'}).`
                    );
                  }
                } catch (err) {
                  showToast('Upload Failed', err instanceof Error ? err.message : 'Unable to upload photo.', 'danger');
                } finally {
                  setUploadingAvatar(false);
                }
              }}
              style={styles.avatarWrap}
            >
              {currentUser?.avatarUrl ? (
                <Image source={{ uri: currentUser.avatarUrl }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{currentUser?.initials || 'MN'}</Text>
                </View>
              )}
              <View style={styles.camBadge}>
                <Ionicons
                  name={uploadingAvatar ? 'hourglass-outline' : 'camera'}
                  size={11}
                  color={BrandColors.white}
                />
              </View>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{currentUser?.hostProfile?.businessName || currentUser?.name}</Text>
              <Text style={styles.sub}>{currentUser?.hostProfile?.address}</Text>
              <Badge
                label={
                  currentUser?.hostProfile?.verificationStatus === 'verified'
                    ? 'Provider Verified • Route Active'
                    : 'Pending Verification'
                }
                bg={SemanticColors.successSoft}
                fg={SemanticColors.success}
              />
            </View>
            <Button
              title={editingProfile ? 'Close' : 'Edit'}
              size="sm"
              variant="outline"
              onPress={() => {
                setBizName(currentUser?.hostProfile?.businessName || '');
                setBizAddress(currentUser?.hostProfile?.address || '');
                setBizBio(currentUser?.hostProfile?.bio || '');
                setPayoutBank(currentUser?.hostProfile?.payoutBankLabel || '');
                setEditingProfile((v) => !v);
              }}
            />
          </View>
          <Divider />
          <Text style={styles.bankLabel}>
            Payout Account: {currentUser?.hostProfile?.payoutBankLabel}
          </Text>

          {editingProfile ? (
            <View style={{ marginTop: 12 }}>
              <InputField label="Business / Residence Name" value={bizName} onChangeText={setBizName} />
              <InputField label="Primary Address" value={bizAddress} onChangeText={setBizAddress} />
              <InputField label="Owner Bio" value={bizBio} onChangeText={setBizBio} multiline />
              <InputField label="Verified Payout Bank" value={payoutBank} onChangeText={setPayoutBank} />
              <Button
                title="Save Owner Profile"
                variant="gold"
                size="sm"
                onPress={() => {
                  updateHostProfile({
                    businessName: bizName.trim() || currentUser?.hostProfile?.businessName,
                    address: bizAddress.trim() || currentUser?.hostProfile?.address,
                    bio: bizBio.trim() || currentUser?.hostProfile?.bio,
                    payoutBankLabel: payoutBank.trim() || currentUser?.hostProfile?.payoutBankLabel,
                  });
                  setEditingProfile(false);
                  setNotice('Owner business profile & payout account updated.');
                }}
              />
            </View>
          ) : null}
        </Card>

        <IdentityProofCard
          title="Owner Identity & Property Proof"
          subtitle="Verified ID & Ownership document visible to booked guests and Admin."
          personName={currentUser?.name}
          avatarUrl={currentUser?.avatarUrl}
          kyc={currentUser?.kycVerification}
          panNumber={currentUser?.hostProfile?.panNumber}
          aadhaarLast4={currentUser?.hostProfile?.aadhaarLast4}
          aadhaarDocUrl={currentUser?.hostProfile?.aadhaarDocUrl}
          aadhaarDocName={currentUser?.hostProfile?.aadhaarDocName}
          propertyDocUrl={currentUser?.hostProfile?.propertyDocUrl}
          propertyDocName={currentUser?.hostProfile?.propertyDocName}
          gstin={currentUser?.hostProfile?.gstin}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            title={uploadingDoc === 'id' ? 'Uploading ID...' : 'Update ID Proof Photo'}
            variant="outline"
            size="sm"
            icon="id-card-outline"
            loading={uploadingDoc === 'id'}
            style={{ flex: 1 }}
            onPress={async () => {
              setUploadingDoc('id');
              try {
                const uploaded = await pickAndUploadImage({ folder: 'roamverly/kyc', appMode });
                if (uploaded) {
                  updateProfile({
                    kycVerification: {
                      idType: currentUser?.kycVerification?.idType || 'Aadhaar',
                      idNumberMasked:
                        currentUser?.kycVerification?.idNumberMasked ||
                        (currentUser?.hostProfile?.aadhaarLast4
                          ? `XXXX-XXXX-${currentUser.hostProfile.aadhaarLast4}`
                          : 'XXXX-XXXX-0000'),
                      documentFileName: uploaded.fileName,
                      documentUrl: uploaded.url,
                      selfieVerified: true,
                      status: 'verified',
                      verifiedAt: new Date().toISOString(),
                    },
                  });
                  updateHostProfile({
                    aadhaarDocName: uploaded.fileName,
                    aadhaarDocUrl: uploaded.url,
                  });
                  setNotice('Owner ID proof photo updated.');
                }
              } finally {
                setUploadingDoc(null);
              }
            }}
          />
          <Button
            title={uploadingDoc === 'property' ? 'Uploading Doc...' : 'Update Property Proof'}
            variant="outline"
            size="sm"
            icon="document-attach-outline"
            loading={uploadingDoc === 'property'}
            style={{ flex: 1 }}
            onPress={async () => {
              setUploadingDoc('property');
              try {
                const uploaded = await pickAndUploadImage({ folder: 'roamverly/host-docs', appMode });
                if (uploaded) {
                  updateHostProfile({
                    propertyDocName: uploaded.fileName,
                    propertyDocUrl: uploaded.url,
                  });
                  setNotice('Property ownership proof photo updated.');
                }
              } finally {
                setUploadingDoc(null);
              }
            }}
          />
        </View>

        <Card style={styles.menuCard}>
          <TouchableOpacity onPress={() => router.push('/(host)/profile')} style={styles.menuRow}>
            <Ionicons name="person-circle-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Owner Profile & Public Stays View</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity
            onPress={() => {
              switchRole('guest');
              router.replace('/(guest)/explore');
            }}
            style={styles.menuRow}
          >
            <Ionicons name="compass-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Explore Apartments (Guest Mode)</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(host)/earnings')} style={styles.menuRow}>
            <Ionicons name="wallet-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Earnings & Admin Escrow (+8h)</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(host)/messages')} style={styles.menuRow}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>
              Guest Messages {unreadChats > 0 ? `(${unreadChats} unread)` : ''}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(host)/notifications')} style={styles.menuRow}>
            <Ionicons name="notifications-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Notifications & Reminders</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(host)/reviews')} style={styles.menuRow}>
            <Ionicons name="star-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Reviews & Replies</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => router.push('/(host)/units')} style={styles.menuRow}>
            <Ionicons name="layers-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Units & Property Mapping</Text>
            <Ionicons name="chevron-forward" size={18} color={SemanticColors.textMuted} />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity onPress={() => setShowTemplates((v) => !v)} style={styles.menuRow}>
            <Ionicons name="flash-outline" size={20} color={BrandColors.deepNavy} />
            <Text style={styles.menuText}>Quick Reach-Out Templates ({quickTemplates.length})</Text>
            <Ionicons
              name={showTemplates ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={SemanticColors.textMuted}
            />
          </TouchableOpacity>
        </Card>

        {showTemplates ? (
          <Card style={styles.tplCard}>
            <Text style={styles.tplHeading}>Saved Owner Quick-Reply Templates</Text>
            {quickTemplates.map((tpl) => (
              <View key={tpl.id} style={styles.tplItem}>
                <View style={styles.tplTop}>
                  <Text style={styles.tplTitle}>{tpl.title}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      void confirmAction({
                        title: 'Delete Template',
                        message: `Remove quick-reply template "${tpl.title}"?`,
                        confirmText: 'Delete',
                        tone: 'danger',
                        onConfirm: () => deleteQuickReplyTemplate(tpl.id),
                      });
                    }}
                  >
                    <Ionicons name="trash-outline" size={16} color={SemanticColors.danger} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.tplBody}>{tpl.body}</Text>
              </View>
            ))}
            <Divider />
            <InputField
              label="New Template Title"
              placeholder="e.g., Late Night Self Check-in"
              value={tplTitle}
              onChangeText={setTplTitle}
            />
            <InputField
              label="Message Text"
              placeholder="Type your reusable reach-out message..."
              value={tplBody}
              onChangeText={setTplBody}
              multiline
            />
            <Button
              title="+ Save Custom Template"
              size="sm"
              variant="gold"
              onPress={() => {
                if (!tplTitle.trim() || !tplBody.trim()) return;
                addQuickReplyTemplate(tplTitle, tplBody, 'custom');
                setTplTitle('');
                setTplBody('');
                setNotice('Saved custom quick-reply template for guest chats.');
              }}
            />
          </Card>
        ) : null}

        <SupportContactCard role="host" title="Contact Bistro & Bed Owner Support" compact />

        <Card style={styles.supportCard}>
          <Text style={styles.supportTitle}>Compliance &amp; Account Privacy</Text>
          <Text style={styles.supportHint}>
            Owner verification &amp; payout compliance details are available in our Privacy Policy &amp; Terms.
          </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/legal')} style={{ marginTop: 8 }}>
            <Text style={styles.legalLink}>Privacy Policy, Terms &amp; Account Deletion Info</Text>
          </TouchableOpacity>
        </Card>

        <Button
          title="Switch to Guest Mode"
          variant="gold"
          icon="compass-outline"
          onPress={() => {
            switchRole('guest');
            router.replace('/(guest)/explore');
          }}
        />

        <Button
          title="Sign Out"
          variant="outline"
          icon="log-out-outline"
          onPress={() => {
            void confirmAction({
              title: 'Sign Out',
              message: 'Are you sure you want to sign out of your Bistro & Bed Owner account?',
              confirmText: 'Sign Out',
              tone: 'danger',
              onConfirm: () => {
                logout();
                router.replace('/(auth)/welcome');
              },
            });
          }}
        />

        {deleteConfirm ? (
          <Card style={styles.deleteCard}>
            <Text style={styles.deleteTitle}>Permanently Delete Owner Account?</Text>
            <Text style={styles.deleteSub}>
              This pauses your listings and permanently removes your personal details, KYC
              documents, sessions, notifications, and push tokens.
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
                title="Delete Forever"
                variant="danger"
                size="sm"
                onPress={async () => {
                  try {
                    await deleteAccountLive();
                    router.replace('/(auth)/welcome');
                  } catch {
                    showToast('Delete Failed', 'Unable to delete account right now.', 'danger');
                  }
                }}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : (
          <Button
            title="Delete Account"
            variant="ghost"
            icon="trash-outline"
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
  avatarWrap: { position: 'relative' },
  avatarImg: { width: 54, height: 54, borderRadius: 27 },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: BrandColors.warmGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: BrandColors.deepNavy,
    borderWidth: 2,
    borderColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: BrandColors.deepNavy, fontWeight: '800', fontSize: 17 },
  name: { ...Typography.h2, color: BrandColors.deepNavy },
  sub: { ...Typography.caption, color: SemanticColors.textSecondary, marginVertical: 3 },
  bankLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700' },
  menuCard: { paddingVertical: 10 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  menuText: { ...Typography.bodySemi, color: BrandColors.deepNavy, flex: 1 },
  tplCard: { gap: 8, backgroundColor: '#FFFDF8', borderColor: BrandColors.warmGold },
  tplHeading: { ...Typography.h3, color: BrandColors.deepNavy },
  tplItem: {
    padding: 10,
    borderRadius: Radii.md,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.border,
  },
  tplTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tplTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  tplBody: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 4 },
  supportCard: { backgroundColor: '#EEF2F8' },
  supportTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  supportText: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 4 },
  supportHint: { ...Typography.caption, color: SemanticColors.textMuted, marginTop: 4 },
  legalLink: { ...Typography.bodySemi, color: BrandColors.warmGoldDark },
  deleteCard: { borderColor: SemanticColors.danger, backgroundColor: SemanticColors.dangerSoft },
  deleteTitle: { ...Typography.h3, color: SemanticColors.danger },
  deleteSub: { ...Typography.caption, color: BrandColors.charcoal, marginTop: 4 },
});
