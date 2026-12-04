# Roamverly Option 1 — REST API & Data Reference

Base URL: `http://localhost:4000/api/v1`  
Postman Collection: [Roamverly_Option1_Postman.json](Roamverly_Option1_Postman.json)

## Authentication & Sessions
- `POST /auth/otp/request` — Requests 6-digit Email OTP via Brevo HTTPS API (logs locally if `BREVO_API_KEY` is unset).
- `POST /auth/otp/verify` — Verifies OTP, rejects expired/invalid/consumed codes, issues JWT access & refresh tokens, and stores a hashed `Session` record.
- `POST /auth/refresh` — Issues a new access token from an active refresh token.
- `POST /auth/logout` — Revokes the current session.
- `POST /auth/admin/login` — Provisioned Read-Only Admin login (public Admin registration is disabled).
- `GET /auth/me`, `PATCH /auth/me`, `DELETE /auth/me` — Profile fetch, update, and soft deletion/anonymization.

## Guest Endpoints
- `GET /apartments`, `GET /apartments/search`, `GET /apartments/:id` — Discovery, availability filtering (check-out exclusive), and details + reviews.
- `GET /wishlists`, `POST /wishlists/toggle` — Saved apartments.
- `POST /bookings/quote`, `POST /bookings`, `GET /bookings/guest`, `GET /bookings/:id`, `POST /bookings/:id/cancel` — Atomic MongoDB replica-set transaction holds (`unitId + date` unique constraint), policy-computed refunds, and server-side ownership checks.
- `POST /payments/orders`, `POST /payments/verify`, `POST /payments/webhooks/razorpay`, `GET /payments/history` — Razorpay Test Mode / mock adapter with HMAC signature verification and idempotent `WebhookEvent` deduplication.
- `POST /reviews` — Guest stay review after check-out.

## Host Endpoints (Scoped strictly to `hostUserId`)
- `POST /host/onboarding` — Upgrades existing Guest account to Host and stores verified Route payout profile.
- `GET /host/dashboard` — Host KPIs, held/settled balances, recent bookings.
- `GET/POST/PATCH /host/apartments`, `PATCH /host/apartments/:id/status` — Listing CRUD + publication eligibility validation (requires verified payout account, photos, and active unit).
- `PUT /host/apartments/:id/calendar` — Block/unblock dates.
- `GET /host/bookings`, `POST /host/bookings/offline`, `POST /host/bookings/:id/decision`, `POST /host/bookings/:id/assign-unit`, `POST /host/bookings/:id/check-in`, `POST /host/bookings/:id/check-out` — Request decisions, unit assignment, walk-in records, and timestamped arrival/departure verification (checkout schedules `SettlementJob` for `checkOutVerifiedAt + 8h`).
- `GET /host/earnings` — Booking-wise integer-paise financial breakdown, `SettlementJob` status, and `CommissionLedger` entries.
- `POST /host/reviews/:id/reply`, `POST /host/reviews/:id/report`.

## Messaging, Notifications & Push
- `GET/POST /conversations`, `GET/POST /conversations/:id/messages` — Persisted chat + Socket.IO `chat:message` broadcast on room `conv:<id>`.
- `GET /notifications`, `PATCH /notifications/:id/read`, `POST /devices/push-token`.

## Admin Endpoints (Option 1 Read-Only Only)
- `GET /admin/payments/overview`
- `GET /admin/payments`
- `GET /admin/payments/:id`
> **Option 1 Boundary:** No Admin mutation endpoints exist for host approval, listing approval, booking modification, commission overrides, payout release/retry, refunds, disputes, settings, or report exports.

