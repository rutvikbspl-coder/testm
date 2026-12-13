import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';
import type { KycVerificationInfo } from '../types/models';
import { Badge, Card } from './UI';

interface ProofDocumentItem {
  label: string;
  fileName?: string;
  url?: string;
}

interface IdentityProofCardProps {
  title: string;
  subtitle?: string;
  personName?: string;
  avatarUrl?: string;
  kyc?: KycVerificationInfo | null;
  panNumber?: string;
  aadhaarLast4?: string;
  aadhaarDocUrl?: string;
  aadhaarDocName?: string;
  propertyDocUrl?: string;
  propertyDocName?: string;
  gstin?: string;
  compact?: boolean;
  onEditPress?: () => void;
  editLabel?: string;
}

export function IdentityProofCard({
  title,
  subtitle,
  personName,
  avatarUrl,
  kyc,
  panNumber,
  aadhaarLast4,
  aadhaarDocUrl,
  aadhaarDocName,
  propertyDocUrl,
  propertyDocName,
  gstin,
  compact = false,
  onEditPress,
  editLabel = 'Update ID',
}: IdentityProofCardProps) {
  const [previewDoc, setPreviewDoc] = useState<{ label: string; url: string } | null>(null);

  const primaryDocUrl = kyc?.documentUrl || aadhaarDocUrl || '';
  const primaryIdType = kyc?.idType || (aadhaarLast4 ? 'Aadhaar' : 'Government ID');
  const primaryIdNumber =
    kyc?.idNumberMasked || (aadhaarLast4 ? `XXXX-XXXX-${aadhaarLast4}` : 'Pending Verification');
  const isVerified = kyc?.status === 'verified' || Boolean(aadhaarLast4 || panNumber || primaryDocUrl);

  const docs: ProofDocumentItem[] = [];
  if (primaryDocUrl || kyc?.documentFileName || aadhaarDocName) {
    docs.push({
      label: `${primaryIdType} Proof Photo`,
      fileName: kyc?.documentFileName || aadhaarDocName,
      url: primaryDocUrl || undefined,
    });
  }
  if (propertyDocUrl || propertyDocName) {
    docs.push({
      label: 'Property Ownership Proof',
      fileName: propertyDocName,
      url: propertyDocUrl || undefined,
    });
  }

  return (
    <Card style={compact ? { ...styles.card, padding: Spacing.md } : styles.card}>
      <View style={styles.headerRow}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark-outline" size={20} color={BrandColors.deepNavy} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{title}</Text>
            <Badge
              label={isVerified ? 'Verified' : 'Pending'}
              icon={isVerified ? 'checkmark-circle' : 'time-outline'}
              bg={isVerified ? SemanticColors.successSoft : SemanticColors.warningSoft}
              fg={isVerified ? SemanticColors.success : SemanticColors.warning}
            />
          </View>
          {personName ? <Text style={styles.personName}>{personName}</Text> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {onEditPress ? (
          <TouchableOpacity onPress={onEditPress} style={styles.editBtn}>
            <Text style={styles.editBtnText}>{editLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.detailsGrid}>
        <View style={styles.detailChip}>
          <Text style={styles.detailLabel}>ID PROOF TYPE</Text>
          <Text style={styles.detailVal}>{primaryIdType}</Text>
        </View>
        <View style={styles.detailChip}>
          <Text style={styles.detailLabel}>ID NUMBER</Text>
          <Text style={styles.detailVal}>{primaryIdNumber}</Text>
        </View>
        {panNumber ? (
          <View style={styles.detailChip}>
            <Text style={styles.detailLabel}>PAN NUMBER</Text>
            <Text style={styles.detailVal}>{panNumber}</Text>
          </View>
        ) : null}
        {gstin ? (
          <View style={styles.detailChip}>
            <Text style={styles.detailLabel}>GSTIN</Text>
            <Text style={styles.detailVal}>{gstin}</Text>
          </View>
        ) : null}
      </View>

      {docs.length > 0 ? (
        <View style={styles.docsRow}>
          {docs.map((doc) => (
            <View key={doc.label} style={styles.docBox}>
              <Text style={styles.docBoxLabel}>{doc.label}</Text>
              {doc.url ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setPreviewDoc({ label: doc.label, url: doc.url! })}
                  style={styles.thumbWrap}
                >
                  <Image source={{ uri: doc.url }} style={styles.thumbImage} resizeMode="cover" />
                  <View style={styles.zoomBadge}>
                    <Ionicons name="expand-outline" size={12} color={BrandColors.white} />
                    <Text style={styles.zoomText}>Tap to view</Text>
                  </View>
                </TouchableOpacity>
              ) : (
                <View style={styles.placeholderBox}>
                  <Ionicons name="document-text-outline" size={18} color={SemanticColors.textMuted} />
                  <Text style={styles.placeholderText} numberOfLines={2}>
                    {doc.fileName || 'Document record on file'}
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.noPhotoRow}>
          <Ionicons name="image-outline" size={16} color={SemanticColors.textMuted} />
          <Text style={styles.noPhotoText}>No uploaded proof photo on file yet.</Text>
        </View>
      )}

      <Modal
        visible={Boolean(previewDoc)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewDoc(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPreviewDoc(null)}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{previewDoc?.label || 'Identity Proof'}</Text>
            <TouchableOpacity onPress={() => setPreviewDoc(null)} style={styles.modalClose}>
              <Ionicons name="close" size={22} color={BrandColors.white} />
            </TouchableOpacity>
          </View>
          {previewDoc?.url ? (
            <Image
              source={{ uri: previewDoc.url }}
              style={styles.modalImage}
              resizeMode="contain"
            />
          ) : null}
        </Pressable>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    backgroundColor: BrandColors.white,
    borderColor: SemanticColors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BrandColors.ivory,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BrandColors.ivory,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    ...Typography.h3,
    color: BrandColors.deepNavy,
    flexShrink: 1,
  },
  personName: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    fontWeight: '700',
    marginTop: 2,
  },
  subtitle: {
    ...Typography.caption,
    color: SemanticColors.textSecondary,
    marginTop: 2,
  },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.ivory,
  },
  editBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: BrandColors.deepNavy,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailChip: {
    minWidth: '46%',
    flex: 1,
    backgroundColor: BrandColors.ivory,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: SemanticColors.textMuted,
    letterSpacing: 0.4,
  },
  detailVal: {
    fontSize: 13,
    fontWeight: '700',
    color: BrandColors.deepNavy,
    marginTop: 2,
  },
  docsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  docBox: {
    flex: 1,
    minWidth: 140,
    gap: 6,
  },
  docBoxLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: SemanticColors.textSecondary,
  },
  thumbWrap: {
    position: 'relative',
    borderRadius: Radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: SemanticColors.border,
    backgroundColor: BrandColors.ivory,
  },
  thumbImage: {
    width: '100%',
    height: 112,
  },
  zoomBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(34,34,34,0.78)',
  },
  zoomText: {
    fontSize: 10,
    fontWeight: '700',
    color: BrandColors.white,
  },
  placeholderBox: {
    height: 82,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.ivory,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 4,
  },
  placeholderText: {
    fontSize: 11,
    color: SemanticColors.textSecondary,
    textAlign: 'center',
  },
  noPhotoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  noPhotoText: {
    ...Typography.caption,
    color: SemanticColors.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,17,17,0.92)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    ...Typography.h3,
    color: BrandColors.white,
  },
  modalClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImage: {
    width: '100%',
    height: '76%',
    borderRadius: Radii.lg,
  },
});

