import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { ApartmentListing } from '../types/models';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../theme/tokens';
import { formatInrFromPaise } from '../utils/format';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsSearchUrl,
  buildMultiPinMapHtml,
  estimateTravelTimeLabel,
  formatDistanceKm,
  GeoPoint,
  inferCoordinatesFromAddress,
} from '../utils/location';

const NativeWebView: React.ComponentType<any> | null =
  Platform.OS !== 'web'
    ? (require('react-native-webview').WebView as React.ComponentType<any>)
    : null;

export interface ApartmentWithDistance {
  apartment: ApartmentListing;
  distanceKm?: number;
}

const HUB_SHORTCUTS = ['Bengaluru', 'Mumbai', 'Goa', 'Jaipur', 'Pune'] as const;

type MapTab = 'street_pins' | 'google_street' | 'radar';

export function PropertyMapView({
  items,
  selectedId,
  onSelectApartment,
  onOpenListing,
  referencePoint,
  onSelectReferencePoint,
  onDetectGps,
  detectingGps,
  compact = false,
}: {
  items: ApartmentWithDistance[];
  selectedId?: string | null;
  onSelectApartment: (aptId: string) => void;
  onOpenListing?: (aptId: string) => void;
  referencePoint?: GeoPoint | null;
  onSelectReferencePoint?: (pt: GeoPoint) => void;
  onDetectGps?: () => void;
  detectingGps?: boolean;
  compact?: boolean;
}) {
  const [mapTab, setMapTab] = useState<MapTab>('street_pins');

  const sortedByNearest = useMemo(
    () =>
      [...items].sort(
        (a, b) =>
          (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER)
      ),
    [items]
  );

  const activeItem =
    sortedByNearest.find((i) => i.apartment.id === selectedId) || sortedByNearest[0];
  const activeApt = activeItem?.apartment;

  // Listen for pin selection events posted from the Web iframe srcDoc map
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handler = (event: MessageEvent) => {
      const data = event.data;
      if (data && typeof data === 'object' && data.type === 'BNB_MAP_SELECT' && data.apartmentId) {
        onSelectApartment(String(data.apartmentId));
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onSelectApartment]);

  const multiPinHtml = useMemo(() => {
    if (!activeApt) return '';
    return buildMultiPinMapHtml({
      properties: sortedByNearest.map(({ apartment: apt, distanceKm }) => ({
        id: apt.id,
        title: apt.title,
        city: apt.city,
        address: apt.address,
        priceLabel: formatInrFromPaise(apt.nightlyRatePaise),
        lat: apt.mapCoords.lat,
        lng: apt.mapCoords.lng,
        distanceLabel: typeof distanceKm === 'number' ? formatDistanceKm(distanceKm) : undefined,
        isSelected: apt.id === activeApt.id,
      })),
      userPoint: referencePoint,
      preferLeaflet: true,
    });
  }, [sortedByNearest, activeApt, referencePoint]);

  if (!activeApt) return null;

  const embedUrl = buildGoogleMapsEmbedUrl(activeApt);

  const handleNativeWebMessage = (event: { nativeEvent?: { data?: string } }) => {
    const raw = event?.nativeEvent?.data;
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { type?: string; apartmentId?: string };
      if (parsed.type === 'BNB_MAP_SELECT' && parsed.apartmentId) {
        onSelectApartment(String(parsed.apartmentId));
      }
    } catch {
      // Ignore unrelated WebView messages
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.mapFrameCard}>
        <View style={styles.mapHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.mapTitle}>Map &amp; Nearest Listed Stays</Text>
            <Text style={styles.mapSub} numberOfLines={1}>
              {referencePoint
                ? `Measuring from: ${referencePoint.label}`
                : `Centered on ${activeApt.address || `${activeApt.neighborhood}, ${activeApt.city}`}`}
            </Text>
          </View>
          {onDetectGps ? (
            <TouchableOpacity onPress={onDetectGps} style={styles.gpsBtn} disabled={detectingGps}>
              <Ionicons name="locate" size={14} color={BrandColors.deepNavy} />
              <Text style={styles.gpsBtnText}>
                {detectingGps ? 'Locating...' : 'My GPS'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!compact && onSelectReferencePoint ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hubRow}
          >
            {HUB_SHORTCUTS.map((hub) => {
              const activeHub = referencePoint?.label.toLowerCase().includes(hub.toLowerCase());
              return (
                <TouchableOpacity
                  key={hub}
                  onPress={() => {
                    const pt = inferCoordinatesFromAddress(undefined, undefined, hub);
                    onSelectReferencePoint({ lat: pt.lat, lng: pt.lng, label: pt.label });
                  }}
                  style={[styles.hubChip, activeHub && styles.hubChipActive]}
                >
                  <Ionicons
                    name="pin-outline"
                    size={12}
                    color={activeHub ? BrandColors.white : BrandColors.warmGoldDark}
                  />
                  <Text style={[styles.hubChipText, activeHub && styles.hubChipTextActive]}>
                    Near {hub}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        <View style={styles.modeToggleRow}>
          <TouchableOpacity
            onPress={() => setMapTab('street_pins')}
            style={[styles.modePill, mapTab === 'street_pins' && styles.modePillActive]}
          >
            <Text
              style={[styles.modePillText, mapTab === 'street_pins' && styles.modePillTextActive]}
            >
              Interactive Pins Map ({sortedByNearest.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMapTab('google_street')}
            style={[styles.modePill, mapTab === 'google_street' && styles.modePillActive]}
          >
            <Text
              style={[
                styles.modePillText,
                mapTab === 'google_street' && styles.modePillTextActive,
              ]}
            >
              Google Maps View
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMapTab('radar')}
            style={[styles.modePill, mapTab === 'radar' && styles.modePillActive]}
          >
            <Text style={[styles.modePillText, mapTab === 'radar' && styles.modePillTextActive]}>
              Distance Radar
            </Text>
          </TouchableOpacity>
        </View>

        {mapTab === 'street_pins' ? (
          <View style={styles.iframeWrap}>
            {Platform.OS === 'web' ? (
              React.createElement('iframe', {
                srcDoc: multiPinHtml,
                title: 'Bistro & Bed Interactive Property Map',
                style: {
                  border: 0,
                  width: '100%',
                  height: 270,
                  borderRadius: 12,
                  display: 'block',
                },
              })
            ) : NativeWebView ? (
              <NativeWebView
                source={{ html: multiPinHtml }}
                style={{ width: '100%', height: 270, backgroundColor: '#E8EEF5' }}
                originWhitelist={['*']}
                javaScriptEnabled
                domStorageEnabled
                nestedScrollEnabled
                onMessage={handleNativeWebMessage}
              />
            ) : null}
          </View>
        ) : mapTab === 'google_street' ? (
          <View style={styles.iframeWrap}>
            {Platform.OS === 'web' ? (
              React.createElement('iframe', {
                src: embedUrl,
                title: `${activeApt.title} Google Map`,
                style: {
                  border: 0,
                  width: '100%',
                  height: 270,
                  borderRadius: 12,
                  display: 'block',
                },
                loading: 'lazy',
                referrerPolicy: 'no-referrer-when-downgrade',
              })
            ) : NativeWebView ? (
              <NativeWebView
                source={{ uri: embedUrl }}
                style={{ width: '100%', height: 270, backgroundColor: '#E8EEF5' }}
                originWhitelist={['*']}
                javaScriptEnabled
                domStorageEnabled
                nestedScrollEnabled
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.nativeMapCanvas}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
              <Rect x="0" y="0" width="100" height="100" fill="#E6ECF5" />
              {[20, 40, 60, 80].map((pos) => (
                <React.Fragment key={`grid_${pos}`}>
                  <Line x1={pos} y1={0} x2={pos} y2={100} stroke="#CFD9E8" strokeWidth="0.6" />
                  <Line x1={0} y1={pos} x2={100} y2={pos} stroke="#CFD9E8" strokeWidth="0.6" />
                </React.Fragment>
              ))}
              {referencePoint ? (
                <>
                  <Line
                    x1={48}
                    y1={48}
                    x2={activeApt.mapCoords.xPercent}
                    y2={activeApt.mapCoords.yPercent}
                    stroke={BrandColors.warmGold}
                    strokeWidth="1.4"
                    strokeDasharray="3,2"
                  />
                  <Circle
                    cx={48}
                    cy={48}
                    r="5.5"
                    fill="rgba(29,91,191,0.22)"
                    stroke={SemanticColors.info}
                    strokeWidth="0.8"
                  />
                </>
              ) : null}
            </Svg>
            {referencePoint ? (
              <View style={[styles.userDot, { left: '44%', top: '43%' }]}>
                <Text style={styles.userDotText}>YOU</Text>
              </View>
            ) : null}
            {sortedByNearest.map(({ apartment: apt, distanceKm }) => {
              const isSelected = activeApt.id === apt.id;
              return (
                <TouchableOpacity
                  key={apt.id}
                  onPress={() => onSelectApartment(apt.id)}
                  style={[
                    styles.mapPin,
                    {
                      left: `${Math.min(72, Math.max(4, apt.mapCoords.xPercent))}%`,
                      top: `${Math.min(82, Math.max(8, apt.mapCoords.yPercent))}%`,
                    },
                    isSelected && styles.mapPinActive,
                  ]}
                >
                  <Text style={[styles.mapPinText, isSelected && styles.mapPinTextActive]}>
                    {formatInrFromPaise(apt.nightlyRatePaise)}
                    {typeof distanceKm === 'number' ? ` • ${distanceKm.toFixed(0)}km` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.addressBanner}>
          <Ionicons name="location" size={18} color={BrandColors.warmGold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.addressTitle} numberOfLines={1}>
              {activeApt.title}
            </Text>
            <Text style={styles.addressMeta} numberOfLines={2}>
              {activeApt.address}
              {typeof activeItem?.distanceKm === 'number'
                ? ` • ${formatDistanceKm(activeItem.distanceKm)} (${estimateTravelTimeLabel(
                    activeItem.distanceKm
                  )})`
                : ''}
            </Text>
          </View>
        </View>

        <View style={styles.mapActions}>
          <TouchableOpacity
            onPress={() => Linking.openURL(buildGoogleMapsSearchUrl(activeApt))}
            style={styles.mapActionBtn}
          >
            <Ionicons name="map-outline" size={14} color={BrandColors.deepNavy} />
            <Text style={styles.mapActionText}>Open in Google Maps</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Linking.openURL(buildGoogleMapsDirectionsUrl(activeApt, referencePoint))}
            style={[styles.mapActionBtn, styles.mapActionBtnGold]}
          >
            <Ionicons name="navigate-outline" size={14} color={BrandColors.white} />
            <Text style={[styles.mapActionText, { color: BrandColors.white }]}>
              Google Directions
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {!compact ? (
        <View style={styles.nearestListCard}>
          <Text style={styles.nearestHeading}>
            Nearest Listed Properties ({sortedByNearest.length})
          </Text>
          {sortedByNearest.map(({ apartment: apt, distanceKm }, idx) => {
            const isSelected = activeApt.id === apt.id;
            return (
              <TouchableOpacity
                key={`nearest_${apt.id}`}
                onPress={() => onSelectApartment(apt.id)}
                style={[styles.nearestRow, isSelected && styles.nearestRowActive]}
              >
                <View style={[styles.rankBadge, isSelected && styles.rankBadgeActive]}>
                  <Text style={[styles.rankText, isSelected && { color: BrandColors.white }]}>
                    #{idx + 1}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nearestTitle} numberOfLines={1}>
                    {apt.title}
                  </Text>
                  <Text style={styles.nearestAddr} numberOfLines={1}>
                    {apt.neighborhood}, {apt.city} • {formatInrFromPaise(apt.nightlyRatePaise)}/nt
                  </Text>
                  {typeof distanceKm === 'number' ? (
                    <Text style={styles.nearestDist}>
                      {formatDistanceKm(distanceKm)} • {estimateTravelTimeLabel(distanceKm)}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.nearestActions}>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(buildGoogleMapsDirectionsUrl(apt, referencePoint))}
                    style={styles.dirMiniBtn}
                  >
                    <Ionicons name="navigate" size={14} color={BrandColors.warmGoldDark} />
                  </TouchableOpacity>
                  {onOpenListing ? (
                    <TouchableOpacity
                      onPress={() => onOpenListing(apt.id)}
                      style={styles.openMiniBtn}
                    >
                      <Text style={styles.openMiniText}>View</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md, marginBottom: Spacing.md },
  mapFrameCard: {
    backgroundColor: BrandColors.white,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  mapHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mapTitle: { ...Typography.h3, color: BrandColors.deepNavy },
  mapSub: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 2 },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  gpsBtnText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  hubRow: { gap: 6, paddingVertical: 2 },
  hubChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.ivory,
  },
  hubChipActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
  },
  hubChipText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  hubChipTextActive: { color: BrandColors.white },
  modeToggleRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: SemanticColors.surfaceMuted,
  },
  modePillActive: {
    backgroundColor: BrandColors.deepNavy,
  },
  modePillText: { fontSize: 11, fontWeight: '700', color: SemanticColors.textSecondary },
  modePillTextActive: { color: BrandColors.white },
  iframeWrap: {
    height: 270,
    width: '100%',
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: '#E8EEF5',
    borderWidth: 1,
    borderColor: SemanticColors.border,
  },
  nativeMapCanvas: {
    height: 250,
    width: '100%',
    borderRadius: Radii.md,
    backgroundColor: '#E6ECF5',
    borderWidth: 1,
    borderColor: SemanticColors.border,
    position: 'relative',
    overflow: 'hidden',
  },
  userDot: {
    position: 'absolute',
    backgroundColor: SemanticColors.info,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    borderWidth: 2,
    borderColor: BrandColors.white,
    zIndex: 10,
  },
  userDotText: { fontSize: 9, fontWeight: '900', color: BrandColors.white },
  mapPin: {
    position: 'absolute',
    backgroundColor: BrandColors.white,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: BrandColors.deepNavy,
  },
  mapPinActive: {
    backgroundColor: BrandColors.warmGold,
    borderColor: BrandColors.white,
  },
  mapPinText: { fontSize: 11, fontWeight: '800', color: BrandColors.deepNavy },
  mapPinTextActive: { color: BrandColors.white },
  addressBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BrandColors.ivory,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: BrandColors.warmGoldSoft,
  },
  addressTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  addressMeta: { ...Typography.caption, color: SemanticColors.textSecondary, marginTop: 1 },
  mapActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  mapActionBtn: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.surfaceMuted,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
  },
  mapActionBtnGold: {
    backgroundColor: BrandColors.warmGold,
    borderColor: BrandColors.warmGold,
  },
  mapActionText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  nearestListCard: {
    backgroundColor: BrandColors.white,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    padding: Spacing.md,
    gap: 8,
  },
  nearestHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 2 },
  nearestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.border,
    backgroundColor: SemanticColors.background,
  },
  nearestRowActive: {
    borderColor: BrandColors.warmGold,
    backgroundColor: BrandColors.ivory,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: SemanticColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeActive: {
    backgroundColor: BrandColors.warmGold,
  },
  rankText: { fontSize: 11, fontWeight: '800', color: BrandColors.deepNavy },
  nearestTitle: { ...Typography.bodySemi, color: BrandColors.deepNavy },
  nearestAddr: { ...Typography.caption, color: SemanticColors.textSecondary },
  nearestDist: { fontSize: 11, fontWeight: '800', color: BrandColors.warmGoldDark, marginTop: 1 },
  nearestActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dirMiniBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BrandColors.warmGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openMiniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    backgroundColor: BrandColors.deepNavy,
  },
  openMiniText: { fontSize: 11, fontWeight: '700', color: BrandColors.white },
});
