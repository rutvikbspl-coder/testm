import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { ApartmentListing } from '../types/models';

// Google Maps API is disabled (0 API keys required). Free OpenFreeMap + MapLibre vector maps + Photon/OSM geocoding are active.
export const GOOGLE_MAPS_API_KEY = '';

export type FreeMapTheme = 'liberty' | 'bright' | 'positron';

export function searchLocationSuggestions(query: string, limit = 5): GeoPoint[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return [];
  const seen = new Set<string>();
  const matches: GeoPoint[] = [];
  for (const [key, pt] of Object.entries(KNOWN_INDIA_HUBS)) {
    if (key.includes(clean) || pt.label.toLowerCase().includes(clean)) {
      if (!seen.has(pt.label)) {
        seen.add(pt.label);
        matches.push(pt);
        if (matches.length >= limit) break;
      }
    }
  }
  return matches;
}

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
  mapStyle?: FreeMapTheme;
  preferLeaflet?: boolean;
}): string {
  const styleName: FreeMapTheme = params.mapStyle || 'liberty';
  const payload = JSON.stringify({
    properties: params.properties,
    userPoint: params.userPoint || null,
    styleUrl: `https://tiles.openfreemap.org/styles/${styleName}`,
  });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #eef2f6; overflow: hidden; }
  .maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right .maplibregl-ctrl-attrib { font-size: 9px; opacity: 0.7; }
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
    color: #222222;
    border: 1.5px solid #222222;
    border-radius: 999px;
    padding: 5px 10px;
    font-size: 11px;
    line-height: 14px;
    font-weight: 800;
    white-space: nowrap;
    box-shadow: 0 3px 10px rgba(0,0,0,0.22);
    transform: translate(-50%, calc(-100% - 7px));
    cursor: pointer;
    transition: transform 0.14s ease, background 0.14s ease;
  }
  .bnb-pin:hover {
    transform: translate(-50%, calc(-100% - 9px)) scale(1.04);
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
    border-top: 6px solid #222222;
  }
  .bnb-pin.selected {
    background: #FF385C;
    color: #ffffff;
    border-color: #ffffff;
    z-index: 999 !important;
  }
  .bnb-pin.selected::after {
    border-top-color: #FF385C;
  }
  @keyframes bnbPulse {
    0% { box-shadow: 0 0 0 2px rgba(29,91,191,0.45); }
    70% { box-shadow: 0 0 0 14px rgba(29,91,191,0); }
    100% { box-shadow: 0 0 0 2px rgba(29,91,191,0); }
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
    animation: bnbPulse 2s infinite;
    transform: translate(-50%, -50%);
    white-space: nowrap;
  }
  .map-floating-tools {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 900;
    display: flex;
    gap: 6px;
  }
  .map-tool-btn {
    background: rgba(255,255,255,0.95);
    color: #222222;
    border: 1px solid #dddddd;
    border-radius: 999px;
    padding: 5px 10px;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0,0,0,0.14);
  }
  .map-tool-btn.active {
    background: #222222;
    color: #ffffff;
    border-color: #222222;
  }
</style>
</head>
<body>
<div id="map"></div>
<div class="map-floating-tools">
  <button id="fitBtn" class="map-tool-btn" type="button">Fit All</button>
  <button id="tiltBtn" class="map-tool-btn" type="button">3D View</button>
