import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Image, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppState } from '../store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';
import { ReviewCategoryRatings, ReviewItem } from '../types/models';
import { pickAndUploadImage } from '../utils/cloudinary';
import { Button, Card, InputField } from './UI';

const CATEGORY_DEFS: { key: keyof ReviewCategoryRatings; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'cleanliness', label: 'Cleanliness', icon: 'sparkles-outline' },
  { key: 'checkIn', label: 'Check-in & Key', icon: 'key-outline' },
  { key: 'communication', label: 'Communication', icon: 'chatbubble-outline' },
  { key: 'wifiAndAccuracy', label: 'Wi-Fi & Accuracy', icon: 'wifi-outline' },
];

export const DEFAULT_CATEGORY_RATINGS: ReviewCategoryRatings = {
  cleanliness: 5,
  checkIn: 5,
  communication: 5,
  wifiAndAccuracy: 5,
};

export function ReviewCategorySummary({
  reviews,
  title = 'Airbnb-Style Stay Ratings',
}: {
  reviews: ReviewItem[];
  title?: string;
}) {
  const stats = useMemo(() => {
    if (reviews.length === 0) return null;
    const avg = (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(2);
    const catAvgs = CATEGORY_DEFS.map((c) => {
      const total = reviews.reduce((s, r) => s + (r.categories?.[c.key] ?? r.rating), 0);
      return {
        ...c,
        value: (total / reviews.length).toFixed(1),
      };
    });
    return { avg, catAvgs };
  }, [reviews]);

  if (!stats) return null;

  return (
    <Card style={styles.summaryCard}>
      <View style={styles.summaryTop}>
        <View style={styles.summaryStarBadge}>
          <Ionicons name="star" size={16} color={BrandColors.warmGold} />
          <Text style={styles.summaryScore}>{stats.avg}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryTitle}>{title}</Text>
          <Text style={styles.summarySub}>
            Based on {reviews.length} verified guest {reviews.length === 1 ? 'review' : 'reviews'}
          </Text>
        </View>
      </View>
      <View style={styles.catGrid}>
        {stats.catAvgs.map((c) => (
          <View key={c.key} style={styles.catChip}>
            <Ionicons name={c.icon} size={13} color={BrandColors.deepNavy} />
            <Text style={styles.catLabel}>{c.label}</Text>
            <Text style={styles.catScore}>{c.value}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function ReviewPhotosStrip({ photos }: { photos?: string[] }) {
  if (!photos || photos.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.revPhotosStrip}
    >
      {photos.map((uri, idx) => (
        <Image key={`${uri}_${idx}`} source={{ uri }} style={styles.revPhotoThumb} />
      ))}
    </ScrollView>
  );
}

export function ReviewFormCard({
  heading,
  initialRating = 5,
  initialCategories,
  initialComment = '',
  initialPhotos = [],
  submitLabel = 'Publish Review',
  onSubmit,
  onCancel,
  extraFooter,
}: {
  heading: string;
  initialRating?: number;
  initialCategories?: ReviewCategoryRatings;
  initialComment?: string;
  initialPhotos?: string[];
  submitLabel?: string;
  onSubmit: (
    rating: number,
    comment: string,
    categories: ReviewCategoryRatings,
    photos?: string[]
  ) => void;
  onCancel?: () => void;
  extraFooter?: React.ReactNode;
}) {
  const { appMode, showToast } = useAppState();
  const [rating, setRating] = useState(initialRating);
  const [categories, setCategories] = useState<ReviewCategoryRatings>(
    initialCategories || {
      cleanliness: initialRating,
      checkIn: initialRating,
      communication: initialRating,
      wifiAndAccuracy: initialRating,
    }
  );
  const [comment, setComment] = useState(initialComment);
  const [photos, setPhotos] = useState<string[]>(initialPhotos);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    setRating(initialRating);
    setCategories(
      initialCategories || {
        cleanliness: initialRating,
        checkIn: initialRating,
        communication: initialRating,
        wifiAndAccuracy: initialRating,
      }
    );
    setComment(initialComment);
    setPhotos(initialPhotos);
    setError(undefined);
  }, [initialRating, initialComment]);

  const handleSave = () => {
    if (!comment.trim()) {
      setError('Please write a short review comment before saving.');
      return;
    }
    setError(undefined);
    onSubmit(rating, comment.trim(), categories, photos);
  };

  const handleAddPhoto = async () => {
    setUploadingPhoto(true);
    try {
      const res = await pickAndUploadImage({
        folder: 'roamverly/reviews',
        aspect: [16, 10],
        appMode,
      });
      if (res && !photos.includes(res.url)) {
        setPhotos((prev) => [...prev, res.url]);
        showToast('Stay Photo Added', res.fileName, 'success');
      }
    } catch (err) {
      showToast('Upload Failed', err instanceof Error ? err.message : 'Unable to upload photo.', 'danger');
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <Card style={styles.formCard}>
      <Text style={styles.formHeading}>{heading}</Text>
      <Text style={styles.fieldLabel}>Overall Rating ({rating}★)</Text>
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity key={n} onPress={() => setRating(n)} style={styles.starBtn}>
            <Ionicons
              name={n <= rating ? 'star' : 'star-outline'}
              size={28}
              color={BrandColors.warmGold}
            />
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.fieldLabel}>Airbnb Category Ratings</Text>
      <View style={styles.catEditorList}>
        {CATEGORY_DEFS.map((cat) => {
          const val = categories[cat.key];
          return (
            <View key={cat.key} style={styles.catEditorRow}>
              <Text style={styles.catEditorLabel}>{cat.label}</Text>
              <View style={styles.miniStarRow}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <TouchableOpacity
                    key={n}
                    onPress={() => setCategories((prev) => ({ ...prev, [cat.key]: n }))}
                  >
                    <Ionicons
                      name={n <= val ? 'star' : 'star-outline'}
                      size={17}
                      color={BrandColors.warmGold}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          );
        })}
      </View>

      <InputField
        label="Your Public Review"
        placeholder="How was the room cleanliness, check-in key code, and Wi-Fi speed?"
        value={comment}
        onChangeText={(txt) => {
          setComment(txt);
          setError(undefined);
        }}
        error={error}
        multiline
      />

      <View style={styles.photoUploadSection}>
        <View style={styles.photoHeaderRow}>
          <Text style={styles.photoFieldLabel}>Stay Photos (Optional • Cloudinary)</Text>
          <TouchableOpacity
            disabled={uploadingPhoto}
            onPress={handleAddPhoto}
            style={styles.addPhotoPill}
          >
            <Ionicons name="cloud-upload-outline" size={14} color={BrandColors.deepNavy} />
            <Text style={styles.addPhotoText}>
              {uploadingPhoto ? 'Uploading...' : '+ Add Stay Photo'}
            </Text>
          </TouchableOpacity>
        </View>
        {photos.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.revPhotosStrip}
          >
            {photos.map((uri, idx) => (
              <View key={`${uri}_${idx}`} style={styles.editPhotoWrap}>
                <Image source={{ uri }} style={styles.revPhotoThumb} />
                <TouchableOpacity
                  onPress={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  style={styles.removePhotoBtn}
                >
                  <Ionicons name="close" size={12} color={BrandColors.white} />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View style={styles.btnRow}>
        {onCancel ? (
          <Button
            title="Cancel"
            variant="outline"
            size="sm"
            onPress={onCancel}
            style={{ flex: 1 }}
          />
        ) : null}
        <Button title={submitLabel} variant="gold" size="sm" onPress={handleSave} style={{ flex: 2 }} />
      </View>
      {extraFooter}
    </Card>
  );
}

const styles = StyleSheet.create({
  summaryCard: { gap: 10, backgroundColor: BrandColors.ivory, borderColor: BrandColors.warmGold },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryStarBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.deepNavy,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.md,
  },
  summaryScore: { color: BrandColors.white, fontSize: 16, fontWeight: '800' },
  summaryTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  summarySub: { ...Typography.caption, color: SemanticColors.textSecondary },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: SemanticColors.border,
  },
  catLabel: { fontSize: 11, color: BrandColors.charcoal, fontWeight: '600' },
  catScore: { fontSize: 11, color: BrandColors.deepNavy, fontWeight: '800' },
  formCard: { gap: 8, borderColor: BrandColors.warmGold },
  formHeading: { ...Typography.h3, color: BrandColors.deepNavy },
  fieldLabel: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '700', marginTop: 4 },
  starRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  starBtn: { paddingVertical: 2 },
  catEditorList: {
    gap: 6,
    padding: 10,
    borderRadius: Radii.sm,
    backgroundColor: BrandColors.ivory,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    marginBottom: 4,
  },
  catEditorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  catEditorLabel: { ...Typography.caption, color: BrandColors.charcoal, fontWeight: '600' },
  miniStarRow: { flexDirection: 'row', gap: 5 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  photoUploadSection: { gap: 8, marginBottom: 4 },
  photoHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    rowGap: 6,
    columnGap: 8,
  },
  photoFieldLabel: {
    ...Typography.caption,
    color: BrandColors.deepNavy,
    fontWeight: '700',
    flexShrink: 1,
  },
  addPhotoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 0,
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  addPhotoText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  revPhotosStrip: { gap: 8, paddingVertical: 4 },
  revPhotoThumb: { width: 84, height: 64, borderRadius: Radii.sm },
  editPhotoWrap: { position: 'relative' },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(20,33,61,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

