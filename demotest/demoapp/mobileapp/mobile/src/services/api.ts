import axios from 'axios';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Replaces localhost/127.0.0.1 with the Expo packager LAN host on physical devices
 * (or the browser hostname on web) so Expo Go reaches the local backend.
 */
export function resolveLocalDevUrl(rawUrl: string): string {
  if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(rawUrl)) {
    return rawUrl;
  }
  if (Platform.OS === 'web') {
    const webHost = typeof window !== 'undefined' ? window.location.hostname : '';
    return webHost && webHost !== 'localhost' && webHost !== '127.0.0.1'
      ? rawUrl.replace(/\/\/(localhost|127\.0\.0\.1)/i, `//${webHost}`)
      : rawUrl;
  }
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    '';
  const devHost = hostUri.split(':')[0]?.trim();
  if (!devHost || devHost === 'localhost' || devHost === '127.0.0.1') {
    return Platform.OS === 'android'
      ? rawUrl.replace(/\/\/(localhost|127\.0\.0\.1)/i, '//10.0.2.2')
      : rawUrl;
  }
  return rawUrl.replace(/\/\/(localhost|127\.0\.0\.1)/i, `//${devHost}`);
}

const API_BASE_URL = resolveLocalDevUrl(
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1'
);
export const PUBLIC_WEB_BASE_URL = API_BASE_URL.replace(/\/api\/v1\/?$/i, '');
const ACCESS_TOKEN_KEY = 'roamverly_access_token';
const REFRESH_TOKEN_KEY = 'roamverly_refresh_token';

async function getStoredItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  }
  return SecureStore.getItemAsync(key);
}

async function setStoredItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteStoredItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

apiClient.interceptors.request.use(async (config) => {
  const token = await getStoredItem(ACCESS_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest?._retry) {
      originalRequest._retry = true;
      const refreshToken = await getStoredItem(REFRESH_TOKEN_KEY);
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refreshToken,
          });
          if (data?.accessToken) {
            await setStoredItem(ACCESS_TOKEN_KEY, data.accessToken);
            originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
            return apiClient(originalRequest);
          }
        } catch {
          await clearAuthTokens();
        }
      }
    }
    return Promise.reject(error);
  }
);

export async function getStoredAccessToken(): Promise<string | null> {
  return getStoredItem(ACCESS_TOKEN_KEY);
}