</div>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const DATA = ${payload};
  let fallbackStarted = false;
  window.__bnbUpdateUserLoc = null;

  function handleIncomingHostMessage(raw) {
    try {
      const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (msg && msg.type === 'BNB_UPDATE_USER_LOC' && typeof window.__bnbUpdateUserLoc === 'function') {
        window.__bnbUpdateUserLoc(msg);
      }
    } catch (e) {}
  }
  window.addEventListener('message', (ev) => handleIncomingHostMessage(ev.data));
  document.addEventListener('message', (ev) => handleIncomingHostMessage(ev.data));

  function notifySelect(apartmentId) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'BNB_MAP_SELECT', apartmentId }));
      }
    } catch (err) {}
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'BNB_MAP_SELECT', apartmentId }, '*');
      }
    } catch (err) {}
  }

  function renderLeafletFallback() {
    if (fallbackStarted || typeof L === 'undefined') return;
    fallbackStarted = true;
    const tiltBtn = document.getElementById('tiltBtn');
    if (tiltBtn) tiltBtn.style.display = 'none';
    const container = document.getElementById('map');
    container.innerHTML = '';
    const center = DATA.userPoint
      ? [DATA.userPoint.lat, DATA.userPoint.lng]
      : (DATA.properties[0] ? [DATA.properties[0].lat, DATA.properties[0].lng] : [12.9716, 77.5946]);

    const map = L.map('map', { zoomControl: false, attributionControl: false }).setView(center, 11);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    const streetTiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{y}/{x}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd'
    });
    let switchedOsm = false;
    streetTiles.on('tileerror', () => {
      if (switchedOsm) return;
      switchedOsm = true;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);
    });
    streetTiles.addTo(map);

    const bounds = [];
    let leafletUserMarker = null;
    if (DATA.userPoint) {
      bounds.push([DATA.userPoint.lat, DATA.userPoint.lng]);
      const userIcon = L.divIcon({
        className: 'bnb-marker-wrap',
        html: '<div class="user-pin-badge">YOU</div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      leafletUserMarker = L.marker([DATA.userPoint.lat, DATA.userPoint.lng], { icon: userIcon, zIndexOffset: 500 })
        .addTo(map)
        .bindPopup('<b>Your Live Location</b><br/>' + (DATA.userPoint.label || 'Current Point'));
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
        (p.distanceLabel ? '<br/><span style="color:#222222;font-weight:700">' + p.distanceLabel + '</span>' : '')
      );
      m.on('click', () => notifySelect(p.id));
      if (p.isSelected) selectedProp = p;
    });

    let leafletRouteLine = null;
    if (DATA.userPoint && selectedProp) {
      leafletRouteLine = L.polyline(
        [[DATA.userPoint.lat, DATA.userPoint.lng], [selectedProp.lat, selectedProp.lng]],
        { color: '#FF385C', weight: 3, dashArray: '6, 8', opacity: 0.9 }
      ).addTo(map);
    }

    window.__bnbUpdateUserLoc = function (msg) {
      if (typeof msg.lat !== 'number' || typeof msg.lng !== 'number') return;
      if (!leafletUserMarker) {
        const userIcon = L.divIcon({
          className: 'bnb-marker-wrap',
          html: '<div class="user-pin-badge">YOU</div>',
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        });
        leafletUserMarker = L.marker([msg.lat, msg.lng], { icon: userIcon, zIndexOffset: 500 }).addTo(map);
      } else {
        leafletUserMarker.setLatLng([msg.lat, msg.lng]);
      }
      leafletUserMarker.bindPopup('<b>Your Live Location</b><br/>' + (msg.label || 'Tracking live'));
      if (selectedProp) {
        if (!leafletRouteLine) {
          leafletRouteLine = L.polyline(
            [[msg.lat, msg.lng], [selectedProp.lat, selectedProp.lng]],
            { color: '#FF385C', weight: 3, dashArray: '6, 8', opacity: 0.9 }
          ).addTo(map);
        } else {
          leafletRouteLine.setLatLngs([[msg.lat, msg.lng], [selectedProp.lat, selectedProp.lng]]);
        }
      }
      if (msg.follow) {
        map.panTo([msg.lat, msg.lng], { animate: true });
      }
    };

    const fitFn = () => {
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [46, 38], maxZoom: 13 });
      else if (bounds.length === 1) map.setView(bounds[0], 13);
    };
    fitFn();
    const fitBtn = document.getElementById('fitBtn');
    if (fitBtn) fitBtn.onclick = fitFn;
  }

  function renderMapLibreVector() {
    if (typeof maplibregl === 'undefined') {
      renderLeafletFallback();
      return;
    }
    let map;
    try {
      const selectedProp = DATA.properties.find(p => p.isSelected) || DATA.properties[0];
      const initialCenter = DATA.userPoint
        ? [DATA.userPoint.lng, DATA.userPoint.lat]
        : (selectedProp ? [selectedProp.lng, selectedProp.lat] : [77.5946, 12.9716]);

      map = new maplibregl.Map({
        container: 'map',
        style: DATA.styleUrl,
        center: initialCenter,
        zoom: 11.5,
        pitch: 0,
        attributionControl: false
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'bottom-right');

      let styleLoaded = false;
      const timeoutId = setTimeout(() => {
        if (!styleLoaded) {
          try { map.remove(); } catch (e) {}
          renderLeafletFallback();
        }
      }, 4500);

      map.on('error', (e) => {
        if (!styleLoaded) {
          clearTimeout(timeoutId);
          try { map.remove(); } catch (err) {}
          renderLeafletFallback();
        }
      });

      map.on('load', () => {
        styleLoaded = true;
        clearTimeout(timeoutId);

        const coordsList = [];
        let mlUserMarker = null;
        let hasRouteSource = false;

        if (selectedProp) {
          const initialRouteCoords = DATA.userPoint
            ? [[DATA.userPoint.lng, DATA.userPoint.lat], [selectedProp.lng, selectedProp.lat]]
            : [[selectedProp.lng, selectedProp.lat], [selectedProp.lng, selectedProp.lat]];
          map.addSource('route-line', {
            type: 'geojson',
            data: {
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: initialRouteCoords }
            }
          });
          map.addLayer({
            id: 'route-line-layer',
            type: 'line',
            source: 'route-line',
            paint: {
              'line-color': '#FF385C',
              'line-width': 3,
              'line-dasharray': [2, 2]
            }
          });
          hasRouteSource = true;
        }

        const ensureMlUserMarker = (lat, lng, labelText) => {
          if (!mlUserMarker) {
            const uEl = document.createElement('div');
            uEl.className = 'bnb-marker-wrap';
            uEl.innerHTML = '<div class="user-pin-badge">YOU</div>';
            mlUserMarker = new maplibregl.Marker({ element: uEl, anchor: 'center' })
              .setLngLat([lng, lat])
              .setPopup(new maplibregl.Popup({ offset: 14 }).setHTML('<b>Your Live Location</b><br/>' + (labelText || 'Tracking live')))
              .addTo(map);
          } else {
            mlUserMarker.setLngLat([lng, lat]);
          }
        };

        if (DATA.userPoint) {
          coordsList.push([DATA.userPoint.lng, DATA.userPoint.lat]);
          ensureMlUserMarker(DATA.userPoint.lat, DATA.userPoint.lng, DATA.userPoint.label);
        }

        window.__bnbUpdateUserLoc = function (msg) {
          if (typeof msg.lat !== 'number' || typeof msg.lng !== 'number') return;
          ensureMlUserMarker(msg.lat, msg.lng, msg.label);
          if (hasRouteSource && selectedProp && map.getSource('route-line')) {
            map.getSource('route-line').setData({
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: [[msg.lng, msg.lat], [selectedProp.lng, selectedProp.lat]]
              }
            });
          }
          if (msg.follow) {
            map.easeTo({ center: [msg.lng, msg.lat], duration: 600 });
          }
        };

        DATA.properties.forEach((p) => {
          coordsList.push([p.lng, p.lat]);
          const wrap = document.createElement('div');
          wrap.className = 'bnb-marker-wrap';
          const pin = document.createElement('div');
          pin.className = 'bnb-pin' + (p.isSelected ? ' selected' : '');
          pin.textContent = p.priceLabel + (p.distanceLabel ? ' • ' + p.distanceLabel.replace(' away', '') : '');
          pin.addEventListener('click', (ev) => {
            ev.stopPropagation();
            notifySelect(p.id);
          });
          wrap.appendChild(pin);

          const marker = new maplibregl.Marker({ element: wrap, anchor: 'bottom' })
            .setLngLat([p.lng, p.lat])
            .setPopup(
              new maplibregl.Popup({ offset: 22 }).setHTML(
                '<b>' + p.title + '</b><br/>' + p.address +
                (p.distanceLabel ? '<br/><span style="color:#FF385C;font-weight:700">' + p.distanceLabel + '</span>' : '')
              )
            )
            .addTo(map);
          marker.getElement().style.zIndex = p.isSelected ? '50' : '10';
        });

        const fitAll = () => {
          if (coordsList.length > 1) {
            const b = coordsList.reduce(
              (acc, c) => acc.extend(c),
              new maplibregl.LngLatBounds(coordsList[0], coordsList[0])
            );
            map.fitBounds(b, { padding: 48, maxZoom: 13.5, duration: 550 });
          } else if (coordsList.length === 1) {
            map.flyTo({ center: coordsList[0], zoom: 13.5, duration: 550 });
          }
        };
        fitAll();

        const fitBtn = document.getElementById('fitBtn');
        if (fitBtn) fitBtn.onclick = fitAll;

        const tiltBtn = document.getElementById('tiltBtn');
        if (tiltBtn) {
          let is3d = false;
          tiltBtn.onclick = () => {
            is3d = !is3d;
            tiltBtn.classList.toggle('active', is3d);
            map.easeTo({ pitch: is3d ? 50 : 0, bearing: is3d ? -12 : 0, duration: 500 });
          };
        }
      });
    } catch (err) {
      renderLeafletFallback();
    }
  }

  renderMapLibreVector();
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

