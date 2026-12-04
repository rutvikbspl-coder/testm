import React, { useEffect, useRef, useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppState } from '../store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';
import { AppHeader, Button, DemoBanner, InputField } from './UI';
import { formatCheckInGuideText } from '../utils/checkIn';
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
    conversations,
    apartments,
    bookings,
    quickTemplates,
    addQuickReplyTemplate,
    sendMessage,
    markConversationRead,
  } = useAppState();
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<string | undefined>();
  const [showAddTpl, setShowAddTpl] = useState(false);
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplBody, setNewTplBody] = useState('');
  const listRef = useRef<FlatList>(null);

  const thread = conversations.find((c) => c.id === conversationId);
  const apt = apartments.find((a) => a.id === thread?.apartmentId);
  const linkedBooking = bookings.find(
    (b) =>
      (thread?.bookingReference && b.reference === thread.bookingReference) ||
      (b.apartmentId === thread?.apartmentId && b.guestId === thread?.guestId)
  );

  useEffect(() => {
    markConversationRead(conversationId, viewerRole);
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
    sendMessage(thread.id, draft, pendingAttachment, viewerRole);
    setDraft('');
    setPendingAttachment(undefined);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const insertCheckInGuide = () => {
    if (!apt) return;
    setDraft(formatCheckInGuideText(apt, linkedBooking));
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <DemoBanner
        roleLabel={viewerRole === 'guest' ? 'GUEST CHAT' : 'HOST CHAT'}
        note="Flexible templates & instant reach-out"
        onSwitchRole={onSwitchRole}
      />
      <AppHeader
        title={counterparty}
        subtitle={`${thread.apartmentTitle}${thread.bookingReference ? ` • ${thread.bookingReference}` : ''}`}
        onBack={onBack}
      />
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
            return (
              <View style={[styles.bubbleWrap, isMine ? styles.alignEnd : styles.alignStart]}>
                <View style={[styles.bubble, isMine ? styles.myBubble : styles.theirBubble]}>
                  <Text style={[styles.msgText, isMine ? styles.myText : styles.theirText]}>
                    {item.text}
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
              placeholder="Type reusable message..."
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
                    onPress={() => setDraft(tpl.body)}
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
                <TouchableOpacity key={q} onPress={() => setDraft(q)} style={styles.quickChip}>
                  <Text style={styles.quickChipText} numberOfLines={1}>
                    {q}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>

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
            onPress={() =>
              setPendingAttachment(
                viewerRole === 'host' ? 'HouseGuide_Roamverly.pdf' : 'Arrival_Itinerary.jpg'
              )
            }
            style={styles.attachBtn}
            accessibilityLabel="Attach sample file"
          >
            <Ionicons name="attach" size={20} color={BrandColors.deepNavy} />
          </TouchableOpacity>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={`Message ${counterparty}...`}
            placeholderTextColor={SemanticColors.textMuted}
            style={styles.input}
            multiline
          />
          <TouchableOpacity onPress={handleSend} style={styles.sendBtn}>
            <Ionicons name="send" size={18} color={BrandColors.white} />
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
});
