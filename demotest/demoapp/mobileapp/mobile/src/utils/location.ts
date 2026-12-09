import { Platform } from 'react-native';
import { ApartmentListing } from '../types/models';

export const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '';

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
}

export const KNOWN_INDIA_HUBS: Record<string, GeoPoint> = {
  indiranagar: { lat: 12.9718, lng: 77.6412, label: 'Indiranagar, Bengaluru' },
  koramangala: { lat: 12.9352, lng: 77.6245, label: 'Koramangala, Bengaluru' },
  whitefield: { lat: 12.9698, lng: 77.7499, label: 'Whitefield, Bengaluru' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka' },
  bangalore: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka' },
  bandra: { lat: 19.0607, lng: 72.8295, label: 'Bandra West, Mumbai' },
  colaba: { lat: 18.9067, lng: 72.8147, label: 'Colaba, Mumbai' },
  juhu: { lat: 19.1075, lng: 72.8263, label: 'Juhu, Mumbai' },
  mumbai: { lat: 19.076, lng: 72.8777, label: 'Mumbai, Maharashtra' },
  assagao: { lat: 15.5961, lng: 73.7795, label: 'Assagao, North Goa' },
  anjuna: { lat: 15.5736, lng: 73.7407, label: 'Anjuna, Goa' },
  goa: { lat: 15.5527, lng: 73.7517, label: 'North Goa, Goa' },
  jaipur: { lat: 26.9062, lng: 75.7995, label: 'C-Scheme, Jaipur' },
  'c-scheme': { lat: 26.9062, lng: 75.7995, label: 'C-Scheme, Jaipur' },
  koregaon: { lat: 18.5362, lng: 73.894, label: 'Koregaon Park, Pune' },
  pune: { lat: 18.5204, lng: 73.8567, label: 'Pune, Maharashtra' },
  kochi: { lat: 9.9658, lng: 76.2421, label: 'Fort Kochi, Kerala' },
  'fort kochi': { lat: 9.9658, lng: 76.2421, label: 'Fort Kochi, Kerala' },
  delhi: { lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad, Telangana' },
  chennai: { lat: 13.0827, lng: 80.2707, label: 'Chennai, Tamil Nadu' },
};

/**
 * Haversine distance in kilometers between two lat/lng points.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.max(100, Math.round(km * 1000))} m away`;
  }
  if (km < 10) {
    return `${km.toFixed(1)} km away`;
  }
  return `${Math.round(km)} km away`;
}

export function estimateTravelTimeLabel(km: number): string {
  if (km <= 1.2) {
    return `~${Math.max(3, Math.round(km * 12))} min walk`;
  }
  if (km <= 35) {
    return `~${Math.max(5, Math.round(km * 2.8))} min drive`;
  }
  if (km <= 300) {
    return `~${(km / 55).toFixed(1)} hr drive`;
  }
  return `~${Math.max(1, Math.round(km / 650))} hr flight`;
}

export function buildMultiPinMapHtml(params: {
  properties: Array<{
    id: string;
    title: string;
    city: string;
    address: string;
    priceLabel: string;
    lat: number;
    lng: number;
    distanceLabel?: string;
    isSelected: boolean;
  }>;
  userPoint?: GeoPoint | null;
  preferLeaflet?: boolean;
}): string {
  const payload = JSON.stringify({
    properties: params.properties,
    userPoint: params.userPoint || null,
  });
  const apiKey = params.preferLeaflet ? '' : GOOGLE_MAPS_API_KEY.trim();

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #eef2f6; overflow: hidden; }
  .bnb-marker-wrap {
    width: 0 !important;
    height: 0 !important;
    overflow: visible !important;
    background: transparent !important;
    border: none !important;
  }
  .bnb-pin {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: #ffffff;
    color: #0B0D11;
    border: 2px solid #0B0D11;
    border-radius: 999px;
    padding: 4px 10px;
    font-size: 11px;
    line-height: 14px;
    font-weight: 800;
    white-space: nowrap;
    box-shadow: 0 3px 10px rgba(0,0,0,0.25);
    transform: translate(-50%, calc(-100% - 7px));
    cursor: pointer;
  }
  .bnb-pin::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -6px;
    transform: translateX(-50%);
    width: 0;
    height: 0;
    border-left: 5px solid transparent;
    border-right: 5px solid transparent;
    border-top: 6px solid #0B0D11;
  }
  .bnb-pin.selected {
    background: #E91E5A;
    color: #ffffff;
    border-color: #ffffff;
    z-index: 999 !important;
  }
  .bnb-pin.selected::after {
    border-top-color: #E91E5A;
  }
  .user-pin-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 3px 8px;
    border-radius: 999px;
    background: #1D5BBF;
    color: #ffffff;
    font-size: 10px;
    font-weight: 900;
    letter-spacing: 0.4px;
    border: 2px solid #ffffff;
    box-shadow: 0 0 0 5px rgba(29,91,191,0.28);
    transform: translate(-50%, -50%);
    white-space: nowrap;
  }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const DATA = ${payload};
  const GOOGLE_KEY = ${JSON.stringify(apiKey)};
  let fallbackStarted = false;

  function renderLeafletFallback() {
    if (fallbackStarted || typeof L === 'undefined') return;
    fallbackStarted = true;
    const container = document.getElementById('map');
    container.innerHTML = '';
    const center = DATA.userPoint
      ? [DATA.userPoint.lat, DATA.userPoint.lng]
      : (DATA.properties[0] ? [DATA.properties[0].lat, DATA.properties[0].lng] : [12.9716, 77.5946]);

    const map = L.map('map', { zoomControl: false, attributionControl: false }).setView(center, 11);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18
    }).addTo(map);

    const bounds = [];
    if (DATA.userPoint) {
      bounds.push([DATA.userPoint.lat, DATA.userPoint.lng]);
      const userIcon = L.divIcon({
        className: 'bnb-marker-wrap',
        html: '<div class="user-pin-badge">YOU</div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      L.marker([DATA.userPoint.lat, DATA.userPoint.lng], { icon: userIcon, zIndexOffset: 500 })
        .addTo(map)
        .bindPopup('<b>Your Location</b><br/>' + (DATA.userPoint.label || 'Current Point'));
    }

    let selectedProp = DATA.properties.find(p => p.isSelected) || DATA.properties[0];
    DATA.properties.forEach(p => {
      bounds.push([p.lat, p.lng]);
      const label = p.priceLabel + (p.distanceLabel ? ' • ' + p.distanceLabel.replace(' away', '') : '');
      const icon = L.divIcon({
        className: 'bnb-marker-wrap',
        html: '<div class="bnb-pin ' + (p.isSelected ? 'selected' : '') + '">' + label + '</div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      const m = L.marker([p.lat, p.lng], { icon, zIndexOffset: p.isSelected ? 1000 : 10 }).addTo(map);
      m.bindPopup(
        '<b>' + p.title + '</b><br/>' + p.address +
        (p.distanceLabel ? '<br/><span style="color:#B81345;font-weight:700">' + p.distanceLabel + '</span>' : '')
      );
      m.on('click', () => {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'BNB_MAP_SELECT', apartmentId: p.id }));
          }
        } catch (err) {}
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'BNB_MAP_SELECT', apartmentId: p.id }, '*');
          }
        } catch (err) {}
      });
      if (p.isSelected) selectedProp = p;
    });

    if (DATA.userPoint && selectedProp) {
      L.polyline(
        [[DATA.userPoint.lat, DATA.userPoint.lng], [selectedProp.lat, selectedProp.lng]],
        { color: '#E91E5A', weight: 3, dashArray: '6, 8', opacity: 0.9 }
      ).addTo(map);
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [46, 38], maxZoom: 13 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    }
  }

  window.gm_authFailure = function () {
    renderLeafletFallback();
  };

  window.initBnbGoogleMap = function () {
    try {
      if (!window.google || !window.google.maps) {
        renderLeafletFallback();
        return;
      }
      const center = DATA.userPoint
        ? { lat: DATA.userPoint.lat, lng: DATA.userPoint.lng }
        : (DATA.properties[0] ? { lat: DATA.properties[0].lat, lng: DATA.properties[0].lng } : { lat: 12.9716, lng: 77.5946 });

      const map = new google.maps.Map(document.getElementById('map'), {
        center,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });

      const bounds = new google.maps.LatLngBounds();
      const info = new google.maps.InfoWindow();

      if (DATA.userPoint) {
        const userPos = { lat: DATA.userPoint.lat, lng: DATA.userPoint.lng };
        bounds.extend(userPos);
        new google.maps.Marker({
          position: userPos,
          map,
          title: 'Your Location: ' + (DATA.userPoint.label || 'Current Point'),
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: '#1D5BBF',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 3,
          },
        });
      }

      let selectedProp = DATA.properties.find(p => p.isSelected) || DATA.properties[0];

      DATA.properties.forEach(p => {
        const pos = { lat: p.lat, lng: p.lng };
        bounds.extend(pos);
        const pinLabel = p.priceLabel + (p.distanceLabel ? ' • ' + p.distanceLabel.replace(' away', '') : '');
        const marker = new google.maps.Marker({
          position: pos,
          map,
          title: p.title,
          label: {
            text: pinLabel,
            color: '#FFFFFF',
            fontSize: '11px',
            fontWeight: '700',
          },
          icon: {
            path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
            scale: p.isSelected ? 7 : 5.5,
            fillColor: p.isSelected ? '#E91E5A' : '#0B0D11',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2,
            labelOrigin: new google.maps.Point(0, -3.5),
          },
          zIndex: p.isSelected ? 999 : 10,
        });

        marker.addListener('click', () => {
          info.setContent(
            '<div style="font-family:sans-serif;max-width:220px;">' +
            '<b>' + p.title + '</b><br/>' +
            '<span style="font-size:12px;color:#52525b">' + p.address + '</span>' +
            (p.distanceLabel ? '<div style="margin-top:4px;color:#B81345;font-weight:700">' + p.distanceLabel + '</div>' : '') +
            '</div>'
          );
          info.open(map, marker);
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'BNB_MAP_SELECT', apartmentId: p.id }));
            }
          } catch (err) {}
          try {
            if (window.parent && window.parent !== window) {
              window.parent.postMessage({ type: 'BNB_MAP_SELECT', apartmentId: p.id }, '*');
            }
          } catch (err) {}
        });

        if (p.isSelected) selectedProp = p;
      });

      if (DATA.userPoint && selectedProp) {
        new google.maps.Polyline({
          path: [
            { lat: DATA.userPoint.lat, lng: DATA.userPoint.lng },
            { lat: selectedProp.lat, lng: selectedProp.lng },
          ],
          geodesic: true,
          strokeOpacity: 0,
          icons: [{
            icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3, strokeColor: '#E91E5A' },
            offset: '0',
            repeat: '12px',
          }],
          map,
        });
      }

      if (DATA.properties.length > 0) {
        map.fitBounds(bounds, 40);
      }
    } catch (e) {
      renderLeafletFallback();
    }
  };

  if (GOOGLE_KEY) {
    const s = document.createElement('script');
    s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(GOOGLE_KEY) + '&callback=initBnbGoogleMap';
    s.async = true;
    s.defer = true;
    s.onerror = renderLeafletFallback;
    document.head.appendChild(s);
    setTimeout(() => {
      if (!window.google || !window.google.maps) renderLeafletFallback();
    }, 3500);
  } else {
    renderLeafletFallback();
  }
</script>
</body>
</html>`;
}

/**
 * Matches an address, neighborhood, or city query against known hubs to resolve coordinates.
 */
export function inferCoordinatesFromAddress(
  address?: string,
  neighborhood?: string,
  city?: string
): { lat: number; lng: number; xPercent: number; yPercent: number; label: string } {
  const combined = `${address || ''} ${neighborhood || ''} ${city || ''}`.toLowerCase();
  for (const [key, pt] of Object.entries(KNOWN_INDIA_HUBS)) {
    if (combined.includes(key)) {
      const xPercent = Math.max(12, Math.min(82, Math.round(((pt.lng - 68) / 20) * 100)));
      const yPercent = Math.max(14, Math.min(86, Math.round(((30 - pt.lat) / 22) * 100)));
      return {
        lat: pt.lat,
        lng: pt.lng,
        xPercent,
        yPercent,
        label: pt.label,
      };
    }
  }
  return {
    lat: 12.9716,
    lng: 77.5946,
    xPercent: 42,
    yPercent: 64,
    label: city || 'Bengaluru, India',
  };
}

let googleGeocodeDenied = false;

export async function geocodeAddressQuery(query: string): Promise<GeoPoint | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  for (const [key, pt] of Object.entries(KNOWN_INDIA_HUBS)) {
    if (lower.includes(key)) {
      return pt;
    }
  }

  if (GOOGLE_MAPS_API_KEY && !googleGeocodeDenied) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          trimmed
        )}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const gData = (await res.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            geometry?: { location?: { lat?: number; lng?: number } };
          }>;
        };
        if (gData.status === 'REQUEST_DENIED') {
          googleGeocodeDenied = true;
        }
        const first = gData.results?.[0];
        if (first?.geometry?.location?.lat && first?.geometry?.location?.lng) {
          return {
            lat: first.geometry.location.lat,
            lng: first.geometry.location.lng,
            label: first.formatted_address?.split(',').slice(0, 2).join(',') || trimmed,
          };
        }
      }
    } catch {
      // Fallback cleanly to Nominatim
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(trimmed)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    const first = data?.[0];
    if (first?.lat && first?.lon) {
      return {
        lat: Number(first.lat),
        lng: Number(first.lon),
        label: first.display_name?.split(',').slice(0, 2).join(',') || trimmed,
      };
    }
  } catch {
    // Graceful fallback when network / CORS blocks geocoding
  }
  return null;
}

