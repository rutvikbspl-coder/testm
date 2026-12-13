import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/roamverly?replicaSet=rs0',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'roamverly_dev_access_secret_32_chars_min',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'roamverly_dev_refresh_secret_32_chars_min',
  jwtAccessTtl: process.env.JWT_ACCESS_TTL || '15m',
  jwtRefreshTtl: process.env.JWT_REFRESH_TTL || '30d',

  // Protected backend commission configuration (100000 paise = INR 1,000; 0 supported)
  platformCommissionPaise: Math.max(0, Number(process.env.PLATFORM_COMMISSION_PAISE ?? 100000)),
  holdExpiryMinutes: Math.max(1, Number(process.env.HOLD_EXPIRY_MINUTES ?? 15)),
  requestApprovalHours: Math.max(1, Number(process.env.REQUEST_APPROVAL_HOURS ?? 12)),
  settlementDelayHours: Math.max(0, Number(process.env.SETTLEMENT_DELAY_HOURS ?? 8)),

  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoSenderEmail: process.env.BREVO_SENDER_EMAIL || 'rutvik.bspl@gmail.com',
  brevoSenderName: process.env.BREVO_SENDER_NAME || 'Bistro & Bed',
  notificationEmail: process.env.NOTIFICATION_EMAIL || 'makrutvik303@gmail.com',

  paymentMode: (process.env.PAYMENT_MODE || 'mock') as 'mock' | 'razorpay_test',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || 'demo_webhook_secret',

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  expoAccessToken: process.env.EXPO_ACCESS_TOKEN || '',

  provisionedAdminEmail:
    process.env.PROVISIONED_ADMIN_EMAIL || 'admin.readonly@roamverly.example',
  provisionedAdminPassword:
    process.env.PROVISIONED_ADMIN_PASSWORD || 'RoamverlyAdminReadOnly!2026',
  corsOrigin: process.env.CORS_ORIGIN || '*',
};