export async function saveAuthTokens(accessToken: string, refreshToken?: string) {
  await setStoredItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    await setStoredItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export async function clearAuthTokens() {
  await deleteStoredItem(ACCESS_TOKEN_KEY);
  await deleteStoredItem(REFRESH_TOKEN_KEY);
}

export const roamverlyApi = {
  // Auth
  requestEmailOtp: (email: string) => apiClient.post('/auth/otp/request', { email }),
  verifyEmailOtp: (payload: {
    email: string;
    code: string;
    name?: string;
    city?: string;
    phone?: string;
    avatarUrl?: string;
    kycVerification?: Record<string, unknown>;
  }) => apiClient.post('/auth/otp/verify', payload),
  adminLogin: (email: string, password: string) =>
    apiClient.post('/auth/admin/login', { email, password }),
  logoutSession: async (expoPushToken?: string | null) => {
    const refreshToken = await getStoredItem(REFRESH_TOKEN_KEY);
    return apiClient.post('/auth/logout', {
      refreshToken,
      ...(expoPushToken ? { expoPushToken } : {}),
    });
  },
  getMe: () => apiClient.get('/auth/me'),
  updateMe: (patch: Record<string, unknown>) => apiClient.patch('/auth/me', patch),
  deleteMe: () => apiClient.delete('/auth/me'),

  // Guest Discovery, Bookings & Payments
  getApartments: () => apiClient.get('/apartments'),
  getFeaturedApartments: () => apiClient.get('/apartments?featured=true'),
  searchApartments: (params: Record<string, string | number | boolean>) =>
    apiClient.get('/apartments/search', { params }),
  getApartmentDetails: (id: string) => apiClient.get(`/apartments/${id}`),
  getHostPublicProfile: (id: string) => apiClient.get(`/hosts/${id}`),
  getWishlists: () => apiClient.get('/wishlists'),
  toggleWishlist: (apartmentId: string) => apiClient.post('/wishlists/toggle', { apartmentId }),
  createWishlistCollection: (name: string) => apiClient.post('/wishlists/collections', { name }),
  toggleWishlistCollection: (collectionId: string, apartmentId: string) =>
    apiClient.post('/wishlists/collections/toggle', { collectionId, apartmentId }),
  createBookingQuote: (payload: Record<string, unknown>) => apiClient.post('/bookings/quote', payload),
  createBooking: (payload: Record<string, unknown>) => apiClient.post('/bookings', payload),
  getGuestBookings: () => apiClient.get('/bookings/guest'),
  cancelGuestBooking: (bookingId: string) => apiClient.post(`/bookings/${bookingId}/cancel`),
  changeGuestBookingDates: (
    bookingId: string,
    payload: { checkInDate: string; checkOutDate: string; adults?: number; children?: number }
  ) => apiClient.patch(`/bookings/${bookingId}/change-dates`, payload),
  attachBookingArrivalPhoto: (bookingId: string, arrivalPhotoUrl: string) =>
    apiClient.post(`/bookings/${bookingId}/arrival-photo`, { arrivalPhotoUrl }),
  guestSelfCheckIn: (bookingId: string) => apiClient.post(`/bookings/${bookingId}/check-in`),
  guestSelfCheckOut: (bookingId: string) => apiClient.post(`/bookings/${bookingId}/check-out`),
  getPaymentConfig: () => apiClient.get('/payments/config'),
  createPaymentOrder: (bookingId: string, method: 'UPI' | 'Card' | 'NetBanking') =>
    apiClient.post('/payments/orders', { bookingId, method }),
  verifyPayment: (payload: Record<string, unknown>) => apiClient.post('/payments/verify', payload),
  getGuestPaymentsHistory: () => apiClient.get('/payments/history'),
  getMyReviews: () => apiClient.get('/reviews/mine'),
  submitReview: (payload: {
    bookingId: string;
    rating: number;
    comment: string;
    categories?: {
      cleanliness: number;
      checkIn: number;
      communication: number;
      wifiAndAccuracy: number;
    };
    photos?: string[];
  }) => apiClient.post('/reviews', payload),
  updateReview: (
    id: string,
    payload: {
      rating?: number;
      comment?: string;
      categories?: {
        cleanliness: number;
        checkIn: number;
        communication: number;
        wifiAndAccuracy: number;
      };
      photos?: string[];
    }
  ) => apiClient.patch(`/reviews/${id}`, payload),
  deleteReview: (id: string) => apiClient.delete(`/reviews/${id}`),

  // Host Operations
  hostOnboarding: (payload: Record<string, unknown>) => apiClient.post('/host/onboarding', payload),
  getHostDashboard: () => apiClient.get('/host/dashboard'),
  getHostApartments: () => apiClient.get('/host/apartments'),
  createHostApartment: (payload: Record<string, unknown>) => apiClient.post('/host/apartments', payload),
  updateHostApartment: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/host/apartments/${id}`, payload),
  updateHostApartmentStatus: (id: string, status: 'published' | 'paused') =>
    apiClient.patch(`/host/apartments/${id}/status`, { status }),
  updateHostApartmentPricing: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/host/apartments/${id}/pricing`, payload),
  getHostBookings: () => apiClient.get('/host/bookings'),
  respondHostBooking: (id: string, decision: 'accept' | 'decline') =>
    apiClient.post(`/host/bookings/${id}/decision`, { decision }),
  assignHostUnit: (id: string, unitId: string) =>
    apiClient.post(`/host/bookings/${id}/assign-unit`, { unitId }),
  verifyHostCheckIn: (id: string) => apiClient.post(`/host/bookings/${id}/check-in`),
  verifyHostCheckOut: (id: string) => apiClient.post(`/host/bookings/${id}/check-out`),
  getHostEarnings: () => apiClient.get('/host/earnings'),
  replyReview: (id: string, reply: string) => apiClient.post(`/host/reviews/${id}/reply`, { reply }),
  reportReview: (id: string) => apiClient.post(`/host/reviews/${id}/report`),

  // Messaging, Notifications & Media
  trackApartmentInterest: (
    apartmentId: string,
    payload: { action: 'view' | 'search'; query?: string }
  ) => apiClient.post(`/apartments/${apartmentId}/track-interest`, payload),
  getConversations: () => apiClient.get('/conversations'),
  createConversation: (apartmentId: string, bookingReference?: string) =>
    apiClient.post('/conversations', { apartmentId, bookingReference }),
  getMessages: (conversationId: string) => apiClient.get(`/conversations/${conversationId}/messages`),
  sendMessage: (conversationId: string, text: string, attachmentUrl?: string) =>
    apiClient.post(`/conversations/${conversationId}/messages`, { text, attachmentUrl }),
  getNotifications: () => apiClient.get('/notifications'),
  markNotificationRead: (id: string) => apiClient.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => apiClient.patch('/notifications/read-all'),
  deleteNotification: (id: string) => apiClient.delete(`/notifications/${id}`),
  clearNotifications: (role?: 'guest' | 'host') =>
    apiClient.delete('/notifications', { params: role ? { role } : undefined }),
  registerPushToken: (expoPushToken: string, platform: 'ios' | 'android' | 'web') =>
    apiClient.post('/devices/push-token', { expoPushToken, platform }),
  unregisterPushToken: (expoPushToken?: string | null) =>
    apiClient.delete('/devices/push-token', {
      data: expoPushToken ? { expoPushToken } : undefined,
    }),
  getUploadSignature: (folder?: string) =>
    apiClient.post('/media/upload-signature', { folder }),
  uploadMediaAsset: (payload: { dataUri: string; folder?: string; fileName?: string }) =>
    apiClient.post('/media/upload', payload),

  // Admin (Option 1 Read-Only)
  getAdminPaymentsOverview: () => apiClient.get('/admin/payments/overview'),
  getAdminPaymentsList: () => apiClient.get('/admin/payments'),
  getAdminPaymentDetails: (id: string) => apiClient.get(`/admin/payments/${id}`),
};