export function detectDeviceGeoPoint(): Promise<GeoPoint | null> {
  return new Promise((resolve) => {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav && 'geolocation' in nav) {
      nav.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            label: 'Your Current Location',
          });
        },
        () => {
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
      );
      return;
    }
    if (Platform.OS !== 'web') {
      resolve(null);
      return;
    }
    resolve(null);
  });
}

export function buildGoogleMapsSearchUrl(apt: Pick<ApartmentListing, 'address' | 'neighborhood' | 'city' | 'mapCoords'>): string {
  const query =
    apt.address?.trim() ||
    `${apt.neighborhood}, ${apt.city}` ||
    `${apt.mapCoords.lat},${apt.mapCoords.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildGoogleMapsDirectionsUrl(
  apt: Pick<ApartmentListing, 'address' | 'neighborhood' | 'city' | 'mapCoords'>,
  origin?: GeoPoint | null
): string {
  const destination =
    apt.mapCoords?.lat && apt.mapCoords?.lng
      ? `${apt.mapCoords.lat},${apt.mapCoords.lng}`
      : apt.address || `${apt.neighborhood}, ${apt.city}`;
  const originParam = origin ? `&origin=${origin.lat},${origin.lng}` : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}${originParam}`;
}

export function buildGoogleMapsEmbedUrl(
  apt: Pick<ApartmentListing, 'address' | 'neighborhood' | 'city' | 'mapCoords'>
): string {
  const q =
    apt.address?.trim()
      ? `${apt.address}, ${apt.city}`
      : `${apt.mapCoords.lat},${apt.mapCoords.lng}`;
  return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=14&output=embed`;
}

