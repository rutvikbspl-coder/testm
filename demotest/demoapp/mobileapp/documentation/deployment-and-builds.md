# Roamverly — Setup, Deployment & Android/iOS Build Guide

## 1. Local Backend Setup
```powershell
cd d:\Bss_Prpjects\demoapp\backend
copy .env.example .env
npm install
npm run typecheck
npm test
```

> **MongoDB Replica Set Requirement:** Multi-document transactions require a MongoDB replica set (`MONGODB_URI=mongodb://127.0.0.1:27017/roamverly?replicaSet=rs0` locally, or MongoDB Atlas which provides a replica set out of the box).

Start the API + durable Checkout+8h settlement worker:
```powershell
npm run seed
npm run dev
```

## 2. DigitalOcean Production / Staging Deployment
1. **MongoDB Atlas:** Provision M10+ (or M0 dev) cluster; whitelist DigitalOcean App/Droplet IPs; set `MONGODB_URI`.
2. **Backend Hosting (DigitalOcean Droplet / App Platform):**
   - Build with `npm run build` and run `node dist/server.js` under PM2/systemd.
   - Because `SettlementJob` state and `AvailabilityDay` holds persist in MongoDB, any process restart automatically executes `runSettlementRecoveryPass()` on boot and catches up missed Checkout + 8-hour settlements or expired holds.
   - Configure `PLATFORM_COMMISSION_PAISE=100000` (₹1,000) or `0` via protected server environment variables.
3. **Brevo, Razorpay & Cloudinary:**
   - Set `BREVO_API_KEY` for transactional Email OTPs (no SMS).
   - Set `PAYMENT_MODE=razorpay_test`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` pointing to `POST /api/v1/payments/webhooks/razorpay`.
   - Confirm live Route linked-account KYC, hold periods, and fee schedules with Razorpay prior to switching from Test/Mock mode.
   - Set `CLOUDINARY_*` keys for image uploads and `EXPO_ACCESS_TOKEN` for Expo push delivery.

## 3. Android & iOS Mobile Builds (Expo EAS)
Native modules (`react-native-maps`, `expo-notifications`, `expo-secure-store`) require Expo development builds or EAS production builds rather than Expo Go when using Google Maps API keys and push tokens:

```powershell
cd d:\Bss_Prpjects\demoapp\mobile
npm install -g eas-cli
eas login
eas build:configure
# Development build for real-device testing:
eas build --profile development --platform android
eas build --profile development --platform ios
```

### Real-Device Verification Checklist Before Production
- Safe-area insets, notch, Android gesture/3-button bar, hardware back & iOS swipe-back
- Keyboard avoidance & chat composer positioning above keyboard on small and large screens
- OTP autofill and numeric/email/date input keyboards
- End-to-end Razorpay Test Mode UPI/card checkout and webhook recovery
- Push notification deep links to booking & chat screens