/**
 * Free Google-Places-style autocomplete using curated hubs + Komoot Photon + Nominatim (0 API keys).
 */
export async function searchLiveLocationSuggestions(
  query: string,
  biasPoint?: GeoPoint | null,
  limit = 5
): Promise<GeoPoint[]> {
  const trimmed = query.trim();
  const localMatches = searchLocationSuggestions(trimmed, limit);
  if (trimmed.length < 2) return localMatches;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const biasParams = biasPoint
      ? `&lat=${encodeURIComponent(biasPoint.lat)}&lon=${encodeURIComponent(biasPoint.lng)}`
      : '';
    const res = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=${limit}${biasParams}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; city?: string; state?: string; country?: string };
        }>;
      };
      const photonMatches: GeoPoint[] = [];
      for (const f of data?.features || []) {
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const p = f.properties || {};
        const label = [p.name, p.city, p.state].filter(Boolean).slice(0, 2).join(', ') || trimmed;
        if (
          !localMatches.some((l) => l.label.toLowerCase() === label.toLowerCase()) &&
          !photonMatches.some((m) => m.label.toLowerCase() === label.toLowerCase())
        ) {
          photonMatches.push({ lat: Number(coords[1]), lng: Number(coords[0]), label });
        }
      }
      if (photonMatches.length > 0) {
        return [...localMatches, ...photonMatches].slice(0, limit);
      }
    }
  } catch {
    // Fallback to Nominatim below
  }

  const fallback = await geocodeAddressQuery(trimmed);
  if (fallback && !localMatches.some((l) => l.label.toLowerCase() === fallback.label.toLowerCase())) {
    return [fallback, ...localMatches].slice(0, limit);
  }
  return localMatches;
}

