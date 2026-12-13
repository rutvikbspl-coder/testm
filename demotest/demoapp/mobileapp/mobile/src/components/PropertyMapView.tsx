import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
  buildGoogleMapsSearchUrl,
  buildMultiPinMapHtml,
  estimateTravelTimeLabel,
  formatDistanceKm,
  FreeMapTheme,
  GeoPoint,
  inferCoordinatesFromAddress,
  searchLiveLocationSuggestions,
  searchLocationSuggestions,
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

type MapTab = 'street_vector' | 'street_light' | 'radar';

export function PropertyMapView({
  items,
  selectedId,
  onSelectApartment,
  onOpenListing,
  referencePoint,
  onSelectReferencePoint,
  onDetectGps,
  detectingGps,
  liveTracking = false,
  onToggleLiveTracking,
  locationDenied = false,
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
  liveTracking?: boolean;
  onToggleLiveTracking?: () => void;
  locationDenied?: boolean;
  compact?: boolean;
}) {
  const [mapTab, setMapTab] = useState<MapTab>('street_vector');
  const [mapQuery, setMapQuery] = useState('');
  const [liveGeoSuggestions, setLiveGeoSuggestions] = useState<GeoPoint[]>([]);
  const iframeRef = useRef<any>(null);
  const webViewRef = useRef<any>(null);
  const initialUserPointRef = useRef<GeoPoint | null | undefined>(referencePoint);

  useEffect(() => {
    const clean = mapQuery.trim();
    if (clean.length < 2 || !onSelectReferencePoint) {
      setLiveGeoSuggestions([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      void searchLiveLocationSuggestions(clean, referencePoint, 5).then((pts) => {
        if (active) setLiveGeoSuggestions(pts);
      });
    }, 260);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [mapQuery, referencePoint?.lat, referencePoint?.lng]);

  const locationMatches = useMemo(() => {
    const base = searchLocationSuggestions(mapQuery, 4);
    const merged = [...base];
    for (const pt of liveGeoSuggestions) {
      if (!merged.some((m) => m.label.toLowerCase() === pt.label.toLowerCase())) {
        merged.push(pt);
      }
    }
    return merged.slice(0, 5);
  }, [mapQuery, liveGeoSuggestions]);

  const propertyMatches = useMemo(() => {
    const clean = mapQuery.trim().toLowerCase();
    if (!clean) return [];
    return items
      .filter(
        ({ apartment: a }) =>
          a.title.toLowerCase().includes(clean) ||
          a.city.toLowerCase().includes(clean) ||
          a.neighborhood.toLowerCase().includes(clean) ||
          a.address.toLowerCase().includes(clean)
      )
      .slice(0, 4);
  }, [items, mapQuery]);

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

  const mapStyleTheme: FreeMapTheme = mapTab === 'street_light' ? 'positron' : 'liberty';

  const stableMapProps = useMemo(
    () =>
      items.map(({ apartment: apt, distanceKm }) => ({
        id: apt.id,
        title: apt.title,
        city: apt.city,
        address: apt.address,
        priceLabel: formatInrFromPaise(apt.nightlyRatePaise),
        lat: apt.mapCoords.lat,
        lng: apt.mapCoords.lng,
        distanceLabel: typeof distanceKm === 'number' ? formatDistanceKm(distanceKm) : undefined,
        isSelected: apt.id === activeApt?.id,
      })),
    [items.map((i) => i.apartment.id).join(','), activeApt?.id]
  );

  const pushLiveLocationToMap = (pt: GeoPoint | null | undefined, follow: boolean) => {
    if (!pt) return;
    const msg = {
      type: 'BNB_UPDATE_USER_LOC',
      lat: pt.lat,
      lng: pt.lng,
      label: pt.label,
      follow,
    };
    if (Platform.OS === 'web') {
      try {
        iframeRef.current?.contentWindow?.postMessage(msg, '*');
      } catch {
        // Ignore until iframe loads
      }
    } else if (webViewRef.current?.postMessage) {
      try {
        webViewRef.current.postMessage(JSON.stringify(msg));
      } catch {
        // Ignore until WebView loads
      }
    }
  };

  useEffect(() => {
    if (mapTab === 'radar') return;
    pushLiveLocationToMap(referencePoint, Boolean(liveTracking || referencePoint));
  }, [referencePoint?.lat, referencePoint?.lng, referencePoint?.label, liveTracking, mapTab]);

  const multiPinHtml = useMemo(() => {
    if (!activeApt) return '';
    return buildMultiPinMapHtml({
      properties: stableMapProps,
      userPoint: initialUserPointRef.current ?? referencePoint,
      mapStyle: mapStyleTheme,
    });
  }, [stableMapProps, activeApt?.id, mapStyleTheme]);

  if (!activeApt) return null;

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
              {liveTracking
                ? `Live Tracking ON • ${referencePoint?.label || 'Updating GPS...'}`
                : referencePoint
                ? `Measuring from: ${referencePoint.label}`
                : `Centered on ${activeApt.address || `${activeApt.neighborhood}, ${activeApt.city}`}`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {onToggleLiveTracking ? (
              <TouchableOpacity
                onPress={onToggleLiveTracking}
                style={[
                  styles.gpsBtn,
                  liveTracking && {
                    backgroundColor: SemanticColors.successSoft,
                    borderColor: SemanticColors.success,
                  },
                ]}
              >
                <Ionicons
                  name={liveTracking ? 'radio' : 'navigate-circle-outline'}
                  size={14}
                  color={liveTracking ? SemanticColors.success : BrandColors.deepNavy}
                />
                <Text
                  style={[
                    styles.gpsBtnText,
                    liveTracking && { color: SemanticColors.success },
                  ]}
                >
                  {liveTracking ? 'Live ON' : 'Track Me'}
                </Text>
              </TouchableOpacity>
            ) : null}
            {onDetectGps ? (
              <TouchableOpacity onPress={onDetectGps} style={styles.gpsBtn} disabled={detectingGps}>
                <Ionicons name="locate" size={14} color={BrandColors.deepNavy} />
                <Text style={styles.gpsBtnText}>
                  {detectingGps ? 'Locating...' : 'My GPS'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {locationDenied ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              backgroundColor: SemanticColors.warningSoft,
              borderRadius: Radii.md,
              paddingHorizontal: 10,
              paddingVertical: 8,
            }}
          >
            <Text style={{ flex: 1, fontSize: 11, color: BrandColors.deepNavy, fontWeight: '600' }}>
              Location permission is disabled. Enable GPS in Settings to track live distance.
            </Text>
            <TouchableOpacity onPress={() => Linking.openSettings?.()}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: BrandColors.warmGoldDark }}>
                Settings
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {!compact && onSelectReferencePoint ? (
          <View style={styles.mapSearchBox}>
            <View style={styles.mapSearchInputRow}>
              <Ionicons name="search" size={16} color={BrandColors.deepNavy} />
              <TextInput
                value={mapQuery}
                onChangeText={setMapQuery}
                placeholder="Search location, area or stay name..."
                placeholderTextColor={SemanticColors.textMuted}
                style={styles.mapSearchInput}
              />
              {mapQuery ? (
                <TouchableOpacity onPress={() => setMapQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color={SemanticColors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
            {(locationMatches.length > 0 || propertyMatches.length > 0) && mapQuery.trim() ? (
              <View style={styles.mapSuggestBox}>
                {locationMatches.map((loc) => (
                  <TouchableOpacity
                    key={`loc_${loc.label}`}
                    onPress={() => {
                      onSelectReferencePoint(loc);
                      setMapQuery('');
                    }}
                    style={styles.mapSuggestRow}
                  >
                    <Ionicons name="location-outline" size={15} color={SemanticColors.info} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.mapSuggestTitle} numberOfLines={1}>
                        {loc.label}
                      </Text>
                      <Text style={styles.mapSuggestSub}>Location • Measure distance from here</Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {propertyMatches.map(({ apartment: p, distanceKm }) => (
                  <TouchableOpacity
                    key={`prop_${p.id}`}
                    onPress={() => {
                      onSelectApartment(p.id);
                      setMapQuery('');
                    }}
                    style={styles.mapSuggestRow}
                  >
                    <Ionicons name="home-outline" size={15} color={BrandColors.warmGold} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.mapSuggestTitle} numberOfLines={1}>
                        {p.title}
                      </Text>
                      <Text style={styles.mapSuggestSub} numberOfLines={1}>
                        {p.neighborhood}, {p.city} • {formatInrFromPaise(p.nightlyRatePaise)}/nt
                        {typeof distanceKm === 'number' ? ` • ${formatDistanceKm(distanceKm)}` : ''}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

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
                    color={activeHub ? BrandColors.white : BrandColors.deepNavy}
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
            onPress={() => setMapTab('street_vector')}
            style={[styles.modePill, mapTab === 'street_vector' && styles.modePillActive]}
          >
            <Text
              style={[styles.modePillText, mapTab === 'street_vector' && styles.modePillTextActive]}
            >
              Street Map ({sortedByNearest.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMapTab('street_light')}
            style={[styles.modePill, mapTab === 'street_light' && styles.modePillActive]}
          >
            <Text
              style={[styles.modePillText, mapTab === 'street_light' && styles.modePillTextActive]}
            >
              Light View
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

        {mapTab !== 'radar' ? (
          <View style={styles.iframeWrap}>
            {Platform.OS === 'web' ? (
              React.createElement('iframe', {
                ref: iframeRef,
                srcDoc: multiPinHtml,
                title: 'Bistro & Bed Interactive Property Map',
                onLoad: () =>
                  setTimeout(() => pushLiveLocationToMap(referencePoint, Boolean(liveTracking)), 450),
                style: {
                  border: 0,
                  width: '100%',
                  height: 275,
                  borderRadius: 12,
                  display: 'block',
                },
              })
            ) : NativeWebView ? (
              <NativeWebView
                ref={webViewRef}
                source={{ html: multiPinHtml, baseUrl: 'https://roamverly.app' }}
                style={{ width: '100%', height: 275, backgroundColor: '#E8EEF5' }}
                originWhitelist={['*']}
                javaScriptEnabled
                domStorageEnabled
                mixedContentMode="always"
                nestedScrollEnabled
                onLoadEnd={() =>
                  setTimeout(() => pushLiveLocationToMap(referencePoint, Boolean(liveTracking)), 450)
                }
                onMessage={handleNativeWebMessage}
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
            <Text style={styles.mapActionText}>Open Maps</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Linking.openURL(buildGoogleMapsDirectionsUrl(activeApt, referencePoint))}
            style={[styles.mapActionBtn, styles.mapActionBtnGold]}
          >
            <Ionicons name="navigate-outline" size={14} color={BrandColors.white} />
            <Text style={[styles.mapActionText, { color: BrandColors.white }]}>
              Directions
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
    backgroundColor: SemanticColors.surfaceMuted,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  mapSearchBox: { gap: 4 },
  mapSearchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SemanticColors.surfaceMuted,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mapSearchInput: {
    flex: 1,
    fontSize: 13,
    color: BrandColors.deepNavy,
    paddingVertical: 0,
  },
  mapSuggestBox: {
    backgroundColor: BrandColors.white,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    overflow: 'hidden',
  },
  mapSuggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: SemanticColors.border,
  },
  mapSuggestTitle: { ...Typography.bodySemi, fontSize: 13, color: BrandColors.deepNavy },
  mapSuggestSub: { ...Typography.caption, fontSize: 11, color: SemanticColors.textSecondary },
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
