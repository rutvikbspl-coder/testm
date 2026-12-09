import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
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

export async function saveAuthTokens(accessToken: string, refreshToken: string) {
  await setStoredItem(ACCESS_TOKEN_KEY, accessToken);
  await setStoredItem(REFRESH_TOKEN_KEY, refreshToken);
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
  logoutSession: async () => {
    const refreshToken = await getStoredItem(REFRESH_TOKEN_KEY);
    return apiClient.post('/auth/logout', { refreshToken });
  },
  getMe: () => apiClient.get('/auth/me'),
  updateMe: (patch: Record<string, unknown>) => apiClient.patch('/auth/me', patch),

  // Guest Discovery, Bookings & Payments
  getApartments: () => apiClient.get('/apartments'),
  getFeaturedApartments: () => apiClient.get('/apartments?featured=true'),
  searchApartments: (params: Record<string, string | number | boolean>) =>
    apiClient.get('/apartments/search', { params }),
  getApartmentDetails: (id: string) => apiClient.get(`/apartments/${id}`),
  getWishlists: () => apiClient.get('/wishlists'),
  toggleWishlist: (apartmentId: string) => apiClient.post('/wishlists/toggle', { apartmentId }),
  createBookingQuote: (payload: Record<string, unknown>) => apiClient.post('/bookings/quote', payload),
  createBooking: (payload: Record<string, unknown>) => apiClient.post('/bookings', payload),
  getGuestBookings: () => apiClient.get('/bookings/guest'),
  cancelGuestBooking: (bookingId: string) => apiClient.post(`/bookings/${bookingId}/cancel`),
  getPaymentConfig: () => apiClient.get('/payments/config'),
  createPaymentOrder: (bookingId: string, method: 'UPI' | 'Card' | 'NetBanking') =>
    apiClient.post('/payments/orders', { bookingId, method }),
  verifyPayment: (payload: Record<string, unknown>) => apiClient.post('/payments/verify', payload),
  getGuestPaymentsHistory: () => apiClient.get('/payments/history'),
  submitReview: (payload: { bookingId: string; rating: number; comment: string }) =>
    apiClient.post('/reviews', payload),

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
  createConversation: (apartmentId: string) => apiClient.post('/conversations', { apartmentId }),
  getMessages: (conversationId: string) => apiClient.get(`/conversations/${conversationId}/messages`),
  sendMessage: (conversationId: string, text: string, attachmentUrl?: string) =>
    apiClient.post(`/conversations/${conversationId}/messages`, { text, attachmentUrl }),
  getNotifications: () => apiClient.get('/notifications'),
  markNotificationRead: (id: string) => apiClient.patch(`/notifications/${id}/read`),
  registerPushToken: (expoPushToken: string, platform: 'ios' | 'android' | 'web') =>
    apiClient.post('/devices/push-token', { expoPushToken, platform }),
  getUploadSignature: (folder?: string) =>
    apiClient.post('/media/upload-signature', { folder }),
  uploadMediaAsset: (payload: { dataUri: string; folder?: string; fileName?: string }) =>
    apiClient.post('/media/upload', payload),

  // Admin (Option 1 Read-Only)
  getAdminPaymentsOverview: () => apiClient.get('/admin/payments/overview'),
  getAdminPaymentsList: () => apiClient.get('/admin/payments'),
  getAdminPaymentDetails: (id: string) => apiClient.get(`/admin/payments/${id}`),
};