export async function geocodeAddressQuery(query: string): Promise<GeoPoint | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  for (const [key, pt] of Object.entries(KNOWN_INDIA_HUBS)) {
    if (lower.includes(key)) {
      return pt;
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=1`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (photonRes.ok) {
      const pData = (await photonRes.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; city?: string; state?: string };
        }>;
      };
      const f = pData?.features?.[0];
      if (f?.geometry?.coordinates && f.geometry.coordinates.length >= 2) {
        const props = f.properties || {};
        return {
          lat: Number(f.geometry.coordinates[1]),
          lng: Number(f.geometry.coordinates[0]),
          label: [props.name, props.city, props.state].filter(Boolean).slice(0, 2).join(', ') || trimmed,
        };
      }
    }
  } catch {
    // Fallback to Nominatim below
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

export async function reverseGeocodeGeoPoint(lat: number, lng: number): Promise<string> {
  if (Platform.OS !== 'web') {
    try {
      const places = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      const first = places?.[0];
      if (first) {
        const label = [first.district || first.subregion || first.name, first.city || first.region]
          .filter(Boolean)
          .slice(0, 2)
          .join(', ');
        if (label) return label;
      }
    } catch {
      // Fallback to Photon reverse below
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://photon.komoot.io/reverse?lon=${encodeURIComponent(lng)}&lat=${encodeURIComponent(lat)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{ properties?: { name?: string; city?: string; state?: string } }>;
      };
      const p = data?.features?.[0]?.properties;
      const label = [p?.name, p?.city || p?.state].filter(Boolean).slice(0, 2).join(', ');
      if (label) return label;
    }
  } catch {
    // Graceful fallback label
  }
  return 'Your Live Location';
}

export async function ensureLocationPermission(): Promise<'granted' | 'denied'> {
  if (Platform.OS === 'web') {
    return typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'granted' : 'denied';
  }
  const existing = await Location.getForegroundPermissionsAsync();
  if (existing.status === 'granted') return 'granted';
  const requested = await Location.requestForegroundPermissionsAsync();
  return requested.status === 'granted' ? 'granted' : 'denied';
}

export async function detectDeviceGeoPoint(): Promise<GeoPoint | null> {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      if (!nav || !('geolocation' in nav)) {
        resolve(null);
        return;
      }
      nav.geolocation.getCurrentPosition(
        async (pos) => {
          const label = await reverseGeocodeGeoPoint(pos.coords.latitude, pos.coords.longitude);
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            label,
          });
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 15000 }
      );
    });
  }

  const perm = await ensureLocationPermission();
  if (perm !== 'granted') return null;

  try {
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const label = await reverseGeocodeGeoPoint(pos.coords.latitude, pos.coords.longitude);
    return { lat: pos.coords.latitude, lng: pos.coords.longitude, label };
  } catch {
    try {
      const last = await Location.getLastKnownPositionAsync();
      if (last) {
        const label = await reverseGeocodeGeoPoint(last.coords.latitude, last.coords.longitude);
        return { lat: last.coords.latitude, lng: last.coords.longitude, label };
      }
    } catch {
      // Ignore
    }
    return null;
  }
}

export async function startLiveLocationTracking(params: {
  onLocation: (pt: GeoPoint) => void;
  onDenied?: () => void;
  onError?: (err: string) => void;
}): Promise<() => void> {
  let stopped = false;
  let lastGeocoded: { lat: number; lng: number; label: string } | null = null;

  const handleCoords = async (lat: number, lng: number) => {
    if (stopped) return;
    const movedMeters = lastGeocoded
      ? calculateDistanceKm(lastGeocoded.lat, lastGeocoded.lng, lat, lng) * 1000
      : Number.MAX_SAFE_INTEGER;
    let label = lastGeocoded?.label || 'Your Live Location';
    if (!lastGeocoded || movedMeters >= 200) {
      label = await reverseGeocodeGeoPoint(lat, lng);
      lastGeocoded = { lat, lng, label };
    }
    if (!stopped) {
      params.onLocation({ lat, lng, label });
    }
  };

  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (!nav || !('geolocation' in nav)) {
      params.onDenied?.();
      return () => {
        stopped = true;
      };
    }
    const watchId = nav.geolocation.watchPosition(
      (pos) => {
        void handleCoords(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        if (err.code === 1) params.onDenied?.();
        else params.onError?.(err.message || 'Unable to track browser location');
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
    return () => {
      stopped = true;
      nav.geolocation.clearWatch(watchId);
    };
  }

  const perm = await ensureLocationPermission();
  if (perm !== 'granted') {
    params.onDenied?.();
    return () => {
      stopped = true;
    };
  }

  try {
    const initial = await Location.getLastKnownPositionAsync();
    if (initial && !stopped) {
      void handleCoords(initial.coords.latitude, initial.coords.longitude);
    }
  } catch {
    // Wait for watch stream
  }

  const sub = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 4000,
      distanceInterval: 10,
    },
    (pos) => {
      void handleCoords(pos.coords.latitude, pos.coords.longitude);
    }
  );

  return () => {
    stopped = true;
    sub.remove();
  };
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

/* Unused Google Maps embed helper retained in comments:
export function buildGoogleMapsEmbedUrl(
  apt: Pick<ApartmentListing, 'address' | 'neighborhood' | 'city' | 'mapCoords'>
): string {
  const q =
    apt.address?.trim()
      ? `${apt.address}, ${apt.city}`
      : `${apt.mapCoords.lat},${apt.mapCoords.lng}`;
  return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=14&output=embed`;
}
*/

