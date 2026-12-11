import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RoamverlyMark } from './RoamverlyLogo';
import { Badge, Button, Card, Divider, InputField } from './UI';
import { useAppState } from '../store/AppStateContext';
import {
  BrandColors,
  BrandMeta,
  Radii,
  SemanticColors,
  Spacing,
  Typography,
} from '../theme/tokens';
import { SupportTicketCategory } from '../types/models';

const CATEGORY_OPTIONS: Array<{
  key: SupportTicketCategory;
  label: string;
}> = [
  { key: 'payment_refund', label: 'Payment & Refund' },
  { key: 'booking_issue', label: 'Booking & Stay' },
  { key: 'payout_escrow', label: '8h Escrow Payout' },
  { key: 'property_safety', label: 'Check-In / Safety' },
  { key: 'account_general', label: 'General Help' },
];

interface SupportContactCardProps {
  role: 'guest' | 'host';
  bookingReference?: string;
  title?: string;
  compact?: boolean;
}

export function SupportContactCard({
  role,
  bookingReference,
  title,
  compact = false,
}: SupportContactCardProps) {
  const { supportTickets, createSupportTicket, currentUser } = useAppState();
  const [expanded, setExpanded] = useState(!compact);
  const [category, setCategory] = useState<SupportTicketCategory>(
    bookingReference ? 'payment_refund' : role === 'host' ? 'payout_escrow' : 'account_general'
  );
  const [refInput, setRefInput] = useState(bookingReference || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | undefined>();
  const [successRef, setSuccessRef] = useState<string | undefined>();

  useEffect(() => {
    if (bookingReference) {
      setRefInput(bookingReference);
    }
  }, [bookingReference]);

  const roleTickets = supportTickets.filter(
    (t) => t.role === role && (!bookingReference || t.bookingReference === bookingReference)
  );

  const handleSubmit = async () => {
    setErrorMsg(undefined);
    setSuccessRef(undefined);
    if (!currentUser) {
      setErrorMsg('Please sign in to submit a tracked support ticket.');
      return;
    }
    if (subject.trim().length < 4) {
      setErrorMsg('Enter a short subject (at least 4 characters).');
      return;
    }
    if (message.trim().length < 8) {
      setErrorMsg('Describe your issue in at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createSupportTicket({
        role,
        category,
        bookingReference: refInput.trim() || undefined,
        subject: subject.trim(),
        message: message.trim(),
      });
      if (created) {
        setSuccessRef(created.reference);
        setSubject('');
        setMessage('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.brandRow}>
          <RoamverlyMark size={36} variant="navy" />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {title || (role === 'host' ? 'Bistro & Bed Owner Support' : 'Bistro & Bed Guest Support')}
            </Text>
            <Text style={styles.subtitle}>
              24×7 Escalation • Refunds, Escrow (+8h) &amp; Stay Concierge
            </Text>
          </View>
        </View>
        {compact ? (
          <Button
            title={expanded ? 'Hide' : 'Get Help'}
            size="sm"
            variant="outline"
            onPress={() => setExpanded((v) => !v)}
          />
        ) : null}
      </View>

      <View style={styles.quickContactRow}>
        <TouchableOpacity
          onPress={() => void Linking.openURL(`mailto:${BrandMeta.supportEmail}`)}
          style={styles.contactPill}
        >
          <Ionicons name="mail-outline" size={14} color={BrandColors.deepNavy} />
          <Text style={styles.contactPillText} numberOfLines={1}>
            {BrandMeta.supportEmail}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => void Linking.openURL('tel:+918041239900')}
          style={styles.contactPill}
        >
          <Ionicons name="call-outline" size={14} color={BrandColors.deepNavy} />
          <Text style={styles.contactPillText}>+91 80 4123 9900</Text>
        </TouchableOpacity>
      </View>

      {expanded ? (
        <View style={styles.formWrap}>
          <Divider />
          <Text style={styles.label}>Select Topic</Text>
          <View style={styles.chipRow}>
            {CATEGORY_OPTIONS.filter((opt) =>
              role === 'guest' ? opt.key !== 'payout_escrow' : true
            ).map((opt) => {
              const active = category === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => setCategory(opt.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <InputField
            label="Booking Reference (Optional)"
            placeholder="e.g., RV-2026-1001"
            value={refInput}
            onChangeText={setRefInput}
            autoCapitalize="characters"
          />
          <InputField
            label="Subject"
            placeholder={
              role === 'host'
                ? 'e.g., Refund adjustment or +8h settlement inquiry'
                : 'e.g., Need refund update or check-in assistance'
            }
            value={subject}
            onChangeText={setSubject}
          />
          <InputField
            label="Message to Support"
            placeholder="Share full details so our care team can help immediately..."
            value={message}
            onChangeText={setMessage}
            multiline
          />

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
          {successRef ? (
            <View style={styles.successBox}>
              <Ionicons name="checkmark-circle" size={16} color={SemanticColors.success} />
              <Text style={styles.successText}>
                Ticket {successRef} created. Support team response queued under 2 hours.
              </Text>
            </View>
          ) : null}

          <Button
            title="Submit Support Request"
            variant="primary"
            size="sm"
            icon="send-outline"
            loading={submitting}
            onPress={() => void handleSubmit()}
          />

          {roleTickets.length > 0 ? (
            <View style={styles.historyWrap}>
              <Text style={styles.historyTitle}>Your Recent Support Tickets ({roleTickets.length})</Text>
              {roleTickets.slice(0, 4).map((ticket) => (
                <View key={ticket.id} style={styles.ticketItem}>
                  <View style={styles.ticketTop}>
                    <Text style={styles.ticketRef}>
                      {ticket.reference}
                      {ticket.bookingReference ? ` • ${ticket.bookingReference}` : ''}
                    </Text>
                    <Badge
                      label={ticket.status.toUpperCase()}
                      bg={
                        ticket.status === 'resolved'
                          ? SemanticColors.successSoft
                          : BrandColors.warmGoldSoft
                      }
                      fg={
                        ticket.status === 'resolved'
                          ? SemanticColors.success
                          : BrandColors.warmGoldDark
                      }
                    />
                  </View>
                  <Text style={styles.ticketSubject}>{ticket.subject}</Text>
                  <Text style={styles.ticketBody} numberOfLines={2}>
                    {ticket.message}
                  </Text>
                  {ticket.supportReply ? (
                    <Text style={styles.ticketReply}>Care Note: {ticket.supportReply}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { ...Typography.h3, color: BrandColors.deepNavy },
  subtitle: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 1 },
  quickContactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  contactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.ivory,
  },
  contactPillText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  formWrap: { gap: 6 },
  label: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', marginBottom: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  chipActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  chipText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  chipTextActive: { color: BrandColors.warmGold },
  errorText: { ...Typography.caption, color: SemanticColors.danger, marginBottom: 4 },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: Radii.sm,
    backgroundColor: SemanticColors.successSoft,
    marginBottom: 4,
  },
  successText: { ...Typography.caption, color: SemanticColors.success, flex: 1, fontWeight: '600' },
  historyWrap: { marginTop: 10, gap: 8 },
  historyTitle: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '800' },
  ticketItem: {
    backgroundColor: BrandColors.ivory,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    borderRadius: Radii.md,
    padding: 10,
    gap: 4,
  },
  ticketTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  ticketRef: { fontSize: 11, fontWeight: '800', color: BrandColors.deepNavy },
  ticketSubject: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  ticketBody: { ...Typography.caption, color: SemanticColors.textSecondary },
  ticketReply: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '600', marginTop: 2 },
});
