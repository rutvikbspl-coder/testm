import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppState } from '../store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';
import { AppHeader, Badge, Button, DemoBanner, InputField } from './UI';
import { copyToClipboard, formatCheckInGuideText } from '../utils/checkIn';
import { pickAndUploadImage } from '../utils/cloudinary';
import {
  CHAT_PRIVACY_CASE_STUDY,
  getChatPrivacyState,
  redactMessageForPrivacy,
  SAFE_CHAT_ATTACHMENTS,
  validateChatMessage,
} from '../utils/chatPrivacy';
import { formatDateTime } from '../utils/format';

const GUEST_QUICK_PROMPTS = [
  'Hi! Could I request early check-in or bag drop?',
  'Sharing my arrival ETA — I will arrive around 2:30 PM.',
  'Is covered parking available for our stay?',
];

export function ChatThreadView({
  conversationId,
  viewerRole,
  onBack,
  onSwitchRole,
}: {
  conversationId: string;
  viewerRole: 'guest' | 'host';
  onBack: () => void;
  onSwitchRole: () => void;
}) {
  const {
    appMode,
    conversations,
    apartments,
    bookings,
    quickTemplates,
    addQuickReplyTemplate,
    sendMessage,
    markConversationRead,
    fetchConversationMessagesLive,
    verifyCheckIn,
    verifyCheckOut,
    showToast,
  } = useAppState();
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<string | undefined>();
  const [showAddTpl, setShowAddTpl] = useState(false);
  const [showAttachGuard, setShowAttachGuard] = useState(false);
  const [showSafetyCaseStudy, setShowSafetyCaseStudy] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState<string | undefined>();
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplBody, setNewTplBody] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [uploadingChatImg, setUploadingChatImg] = useState(false);
  const [liveCounterpartyPhone, setLiveCounterpartyPhone] = useState<string | undefined>();
  const listRef = useRef<FlatList>(null);

  const thread = conversations.find((c) => c.id === conversationId);
  const apt = apartments.find((a) => a.id === thread?.apartmentId);
  const linkedBooking = bookings.find(
    (b) =>
      (thread?.bookingReference && b.reference === thread.bookingReference) ||
      (b.apartmentId === thread?.apartmentId && b.guestId === thread?.guestId)
  );

  const privacyState = useMemo(() => getChatPrivacyState(linkedBooking), [linkedBooking]);

  const liveValidation = useMemo(() => {
    if (!draft.trim() && !pendingAttachment) return { allowed: true };
    return validateChatMessage(draft, pendingAttachment, privacyState);
  }, [draft, pendingAttachment, privacyState]);

  const counterpartyPhone = useMemo(() => {
    if (!privacyState.canViewPhone) return undefined;
    if (liveCounterpartyPhone) return liveCounterpartyPhone;
    if (viewerRole === 'guest') {
      return apt?.hostPhone || '+91 98201 44556';
    }
    return linkedBooking?.guestPhone;
  }, [privacyState.canViewPhone, liveCounterpartyPhone, viewerRole, apt?.hostPhone, linkedBooking?.guestPhone]);

  useEffect(() => {
    markConversationRead(conversationId, viewerRole);
    void fetchConversationMessagesLive(conversationId).then((privacy) => {
      if (privacy?.counterpartyPhone) {
        setLiveCounterpartyPhone(privacy.counterpartyPhone);
      }
    });
  }, [conversationId, viewerRole]);

  if (!thread) {
    return (
      <SafeAreaView style={styles.safe}>
        <AppHeader title="Conversation" onBack={onBack} />
        <View style={styles.missing}>
          <Text style={styles.missingText}>Conversation not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const counterparty = viewerRole === 'guest' ? thread.hostName : thread.guestName;

  const handleSend = () => {
    if (!draft.trim() && !pendingAttachment) return;
    const validation = validateChatMessage(draft, pendingAttachment, privacyState);
    if (!validation.allowed) {
      setBlockedNotice(
        `${validation.reason || 'Restricted content detected.'}${validation.hint ? ` ${validation.hint}` : ''}`
      );
      return;
    }
    const res = sendMessage(thread.id, draft, pendingAttachment, viewerRole);
    if (!res.ok) {
      setBlockedNotice(res.error);
      return;
    }
    setBlockedNotice(undefined);
    setDraft('');
    setPendingAttachment(undefined);
    setShowAttachGuard(false);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const handleTryAttachment = (label: string) => {
    const check = validateChatMessage('', label, privacyState);
    if (!check.allowed) {
      setBlockedNotice(
        `${check.reason || 'Document sharing blocked.'}${check.hint ? ` ${check.hint}` : ''}`
      );
      showToast('Document Blocked', check.reason || 'Personal documents cannot be shared in chat.', 'danger');
      return;
    }
    setBlockedNotice(undefined);
    setPendingAttachment(label);
    setShowAttachGuard(false);
  };

  const insertCheckInGuide = () => {
    if (!apt) return;
    setDraft(formatCheckInGuideText(apt, linkedBooking));
  };

  const handleCopyPhone = async () => {
    if (!counterpartyPhone) return;
    const ok = await copyToClipboard(counterpartyPhone);
    if (ok) {
      setCopiedPhone(true);
      showToast('Phone Copied', `${counterpartyPhone} copied for your active stay.`, 'success');
      setTimeout(() => setCopiedPhone(false), 2000);
    }
  };

  const handleCallPhone = () => {
    if (!counterpartyPhone) return;
    const cleanTel = counterpartyPhone.replace(/[^+\d]/g, '');
    void Linking.openURL(`tel:${cleanTel}`).catch(() => {
      showToast('Call Ready', `Dial ${counterpartyPhone} from your phone.`, 'info');
    });
  };

  const isUnlockedStay = privacyState.phase === 'checked_in';
  const isRemovedPostStay =
    privacyState.phase === 'post_checkout' || privacyState.phase === 'closed';

  const bannerTheme = isUnlockedStay
    ? {
        bg: '#ECFDF5',
        border: '#A7F3D0',
        badgeBg: SemanticColors.successSoft,
        badgeFg: SemanticColors.success,
        icon: 'call-outline' as const,
        iconColor: SemanticColors.success,
      }
    : isRemovedPostStay
    ? {
        bg: '#F8FAFC',
        border: SemanticColors.borderStrong,
        badgeBg: '#E2E8F0',
        badgeFg: BrandColors.charcoal,
        icon: 'eye-off-outline' as const,
        iconColor: SemanticColors.textSecondary,
      }
    : {
        bg: '#FFFBEB',
        border: '#FDE68A',
        badgeBg: BrandColors.warmGoldSoft,
        badgeFg: BrandColors.warmGoldDark,
        icon: 'shield-checkmark-outline' as const,
        iconColor: BrandColors.warmGoldDark,
      };

  const roleAttachments = SAFE_CHAT_ATTACHMENTS.filter((item) => item.roles.includes(viewerRole));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <DemoBanner
        roleLabel={viewerRole === 'guest' ? 'GUEST CHAT' : 'OWNER CHAT'}
        note="Airbnb-style contact & document privacy active"
        onSwitchRole={onSwitchRole}
      />
      <AppHeader
        title={counterparty}
        subtitle={`${thread.apartmentTitle}${thread.bookingReference ? ` • ${thread.bookingReference}` : ''}`}
        onBack={onBack}
        rightAction={
          <TouchableOpacity
            onPress={() => setShowSafetyCaseStudy((v) => !v)}
            style={styles.rulesBtn}
            accessibilityLabel="Chat Privacy Rules"
          >
            <Ionicons name="shield-checkmark-outline" size={15} color={BrandColors.deepNavy} />
            <Text style={styles.rulesBtnText}>Rules</Text>
          </TouchableOpacity>
        }
      />

      {/* Airbnb-style Stay Contact Lifecycle Banner */}
      <View
        style={[
          styles.privacyBanner,
          { backgroundColor: bannerTheme.bg, borderBottomColor: bannerTheme.border },
        ]}
      >
        <View style={styles.privacyTopRow}>
          <View style={styles.privacyTitleRow}>
            <Ionicons name={bannerTheme.icon} size={15} color={bannerTheme.iconColor} />
            <Badge
              label={privacyState.badgeLabel}
              bg={bannerTheme.badgeBg}
              fg={bannerTheme.badgeFg}
            />
          </View>
          <View style={styles.privacyRightActions}>
            {viewerRole === 'guest' ? (
              <TouchableOpacity
                onPress={() =>
                  router.push({ pathname: '/(guest)/host/[id]', params: { id: thread.hostId } })
                }
                style={styles.miniLinkPill}
              >
                <Text style={styles.miniLinkText}>Owner Profile</Text>
              </TouchableOpacity>
            ) : null}
            {linkedBooking ? (
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname:
                      viewerRole === 'host' ? '/(host)/booking/[id]' : '/(guest)/booking/[id]',
                    params: { id: linkedBooking.id },
                  })
                }
                style={styles.miniLinkPill}
              >
                <Text style={styles.miniLinkText}>Booking</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => setShowSafetyCaseStudy((v) => !v)}
              style={styles.miniInfoPill}
            >
              <Text style={styles.miniInfoText}>
                {showSafetyCaseStudy ? 'Hide Guide' : 'Privacy Info'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.privacyDesc}>{privacyState.description}</Text>

        {privacyState.canViewPhone && counterpartyPhone ? (
          <View style={styles.contactCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.contactLabel}>
                {viewerRole === 'guest' ? 'OWNER VERIFIED PHONE' : 'GUEST VERIFIED PHONE'}
              </Text>
              <Text style={styles.contactNumber}>{counterpartyPhone}</Text>
            </View>
            <TouchableOpacity onPress={handleCopyPhone} style={styles.contactActionBtn}>
              <Ionicons name="copy-outline" size={14} color={BrandColors.deepNavy} />
              <Text style={styles.contactActionText}>{copiedPhone ? 'Copied' : 'Copy'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleCallPhone} style={styles.contactCallBtn}>
              <Ionicons name="call" size={14} color={BrandColors.white} />
              <Text style={styles.contactCallText}>Call</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.lockedContactRow}>
            <Ionicons
              name={isRemovedPostStay ? 'trash-outline' : 'lock-closed-outline'}
              size={13}
              color={SemanticColors.textSecondary}
            />
            <Text style={styles.lockedContactText}>
              {isRemovedPostStay
                ? 'Phone number info removed after check-out • Documents blocked'
                : 'Phone number info hidden until Check-In • Documents blocked'}
            </Text>
          </View>
        )}

        {appMode === 'demo' &&
        linkedBooking &&
        ['confirmed', 'checked_in'].includes(linkedBooking.status) ? (
          <View style={styles.demoStayControls}>
            <Text style={styles.demoStayLabel}>Demo Stay Lifecycle:</Text>
            {linkedBooking.status === 'confirmed' ? (
              <TouchableOpacity
                onPress={() => {
                  verifyCheckIn(linkedBooking.id, viewerRole === 'host' ? 'host_manual' : 'guest_self');
                  setBlockedNotice(undefined);
                }}
                style={styles.demoStepBtn}
              >
                <Ionicons name="log-in-outline" size={13} color={BrandColors.deepNavy} />
                <Text style={styles.demoStepBtnText}>Simulate Check-In (Show #)</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => {
                  verifyCheckOut(linkedBooking.id, viewerRole === 'host' ? 'host_manual' : 'guest_self');
                  setBlockedNotice(undefined);
                }}
                style={styles.demoStepBtnWarn}
              >
                <Ionicons name="log-out-outline" size={13} color={SemanticColors.danger} />
                <Text style={styles.demoStepBtnWarnText}>Simulate Check-Out (Remove #)</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : null}
      </View>

      {showSafetyCaseStudy ? (
        <View style={styles.caseStudyCard}>
          <View style={styles.caseStudyHeader}>
            <Text style={styles.caseStudyTitle}>Airbnb-Style Chat Privacy & Safety Rules</Text>
            <TouchableOpacity onPress={() => setShowSafetyCaseStudy(false)}>
              <Ionicons name="close" size={18} color={BrandColors.deepNavy} />
            </TouchableOpacity>
          </View>
          {CHAT_PRIVACY_CASE_STUDY.map((rule) => (
            <View key={rule.id} style={styles.caseStudyRow}>
              <Ionicons
                name={rule.icon as keyof typeof Ionicons.glyphMap}
                size={16}
                color={BrandColors.warmGoldDark}
                style={{ marginTop: 2 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.caseStudyRuleTitle}>{rule.title}</Text>
                <Text style={styles.caseStudyRuleDesc}>{rule.summary}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 4 : 0}
      >
        <FlatList
          ref={listRef}
          data={thread.messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const isMine = item.senderRole === viewerRole;
            const visibleText = redactMessageForPrivacy(item.text, privacyState);
            return (
              <View style={[styles.bubbleWrap, isMine ? styles.alignEnd : styles.alignStart]}>
                <View style={[styles.bubble, isMine ? styles.myBubble : styles.theirBubble]}>
                  <Text style={[styles.msgText, isMine ? styles.myText : styles.theirText]}>
                    {visibleText}
                  </Text>
                  {item.attachmentLabel ? (
                    <View style={styles.attachPill}>
                      <Ionicons
                        name="document-attach-outline"
                        size={14}
                        color={isMine ? BrandColors.warmGold : BrandColors.deepNavy}
                      />
                      <Text
                        style={[
                          styles.attachText,
                          { color: isMine ? BrandColors.ivory : BrandColors.deepNavy },
                        ]}
                      >
                        {item.attachmentLabel}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.metaRow}>
                    <Text style={[styles.timeText, isMine && { color: '#CBD5E1' }]}>
                      {formatDateTime(item.createdAt)}
                    </Text>
                    {isMine ? (
                      <Ionicons
                        name={item.read ? 'checkmark-done' : 'checkmark'}
                        size={13}
                        color={item.read ? BrandColors.warmGold : '#CBD5E1'}
                      />
                    ) : null}
                  </View>
                </View>
              </View>
            );
          }}
        />

        {showAddTpl && viewerRole === 'host' ? (
          <View style={styles.tplEditor}>
            <View style={styles.tplHeader}>
              <Text style={styles.tplHeading}>Save Custom Reach-Out Template</Text>
              <TouchableOpacity onPress={() => setShowAddTpl(false)}>
                <Ionicons name="close" size={18} color={BrandColors.deepNavy} />
              </TouchableOpacity>
            </View>
            <InputField
              label="Template Name"
              placeholder="e.g., Parking & Gate Info"
              value={newTplTitle}
              onChangeText={setNewTplTitle}
            />
            <InputField
              label="Message Body"
              placeholder="Type reusable message (no phone numbers/IDs)..."
              value={newTplBody}
              onChangeText={setNewTplBody}
              multiline
            />
            <Button
              title="Save & Use Template"
              size="sm"
              variant="gold"
              onPress={() => {
                if (!newTplTitle.trim() || !newTplBody.trim()) return;
                addQuickReplyTemplate(newTplTitle, newTplBody, 'custom');
                setDraft(newTplBody.trim());
                setNewTplTitle('');
                setNewTplBody('');
                setShowAddTpl(false);
              }}
            />
          </View>
        ) : null}

        {showAttachGuard ? (
          <View style={styles.attachGuardSheet}>
            <View style={styles.attachGuardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.attachGuardTitle}>Safe Stay Attachments Only</Text>
                <Text style={styles.attachGuardSub}>
                  Never share Aadhaar, PAN, Passport, Driving License, or bank/card PDFs in chat.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowAttachGuard(false)}>
                <Ionicons name="close" size={18} color={BrandColors.deepNavy} />
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.attachChipsRow}
            >
              {roleAttachments.map((att) => (
                <TouchableOpacity
                  key={att.label}
                  onPress={() => handleTryAttachment(att.label)}
                  style={styles.safeAttachChip}
                >
                  <Ionicons name="image-outline" size={14} color={BrandColors.deepNavy} />
                  <View>
                    <Text style={styles.safeAttachTitle}>{att.label}</Text>
                    <Text style={styles.safeAttachKind}>{att.kind}</Text>
                  </View>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                disabled={uploadingChatImg}
                onPress={async () => {
                  setUploadingChatImg(true);
                  try {
                    const res = await pickAndUploadImage({
                      folder: 'roamverly/chat-stay-photos',
                      appMode,
                    });
                    if (res) {
                      handleTryAttachment(`StayPhoto_${res.fileName}`);
                    }
                  } catch (err) {
                    showToast(
                      'Upload Failed',
                      err instanceof Error ? err.message : 'Unable to pick photo.',
                      'danger'
                    );
                  } finally {
                    setUploadingChatImg(false);
                  }
                }}
                style={styles.safeAttachChip}
              >
                <Ionicons name="cloud-upload-outline" size={14} color={BrandColors.deepNavy} />
                <View>
                  <Text style={styles.safeAttachTitle}>
                    {uploadingChatImg ? 'Uploading...' : 'Upload Stay Photo'}
                  </Text>
                  <Text style={styles.safeAttachKind}>Cloudinary (No IDs)</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleTryAttachment('Aadhaar_Front_Back.pdf')}
                style={styles.blockedAttachChip}
              >
                <Ionicons name="ban-outline" size={14} color={SemanticColors.danger} />
                <View>
                  <Text style={styles.blockedAttachTitle}>Aadhaar_Front_Back.pdf</Text>
                  <Text style={styles.blockedAttachKind}>Blocked by policy (Test)</Text>
                </View>
              </TouchableOpacity>
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.quickStripWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickStrip}
          >
            {viewerRole === 'host' ? (
              <>
                {apt ? (
                  <TouchableOpacity onPress={insertCheckInGuide} style={styles.quickChipGold}>
                    <Ionicons name="key-outline" size={13} color={BrandColors.deepNavy} />
                    <Text style={styles.quickChipGoldText}>Insert Check-in Guide</Text>
                  </TouchableOpacity>
                ) : null}
                {quickTemplates.map((tpl) => (
                  <TouchableOpacity
                    key={tpl.id}
                    onPress={() => {
                      setDraft(tpl.body);
                      setBlockedNotice(undefined);
                    }}
                    style={styles.quickChip}
                  >
                    <Text style={styles.quickChipText}>{tpl.title}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={() => setShowAddTpl((v) => !v)}
                  style={styles.quickChipDashed}
                >
                  <Text style={styles.quickChipText}>+ Custom Template</Text>
                </TouchableOpacity>
              </>
            ) : (
              GUEST_QUICK_PROMPTS.map((q) => (
                <TouchableOpacity
                  key={q}
                  onPress={() => {
                    setDraft(q);
                    setBlockedNotice(undefined);
                  }}
                  style={styles.quickChip}
                >
                  <Text style={styles.quickChipText} numberOfLines={1}>
                    {q}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>

        {!liveValidation.allowed || blockedNotice ? (
          <View style={styles.restrictionBar}>
            <Ionicons name="alert-circle" size={16} color={SemanticColors.danger} />
            <Text style={styles.restrictionText}>
              {blockedNotice || liveValidation.reason}
            </Text>
            {blockedNotice ? (
              <TouchableOpacity onPress={() => setBlockedNotice(undefined)}>
                <Ionicons name="close" size={16} color={SemanticColors.danger} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {pendingAttachment ? (
          <View style={styles.pendingAttachBar}>
            <Ionicons name="attach" size={16} color={BrandColors.deepNavy} />
            <Text style={styles.pendingAttachText}>{pendingAttachment}</Text>
            <TouchableOpacity onPress={() => setPendingAttachment(undefined)}>
              <Ionicons name="close-circle" size={18} color={SemanticColors.danger} />
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.composer}>
          <TouchableOpacity
            onPress={() => setShowAttachGuard((v) => !v)}
            style={styles.attachBtn}
            accessibilityLabel="Safe stay attachments"
          >
            <Ionicons name="attach" size={20} color={BrandColors.deepNavy} />
          </TouchableOpacity>
          <TextInput
            value={draft}
            onChangeText={(val) => {
              setDraft(val);
              if (blockedNotice) setBlockedNotice(undefined);
            }}
            placeholder={
              privacyState.canSharePhoneInChat
                ? `Message ${counterparty} (no ID docs or external links)...`
                : `Message ${counterparty} (no phone #, email, or docs)...`
            }
            placeholderTextColor={SemanticColors.textMuted}
            style={styles.input}
            multiline
          />
          <TouchableOpacity
            onPress={handleSend}
            style={[
              styles.sendBtn,
              !liveValidation.allowed && styles.sendBtnBlocked,
            ]}
          >
            <Ionicons
              name={liveValidation.allowed ? 'send' : 'ban-outline'}
              size={18}
              color={BrandColors.white}
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: SemanticColors.background },
  flex: { flex: 1 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  missingText: { ...Typography.body, color: SemanticColors.textSecondary },
  rulesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  rulesBtnText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  privacyBanner: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 6,
  },
  privacyTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 8,
    rowGap: 6,
  },
  privacyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  privacyRightActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  miniLinkPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  miniLinkText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  miniInfoPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.deepNavy,
  },
  miniInfoText: { fontSize: 11, fontWeight: '700', color: BrandColors.white },
  privacyDesc: {
    fontSize: 12,
    lineHeight: 16,
    color: BrandColors.charcoal,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 2,
  },
  contactLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: SemanticColors.success,
  },
  contactNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: BrandColors.deepNavy,
    marginTop: 1,
  },
  contactActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.background,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  contactActionText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  contactCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.success,
  },
  contactCallText: { fontSize: 11, fontWeight: '700', color: BrandColors.white },
  lockedContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  lockedContactText: {
    fontSize: 11,
    fontWeight: '600',
    color: SemanticColors.textSecondary,
    flex: 1,
  },
  demoStayControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20,33,61,0.08)',
  },
  demoStayLabel: { fontSize: 11, fontWeight: '700', color: SemanticColors.textSecondary },
  demoStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  demoStepBtnText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  demoStepBtnWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.dangerSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  demoStepBtnWarnText: { fontSize: 11, fontWeight: '700', color: SemanticColors.danger },
  caseStudyCard: {
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.borderStrong,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    gap: 8,
  },
  caseStudyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  caseStudyTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  caseStudyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  caseStudyRuleTitle: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  caseStudyRuleDesc: { fontSize: 11, lineHeight: 15, color: SemanticColors.textSecondary },
  listContent: { padding: Spacing.lg, gap: 10 },
  bubbleWrap: { marginBottom: 4 },
  alignEnd: { alignItems: 'flex-end' },
  alignStart: { alignItems: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    borderRadius: Radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  myBubble: {
    backgroundColor: BrandColors.deepNavy,
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    borderBottomLeftRadius: 4,
  },
  msgText: { ...Typography.body },
  myText: { color: BrandColors.white },
  theirText: { color: BrandColors.charcoal },
  attachPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(233,162,59,0.16)',
  },
  attachText: { fontSize: 12, fontWeight: '600' },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  timeText: { fontSize: 10, color: SemanticColors.textMuted },
  tplEditor: {
    backgroundColor: '#FFFDF8',
    borderTopWidth: 1,
    borderColor: BrandColors.warmGold,
    padding: Spacing.md,
  },
  tplHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  tplHeading: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  attachGuardSheet: {
    backgroundColor: BrandColors.white,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.borderStrong,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: 8,
  },
  attachGuardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  attachGuardTitle: { fontSize: 12, fontWeight: '800', color: BrandColors.deepNavy },
  attachGuardSub: { fontSize: 11, color: SemanticColors.danger, marginTop: 2 },
  attachChipsRow: { gap: 8 },
  safeAttachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.background,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  safeAttachTitle: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  safeAttachKind: { fontSize: 10, color: SemanticColors.textSecondary },
  blockedAttachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.dangerSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  blockedAttachTitle: { fontSize: 11, fontWeight: '700', color: SemanticColors.danger },
  blockedAttachKind: { fontSize: 10, color: SemanticColors.danger },
  quickStripWrap: {
    backgroundColor: BrandColors.white,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  quickStrip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.background,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    maxWidth: 220,
  },
  quickChipDashed: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: BrandColors.warmGoldDark,
  },
  quickChipText: { fontSize: 12, fontWeight: '600', color: BrandColors.deepNavy },
  quickChipGold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  quickChipGoldText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  restrictionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SemanticColors.dangerSoft,
    borderTopWidth: 1,
    borderTopColor: '#FECACA',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  restrictionText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: SemanticColors.danger,
    lineHeight: 16,
  },
  pendingAttachBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BrandColors.warmGoldSoft,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  pendingAttachText: { flex: 1, fontSize: 12, fontWeight: '600', color: BrandColors.deepNavy },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: BrandColors.white,
    borderTopWidth: 1,
    borderTopColor: SemanticColors.border,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    backgroundColor: SemanticColors.background,
    borderRadius: Radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 9,
    color: BrandColors.charcoal,
    fontSize: 14,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BrandColors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnBlocked: {
    backgroundColor: SemanticColors.danger,
  },
});
